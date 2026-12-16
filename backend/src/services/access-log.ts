import type { NextFunction, Request, Response } from 'express';
import type { AuthedRequest } from '../middleware/auth';
import { pool } from '../db/client';

/** Method, path and the action stored in the log. Group 1, when present, is the target id. */
const RULES: [string, RegExp, string][] = [
  ['POST', /^\/api\/auth\/login$/, 'login'],
  ['POST', /^\/api\/auth\/admin\/login$/, 'login'],
  ['POST', /^\/api\/auth\/password$/, 'password.change'],
  ['GET', /^\/api\/admin\/teachers$/, 'teachers.view'],
  ['POST', /^\/api\/admin\/teachers\/([^/]+)\/approve$/, 'teacher.approve'],
  ['POST', /^\/api\/admin\/teachers\/([^/]+)\/reject$/, 'teacher.reject'],
  ['POST', /^\/api\/admin\/teachers\/([^/]+)\/reset-password$/, 'teacher.reset-password'],
  ['PUT', /^\/api\/admin\/settings$/, 'settings.change'],
  ['GET', /^\/api\/admin\/access-log$/, 'access-log.view'],
  ['GET', /^\/api\/classroom\/?$/, 'classroom.view'],
  ['POST', /^\/api\/classroom\/import$/, 'grades.import'],
  ['POST', /^\/api\/classroom\/classes\/([^/]+)\/students$/, 'student.create'],
  ['DELETE', /^\/api\/classroom\/students\/([^/]+)$/, 'student.delete'],
  ['DELETE', /^\/api\/classroom\/classes\/([^/]+)$/, 'class.delete'],
  ['POST', /^\/api\/classroom\/lessons\/([^/]+)\/complete$/, 'lesson.complete'],
  ['GET', /^\/api\/signals(?:\/.*)?$/, 'signals.view'],
  ['GET', /^\/api\/interventions(?:\/.*)?$/, 'interventions.view'],
  ['POST', /^\/api\/interventions\/?$/, 'intervention.create'],
  ['PATCH', /^\/api\/interventions\/([^/]+)$/, 'intervention.close'],
  ['GET', /^\/api\/analysis\/history$/, 'reports.view'],
  ['POST', /^\/api\/analysis\/ai$/, 'ai.request'],
  ['GET', /^\/api\/privacy\/students$/, 'consents.view'],
  ['POST', /^\/api\/privacy\/students\/([^/]+)\/consent$/, 'consent.record'],
  ['GET', /^\/api\/privacy\/students\/([^/]+)\/export$/, 'student.export'],
];
/** Pages poll the same data; one row per action in this period is enough. */
const REPEATED_VIEW_MS = 10 * 60_000;
const recentViews = new Map<string, number>();

function isRepeatedView(key: string): boolean {
  const now = Date.now();
  if ((recentViews.get(key) ?? 0) > now - REPEATED_VIEW_MS) return true;
  if (recentViews.size > 5_000) recentViews.clear();
  recentViews.set(key, now);
  return false;
}

/** Stores who did what and when. Names, grades, comments and request bodies are never written. */
export function accessLog(req: Request, res: Response, next: NextFunction): void {
  const path = req.path;
  const rule = RULES.find(([method, pattern]) => method === req.method && pattern.test(path));
  if (!rule) { next(); return; }
  const [, pattern, action] = rule;
  const ip = req.ip ?? null;
  res.on('finish', () => {
    const actor = (req as AuthedRequest).teacher?.id ?? (res.locals.accountId as string | undefined) ?? null;
    // Anonymous requests say nothing about access to data; failed logins do matter.
    if (!actor && action !== 'login') return;
    if (action.endsWith('.view') && res.statusCode < 400 && isRepeatedView(`${actor}:${action}`)) return;
    const target = pattern.exec(path)?.[1]?.slice(0, 200) ?? null;
    pool.query('INSERT INTO access_log(actor_id,action,target_id,status,ip) VALUES($1,$2,$3,$4,$5)', [actor, action, target, res.statusCode, ip])
      .catch(error => console.error('Access log write failed:', error.code ?? 'unknown'));
  });
  next();
}
