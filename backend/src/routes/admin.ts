import { desc, eq, ne } from "drizzle-orm";
import { Router } from "express";
import { db, pool } from "../db/client";
import { teachers } from "../db/schema";
import { publicTeacher, type AuthedRequest } from "../middleware/auth";
import { accountAttempts } from "../lib/rate-limit";
import { setPassword, temporaryPassword } from "../services/accounts";
import { retentionPolicy } from "../services/retention";
import { loadSchoolSettings, saveSchoolSettings } from "../services/school-settings";

export const adminRouter = Router();

/** The password is shown once and is not stored in readable form. */
adminRouter.post("/teachers/:id/reset-password", async (req: AuthedRequest, res, next) => {
  try {
    const [user] = await db.select().from(teachers).where(eq(teachers.id, req.params.id)).limit(1);
    if (!user || user.role === "admin") {
      res.status(404).json({ error: "Учитель не найден" });
      return;
    }
    const password = temporaryPassword();
    await setPassword(user.id, password, true);
    accountAttempts.clear(user.email);
    res.json({ temporaryPassword: password });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/settings", async (_req, res, next) => {
  try {
    res.json({ settings: await loadSchoolSettings(), retention: retentionPolicy() });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/settings", async (req: AuthedRequest, res, next) => {
  try {
    res.json({ settings: await saveSchoolSettings(req.body, req.teacher!.id), retention: retentionPolicy() });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/access-log", async (req, res, next) => {
  try {
    const before = /^\d{1,18}$/.test(String(req.query.before ?? "")) ? String(req.query.before) : null;
    const { rows } = await pool.query(
      `SELECT l.id::text AS id, l.at, l.action, l.target_id AS "targetId", l.status, l.ip, t.name AS "actorName", t.email AS "actorEmail"
         FROM access_log l LEFT JOIN teachers t ON t.id = l.actor_id
        WHERE $1::bigint IS NULL OR l.id < $1::bigint
        ORDER BY l.id DESC LIMIT 50`,
      [before]
    );
    res.json({ entries: rows });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/teachers", async (req: AuthedRequest, res, next) => {
  try {
    const rows = await db
      .select()
      .from(teachers)
      .where(ne(teachers.role, "admin"))
      .orderBy(desc(teachers.createdAt));

    res.json({
      teachers: rows.map((row) => ({
        ...publicTeacher(row),
        createdAt: row.createdAt,
        approvedAt: row.approvedAt,
        approvedBy: row.approvedBy,
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/teachers/:id/approve", async (req: AuthedRequest, res, next) => {
  try {
    const [user] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.id, req.params.id))
      .limit(1);

    if (!user || user.role === "admin") {
      res.status(404).json({ error: "Учитель не найден" });
      return;
    }

    const [updated] = await db
      .update(teachers)
      .set({
        status: "approved",
        approvedAt: new Date(),
        approvedBy: req.teacher!.id,
      })
      .where(eq(teachers.id, user.id))
      .returning();

    res.json({ teacher: publicTeacher(updated) });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/teachers/:id/reject", async (req: AuthedRequest, res, next) => {
  try {
    const [user] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.id, req.params.id))
      .limit(1);

    if (!user || user.role === "admin") {
      res.status(404).json({ error: "Учитель не найден" });
      return;
    }

    const [updated] = await db
      .update(teachers)
      .set({
        status: "rejected",
        approvedAt: new Date(),
        approvedBy: req.teacher!.id,
      })
      .where(eq(teachers.id, user.id))
      .returning();

    res.json({ teacher: publicTeacher(updated) });
  } catch (error) {
    next(error);
  }
});
