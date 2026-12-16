import { createHash, randomUUID } from 'node:crypto';
import { parseGradeCsvReport, schoolDate } from '@tanymtor/shared';
import { pool } from '../db/client';
import { marksFromPayload, rebuildPayload } from './lesson-results';

export class ImportError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export async function importGrades(teacherId: string, classId: string, csv: string) {
  let report: ReturnType<typeof parseGradeCsvReport>;
  try { report = parseGradeCsvReport(csv); }
  catch (error) { throw new ImportError((error as Error).message); }
  if (report.errors.length) throw new ImportError(report.errors.slice(0, 10).map(e => `Строка ${e.row}: ${e.message}`).join('; '));
  if (!report.rows.length) throw new ImportError('В файле нет оценок');
  if (report.rows.length > 10000) throw new ImportError('За один раз можно импортировать до 10 000 оценок');
  if (report.rows.some(row => row.date > schoolDate())) throw new ImportError('Оценка не может быть датирована будущим числом');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Imports serialize name matching, including the shared subject catalogue.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('tanymtor-import'))");
    const owner = await client.query('SELECT id FROM classes WHERE id=$1 AND teacher_id=$2 FOR UPDATE', [classId, teacherId]);
    if (!owner.rowCount) throw new ImportError('Класс не найден', 404);
    const roster = (await client.query('SELECT id,name FROM students WHERE class_id=$1', [classId])).rows;
    const names = new Map<string, string>();
    for (const row of roster) {
      const name = normalize(row.name);
      if (names.has(name)) throw new ImportError(`В классе совпадают ФИО: ${row.name}. Уточните имена перед импортом`);
      names.set(name, row.id);
    }
    const subjects = new Map<string, string>((await client.query('SELECT id,name FROM subjects ORDER BY id')).rows.map(row => [normalize(row.name), row.id]));
    let createdStudents = 0, createdSubjects = 0;
    const gradeIds = new Set<string>();
    for (const row of report.rows) {
      const name = normalize(row.name), subjectName = normalize(row.subject);
      let studentId = names.get(name), subjectId = subjects.get(subjectName);
      if (!studentId) {
        studentId = `student-${randomUUID()}`;
        await client.query('INSERT INTO students(id,name,class_id) VALUES($1,$2,$3)', [studentId, row.name, classId]);
        names.set(name, studentId); createdStudents++;
      }
      if (!subjectId) {
        subjectId = `subject-${randomUUID()}`;
        await client.query('INSERT INTO subjects(id,name) VALUES($1,$2)', [subjectId, row.subject]);
        subjects.set(subjectName, subjectId); createdSubjects++;
      }
      const identity = row.externalId ? [classId, 'external', row.externalId] : [classId, studentId, subjectId, row.date, row.assessmentType];
      const legacyId = `g-${studentId}-${subjectId}-${row.date}`;
      const legacy = !row.externalId && row.assessmentType === 'FO'
        ? (await client.query('SELECT id FROM grades WHERE id=$1', [legacyId])).rowCount : 0;
      const id = legacy ? legacyId : `csv-${createHash('sha256').update(JSON.stringify(identity)).digest('hex')}`;
      if (gradeIds.has(id)) throw new ImportError('Неоднозначные повторные оценки: укажите уникальный id для каждого оценивания');
      gradeIds.add(id);
      await client.query(`INSERT INTO grades(id,student_id,subject_id,value,date,assessment_type,raw_value,max_value,source)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,'csv') ON CONFLICT(id) DO UPDATE SET
        student_id=excluded.student_id, subject_id=excluded.subject_id, value=excluded.value, date=excluded.date,
        assessment_type=excluded.assessment_type, raw_value=excluded.raw_value, max_value=excluded.max_value, source='csv'`,
        [id, studentId, subjectId, row.value, row.date, row.assessmentType, row.rawValue, row.maxValue]);
    }
    const updatedRoster = (await client.query('SELECT id FROM students WHERE class_id=$1', [classId])).rows;
    const activeLessons = (await client.query('SELECT id,payload FROM lessons WHERE class_id=$1 AND is_active=true FOR UPDATE', [classId])).rows;
    for (const lesson of activeLessons) {
      const payload = rebuildPayload(lesson.payload.stages, updatedRoster, marksFromPayload(lesson.payload));
      await client.query('UPDATE lessons SET payload=$1 WHERE id=$2', [JSON.stringify(payload), lesson.id]);
    }
    const batchId = randomUUID();
    await client.query('INSERT INTO import_batches(id,teacher_id,class_id,row_count) VALUES($1,$2,$3,$4)', [batchId, teacherId, classId, report.rows.length]);
    await client.query('COMMIT');
    return { imported: report.rows.length, createdStudents, createdSubjects, classId, batchId };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
