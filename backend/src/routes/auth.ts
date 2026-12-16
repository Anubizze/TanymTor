import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { passwordProblem } from "@tanymtor/shared";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { teachers } from "../db/schema";
import {
  attachSession,
  clearSession,
  revokeSession,
  publicTeacher,
  requireAuth,
  type AuthedRequest,
} from "../middleware/auth";
import { accountAttempts, addressAttempts, registrations } from "../lib/rate-limit";
import { isBlockedDemoLogin, passwordMatches, setPassword } from "../services/accounts";

export const authRouter = Router();

function tooManyAttempts(res: Response, seconds: number): void {
  res.setHeader("Retry-After", String(seconds));
  res.status(429).json({ error: `Слишком много попыток. Повторите через ${Math.ceil(seconds / 60)} мин.` });
}

/** Checks limits and the password. Sends the error itself and returns null when the login must stop. */
async function findUserByPassword(req: Request, res: Response, email: string, password: string) {
  const address = req.ip ?? "unknown";
  const wait = addressAttempts.take(address) || accountAttempts.take(email);
  if (wait) {
    tooManyAttempts(res, wait);
    return null;
  }
  const [user] = await db.select().from(teachers).where(eq(teachers.email, email)).limit(1);
  res.locals.accountId = user?.id;
  if (!(await passwordMatches(password, user?.passwordHash))) {
    res.status(401).json({ error: "Неверный email или пароль" });
    return null;
  }
  if (isBlockedDemoLogin(user.id, password)) {
    res.status(403).json({ error: "Демо-пароль отключён на рабочем сервере" });
    return null;
  }
  accountAttempts.clear(email);
  addressAttempts.refund(address);
  return user;
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

authRouter.post("/login", async (req, res, next) => {
  try {
    const email = String(req.body?.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password ?? "");

    if (!validateEmail(email) || !password) {
      res.status(400).json({ error: "Введите email и пароль" });
      return;
    }

    const user = await findUserByPassword(req, res, email, password);
    if (!user) return;

    if (user.role === "admin") {
      res.status(403).json({
        error: "Это админ-аккаунт. Войдите через админку: /admin/login",
      });
      return;
    }

    if (user.status === "pending") {
      res.status(403).json({
        error: "Аккаунт ждёт одобрения администратора. Зайдите позже.",
      });
      return;
    }

    if (user.status === "rejected") {
      res.status(403).json({
        error: "Заявку отклонили. Напишите администратору школы.",
      });
      return;
    }

    const teacher = publicTeacher(user);
    const token = await attachSession(res, teacher);
    res.json({ token, teacher });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/admin/login", async (req, res, next) => {
  try {
    const email = String(req.body?.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password ?? "");

    if (!validateEmail(email) || !password) {
      res.status(400).json({ error: "Введите email и пароль" });
      return;
    }

    const user = await findUserByPassword(req, res, email, password);
    if (!user) return;

    if (user.role !== "admin" || user.status !== "approved") {
      res.status(403).json({
        error: "Это не админ. Учителя входят на обычной странице входа.",
      });
      return;
    }

    const teacher = publicTeacher(user);
    const token = await attachSession(res, teacher);
    res.json({ token, teacher });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password ?? "");
    const school = String(req.body?.school ?? "").trim() || null;

    if (name.length < 2) {
      res.status(400).json({ error: "Введите имя (минимум 2 символа)" });
      return;
    }
    if (!validateEmail(email)) {
      res.status(400).json({ error: "Введите корректный email" });
      return;
    }
    const problem = passwordProblem(password, email);
    if (problem) {
      res.status(400).json({ error: problem });
      return;
    }
    const wait = registrations.take(req.ip ?? "unknown");
    if (wait) {
      tooManyAttempts(res, wait);
      return;
    }

    const [existing] = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.email, email))
      .limit(1);

    if (existing) {
      res.status(409).json({ error: "Пользователь с таким email уже существует" });
      return;
    }

    await db.insert(teachers).values({
      id: `teacher-${randomUUID()}`,
      email,
      name,
      school,
      passwordHash: await bcrypt.hash(password, 10),
      role: "teacher",
      status: "pending",
    });

    res.status(201).json({
      pending: true,
      message:
        "Заявка отправлена. Администратор одобрит аккаунт — после этого можно войти.",
    });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const [user] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.id, req.teacher!.id))
      .limit(1);

    if (!user) {
      clearSession(res);
      res.status(401).json({ error: "Нужно войти в аккаунт" });
      return;
    }

    if (user.role !== "admin" && user.status !== "approved") {
      clearSession(res);
      res.status(401).json({ error: "Аккаунт ещё не одобрен администратором" });
      return;
    }

    res.json({ teacher: publicTeacher(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/password", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const teacher = req.teacher!;
    const currentPassword = String(req.body?.currentPassword ?? "");
    const newPassword = String(req.body?.newPassword ?? "");
    const problem = passwordProblem(newPassword, teacher.email);
    if (problem) {
      res.status(400).json({ error: problem });
      return;
    }
    const wait = accountAttempts.take(teacher.email);
    if (wait) {
      tooManyAttempts(res, wait);
      return;
    }
    const [user] = await db.select().from(teachers).where(eq(teachers.id, teacher.id)).limit(1);
    // 400, not 401: the session is valid and the page must not sign the user out.
    if (!(await passwordMatches(currentPassword, user?.passwordHash))) {
      res.status(400).json({ error: "Текущий пароль указан неверно" });
      return;
    }
    accountAttempts.clear(teacher.email);
    if (currentPassword === newPassword) {
      res.status(400).json({ error: "Новый пароль должен отличаться от текущего" });
      return;
    }
    await setPassword(teacher.id, newPassword, false);
    const updated = { ...teacher, mustChangePassword: false };
    const token = await attachSession(res, updated);
    res.json({ token, teacher: updated });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try { await revokeSession(req); clearSession(res); res.json({ ok: true }); }
  catch (error) { next(error); }
});
