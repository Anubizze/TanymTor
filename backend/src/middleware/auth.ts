import type { CookieOptions, NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { randomUUID } from 'node:crypto';
import { pool } from '../db/client';

export type UserRole = "teacher" | "admin";
export type AccountStatus = "pending" | "approved" | "rejected";

export interface AuthTeacher {
  id: string;
  email: string;
  name: string;
  school?: string | null;
  role: UserRole;
  status: AccountStatus;
  /** Set after a password reset; everything else is closed until the password is changed. */
  mustChangePassword: boolean;
}

export interface AuthedRequest extends Request {
  teacher?: AuthTeacher;
}

export const AUTH_COOKIE = "tanymtor_token";

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value) {
    throw new Error("Не задан JWT_SECRET. Добавьте его в backend/.env");
  }
  return value;
}

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  secure: process.env.NODE_ENV === "production",
};

export function signToken(teacher: AuthTeacher, sessionId = randomUUID()): string {
  return jwt.sign(
    {
      id: teacher.id,
      email: teacher.email,
      name: teacher.name,
      school: teacher.school ?? null,
      role: teacher.role,
      status: teacher.status,
    },
    secret(),
    { expiresIn: "7d", jwtid: sessionId, algorithm: "HS256" }
  );
}

export async function attachSession(res: Response, teacher: AuthTeacher): Promise<string> {
  const id = randomUUID();
  await pool.query("INSERT INTO sessions(id,teacher_id,expires_at) VALUES($1,$2,now()+interval '7 days')", [id, teacher.id]);
  const token = signToken(teacher, id);
  res.cookie(AUTH_COOKIE, token, cookieOptions);
  return token;
}

export function clearSession(res: Response): void {
  res.clearCookie(AUTH_COOKIE, { path: "/" });
}

function tokenFromRequest(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);

  const raw = req.headers.cookie ?? "";
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === AUTH_COOKIE) {
      try { return decodeURIComponent(rest.join("=")); } catch { return null; }
    }
  }
  return null;
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = tokenFromRequest(req);

  if (!token) {
    res.status(401).json({ error: "Нужно войти в аккаунт" });
    return;
  }

  let payload: jwt.JwtPayload;
  try { payload = jwt.verify(token, secret(), { algorithms: ['HS256'] }) as jwt.JwtPayload; }
  catch {
    res.status(401).json({ error: "Сессия истекла, войдите снова" });
    return;
  }
  try {
    const user = (await pool.query(`SELECT t.id,t.email,t.name,t.school,t.role,t.status,t.must_change_password AS "mustChangePassword" FROM teachers t
      JOIN sessions s ON s.teacher_id=t.id WHERE s.id=$1 AND t.id=$2 AND s.expires_at>now()`, [payload.jti, payload.id])).rows[0];
    if (!user) { res.status(401).json({ error: 'Сессия истекла, войдите снова' }); return; }
    if (user.status !== 'approved') { res.status(403).json({ error: 'Доступ к аккаунту не одобрен или отозван' }); return; }
    req.teacher = publicTeacher(user);
    next();
  } catch (error) { next(error); }
}

export async function revokeSession(req: Request): Promise<void> {
  const token = tokenFromRequest(req);
  if (!token) return;
  let payload: jwt.JwtPayload;
  try { payload = jwt.verify(token, secret(), { algorithms: ['HS256'] }) as jwt.JwtPayload; } catch { return; }
  await pool.query('DELETE FROM sessions WHERE id=$1', [payload.jti]);
}

function passwordChangePending(user: AuthTeacher, res: Response): boolean {
  if (!user.mustChangePassword) return false;
  res.status(403).json({ error: "Сначала смените временный пароль", code: "PASSWORD_CHANGE_REQUIRED" });
  return true;
}

export function requireTeacher(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    const user = req.teacher;
    if (!user) return;
    if (user.role === "admin") {
      res.status(403).json({ error: "Админ работает в /admin, не в журнале учителя" });
      return;
    }
    if (user.status !== "approved") {
      res.status(403).json({ error: "Аккаунт ещё не одобрен администратором" });
      return;
    }
    if (passwordChangePending(user, res)) return;
    next();
  });
}

export function requireAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    const user = req.teacher;
    if (!user) return;
    if (user.role !== "admin") {
      res.status(403).json({ error: "Нужны права администратора" });
      return;
    }
    if (passwordChangePending(user, res)) return;
    next();
  });
}

export function publicTeacher(teacher: {
  id: string;
  email: string;
  name: string;
  school: string | null;
  role?: string | null;
  status?: string | null;
  mustChangePassword?: boolean | null;
}): AuthTeacher {
  return {
    id: teacher.id,
    email: teacher.email,
    name: teacher.name,
    school: teacher.school,
    role: teacher.role === "admin" ? "admin" : "teacher",
    status:
      teacher.status === "pending" || teacher.status === "rejected"
        ? teacher.status
        : "approved",
    mustChangePassword: Boolean(teacher.mustChangePassword),
  };
}
