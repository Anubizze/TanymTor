import { Router } from 'express';
import { schoolDate } from '@tanymtor/shared';
import { pool } from '../db/client';
import type { AuthedRequest } from '../middleware/auth';

export const privacyRouter = Router();

const LATEST_CONSENT = `SELECT DISTINCT ON (student_id) student_id, status, signed_at::text AS signed_at, document, recorded_at
  FROM student_consents ORDER BY student_id, id DESC`;

/** Students whose latest record is a withdrawal are left out of everything sent to the external model. */
export async function withdrawnStudentIds(teacherId: string): Promise<Set<string>> {
  const { rows } = await pool.query(`SELECT s.id FROM students s JOIN classes c ON c.id=s.class_id
    JOIN (${LATEST_CONSENT}) l ON l.student_id=s.id WHERE c.teacher_id=$1 AND l.status='withdrawn'`, [teacherId]);
  return new Set(rows.map(row => row.id));
}

async function ownStudent(teacherId: string, studentId: string) {
  return (await pool.query(`SELECT s.id, s.name, c.id AS class_id, c.name AS class_name FROM students s
    JOIN classes c ON c.id=s.class_id WHERE s.id=$1 AND c.teacher_id=$2`, [studentId, teacherId])).rows[0];
}

function isDocumentDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value && value <= schoolDate();
}

privacyRouter.get('/students', async (req: AuthedRequest, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT s.id, s.name, c.id AS "classId", c.name AS "className",
        l.status, l.signed_at AS "signedAt", l.document
      FROM students s JOIN classes c ON c.id=s.class_id LEFT JOIN (${LATEST_CONSENT}) l ON l.student_id=s.id
      WHERE c.teacher_id=$1 ORDER BY c.name, s.name`, [req.teacher!.id]);
    res.json({ students: rows });
  } catch (error) { next(error); }
});

privacyRouter.post('/students/:id/consent', async (req: AuthedRequest, res, next) => {
  try {
    const student = await ownStudent(req.teacher!.id, req.params.id);
    if (!student) { res.status(404).json({ error: 'Ученик не найден' }); return; }
    const { status, signedAt } = req.body ?? {};
    const document = String(req.body?.document ?? '').trim();
    if (status !== 'granted' && status !== 'withdrawn') { res.status(400).json({ error: 'Укажите: согласие получено или отозвано' }); return; }
    if (!isDocumentDate(signedAt)) { res.status(400).json({ error: 'Укажите дату документа, не позже сегодняшней' }); return; }
    if (document.length > 120) { res.status(400).json({ error: 'Номер или название документа: до 120 символов' }); return; }
    // Records are only added, so the history of consent and withdrawal is kept.
    await pool.query('INSERT INTO student_consents(student_id,status,signed_at,document,recorded_by) VALUES($1,$2,$3,$4,$5)',
      [student.id, status, signedAt, document || null, req.teacher!.id]);
    res.status(201).json({ ok: true });
  } catch (error) { next(error); }
});

/** Everything stored about one student, for a request from the student or their representative. */
privacyRouter.get('/students/:id/export', async (req: AuthedRequest, res, next) => {
  try {
    const student = await ownStudent(req.teacher!.id, req.params.id);
    if (!student) { res.status(404).json({ error: 'Ученик не найден' }); return; }
    const id = student.id;
    const grades = (await pool.query(`SELECT sub.name AS subject, g.date::text AS date, g.assessment_type AS "assessmentType", g.value,
        g.raw_value AS "rawValue", g.max_value AS "maxValue", g.source
      FROM grades g JOIN subjects sub ON sub.id=g.subject_id WHERE g.student_id=$1 ORDER BY g.date, g.id`, [id])).rows;
    const lessons = (await pool.query(`SELECT l.title, l.date::text AS date, sub.name AS subject, e.item AS result
      FROM lessons l JOIN subjects sub ON sub.id=l.subject_id CROSS JOIN LATERAL jsonb_array_elements(l.payload->'studentResults') AS e(item)
      WHERE l.class_id=$1 AND e.item->>'studentId'=$2 ORDER BY l.date`, [student.class_id, id])).rows;
    const interventions = (await pool.query(`SELECT sub.name AS subject, i.assessment_type AS "assessmentType", i.presumed_cause AS "presumedCause",
        i.action, i.status, i.started_at AS "startedAt", i.closed_at AS "closedAt", i.completion_note AS "completionNote", i.final_review AS "finalReview"
      FROM interventions i LEFT JOIN subjects sub ON sub.id=i.subject_id WHERE i.student_id=$1 ORDER BY i.started_at`, [id])).rows;
    const weeklyReports = (await pool.query(`SELECT r.week_start::text AS "weekStart", r.assessment_type AS "assessmentType", e.item AS result
      FROM weekly_reports r CROSS JOIN LATERAL jsonb_array_elements(r.payload->'results') AS e(item)
      WHERE r.teacher_id=$1 AND e.item->>'studentId'=$2 ORDER BY r.week_start`, [req.teacher!.id, id])).rows;
    const consents = (await pool.query(`SELECT status, signed_at::text AS "signedAt", document, recorded_at AS "recordedAt"
      FROM student_consents WHERE student_id=$1 ORDER BY id`, [id])).rows;
    const assignments = (await pool.query('SELECT assignments FROM seating WHERE class_id=$1', [student.class_id])).rows[0]?.assignments ?? {};
    const seat = Object.keys(assignments).find(key => assignments[key] === id) ?? null;
    res.json({ exportedAt: new Date().toISOString(), student: { id, name: student.name, className: student.class_name }, seat, consents, grades, lessons, interventions, weeklyReports });
  } catch (error) { next(error); }
});
