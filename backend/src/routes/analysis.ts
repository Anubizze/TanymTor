import { Router } from 'express';
import { pool } from '../db/client';
import type { AuthedRequest } from '../middleware/auth';
import { loadAnalysis, parseAssessmentType } from '../services/analysis';
import { AI_PRIVACY_POLICY, prepareAiMetrics, restoreGroupNames } from '../services/ai-privacy';
import { generateGradeAnalysis } from '../services/openai-analysis';
import { schedulerState } from '../services/weekly-jobs';
import { withdrawnStudentIds } from './privacy';

export const analysisRouter = Router();

async function loadForAi(teacherId: string, type: ReturnType<typeof parseAssessmentType>) {
  const withdrawn = await withdrawnStudentIds(teacherId);
  const snapshot = await loadAnalysis(teacherId, type);
  return { ...snapshot, students: snapshot.students.filter(student => !withdrawn.has(student.id)) };
}

// Auth is applied at the router mount. This is a local preview, never an external request.
analysisRouter.get('/ai-preview', async (req: AuthedRequest, res, next) => {
  try {
    const type = parseAssessmentType(req.query.assessmentType);
    const snapshot = await loadForAi(req.teacher!.id, type);
    res.json({ policy: AI_PRIVACY_POLICY, input: prepareAiMetrics(snapshot, type).input });
  } catch (error) { next(error); }
});
analysisRouter.post('/ai', async (req: AuthedRequest, res, next) => {
  try {
    const type = parseAssessmentType(req.body?.assessmentType);
    const snapshot = await loadForAi(req.teacher!.id, type);
    const { input, keys } = prepareAiMetrics(snapshot, type);
    const analysis = await generateGradeAnalysis(input);
    // Names are looked up only after the external call and never leave the server.
    const classRows = (await pool.query<{ id: string; name: string }>('SELECT id, name FROM classes WHERE teacher_id=$1', [req.teacher!.id])).rows;
    const classNames = new Map(classRows.map(row => [row.id, row.name]));
    const subjectNames = new Map(snapshot.subjects.map(subject => [subject.id, subject.name]));
    const labels = new Map(keys.map(key => [key.ref,
      `${classNames.get(key.classId) ?? 'Класс'} · ${subjectNames.get(key.subjectId) ?? 'Предмет'}`]));
    res.json({ model: analysis.model, text: restoreGroupNames(analysis.text, labels), privacy: AI_PRIVACY_POLICY });
  } catch (error) { next(error); }
});
analysisRouter.get('/status', async (req: AuthedRequest, res, next) => {
  try {
    const latest = (await pool.query('SELECT created_at, row_count FROM import_batches WHERE teacher_id=$1 ORDER BY created_at DESC LIMIT 1', [req.teacher!.id])).rows[0] ?? null;
    const reports = (await pool.query('SELECT assessment_type, max(week_start)::text AS week, max(generated_at) AS generated_at FROM weekly_reports WHERE teacher_id=$1 GROUP BY assessment_type', [req.teacher!.id])).rows;
    res.json({ integration: 'csv', bilimClassConnected: false, timezone: 'Asia/Qyzylorda',
      schedule: 'Каждый понедельник после 00:00; проверка каждую минуту, пропущенные недели — при запуске',
      scheduler: schedulerState, latestImport: latest, reports });
  } catch (error) { next(error); }
});
analysisRouter.get('/history', async (req: AuthedRequest, res, next) => {
  try {
    const type = parseAssessmentType(req.query.assessmentType);
    const reports = (await pool.query('SELECT week_start::text, generated_at, payload FROM weekly_reports WHERE teacher_id=$1 AND assessment_type=$2 ORDER BY week_start DESC LIMIT 52', [req.teacher!.id, type])).rows;
    res.json({ reports });
  } catch (error) { next(error); }
});
