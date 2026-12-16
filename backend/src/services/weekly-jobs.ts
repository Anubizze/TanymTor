import { addWeeks, isVacationWeek, isoWeekStart, schoolDate, type AssessmentType } from '@tanymtor/shared';
import { pool } from '../db/client';
import { loadAnalysis } from './analysis';
import { applyRetention } from './retention';
import { loadSchoolSettings } from './school-settings';

export const assessmentTypes: AssessmentType[] = ['FO', 'SOR', 'SOCH', 'LESSON'];
let running: Promise<void> | undefined;
export const schedulerState = { running: false, lastFinishedAt: null as string | null, lastError: null as string | null };

export function runWeeklyAnalysis(): Promise<void> {
  if (running) return running;
  running = execute().catch(error => {
    schedulerState.lastError = 'Недельный анализ не завершён; повтор через минуту';
    throw error;
  }).finally(() => { running = undefined; });
  return running;
}
async function execute() {
  const client = await pool.connect();
  let locked = false;
  try {
    locked = (await client.query("SELECT pg_try_advisory_lock(hashtext('tanymtor-weekly')) AS locked")).rows[0].locked;
    if (!locked) return;
    schedulerState.running = true;
    const current = isoWeekStart(schoolDate());
    const target = addWeeks(current, -1);
    const { vacations } = await loadSchoolSettings();
    const teachers = (await client.query("SELECT id FROM teachers WHERE role='teacher' AND status='approved'")).rows;
    for (const teacher of teachers) for (const type of assessmentTypes) {
      const last = (await client.query('SELECT max(week_start)::text AS week FROM weekly_reports WHERE teacher_id=$1 AND assessment_type=$2', [teacher.id, type])).rows[0].week;
      // First run analyses the last completed week; after downtime, catch up every missed week.
      for (let week = last ? addWeeks(last, 1) : target; week <= target; week = addWeeks(week, 1)) {
        if (isVacationWeek(week, vacations)) continue;
        const snapshot = await loadAnalysis(teacher.id, type, addWeeks(week, 1));
        await client.query(`INSERT INTO weekly_reports(teacher_id,assessment_type,week_start,payload)
          VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [teacher.id, type, week, JSON.stringify({
            assessmentType: type, source: snapshot.source.name, weekStart: snapshot.weekly.weekStart,
            periodEnd: snapshot.weekly.periodEnd, latestGradeDate: snapshot.weekly.latestGradeDate,
            criteria: snapshot.weekly.criteria, results: snapshot.weekly.results,
          })]);
      }
    }
    await client.query('DELETE FROM sessions WHERE expires_at < now()');
    await applyRetention(client);
    schedulerState.lastError = null;
    schedulerState.lastFinishedAt = new Date().toISOString();
  } catch (error) {
    schedulerState.lastError = 'Недельный анализ не завершён; повтор через минуту';
    throw error;
  } finally {
    schedulerState.running = false;
    if (locked) await client.query("SELECT pg_advisory_unlock(hashtext('tanymtor-weekly'))").catch(() => {});
    client.release();
  }
}
export function startWeeklyScheduler() {
  const tick = () => { void runWeeklyAnalysis().catch(error => console.error('Weekly analysis failed:', error.code ?? error.message)); };
  tick();
  const timer = setInterval(tick, 60_000);
  timer.unref();
  return async () => { clearInterval(timer); await running?.catch(() => {}); };
}
