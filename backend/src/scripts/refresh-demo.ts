import "dotenv/config";
import { schoolDate } from "@tanymtor/shared";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { DEMO_TEACHER, SEED_CLASSES } from "../data/classroom";
import { buildDemoGrades, demoPeriodStart, DEMO_SUBJECT } from "../data/demo-grades";
import { db, pool } from "../db/client";
import { classes, grades, students, subjects } from "../db/schema";

/**
 * Пересобирает демо-оценки 7 «А» за последние 14 недель: прежние демо-записи этого
 * периода заменяются. Импорт, уроки, другие классы и более старые оценки не меняются.
 */
async function main() {
  const demoClass = SEED_CLASSES[0];
  const existing = await db
    .select({ id: students.id })
    .from(students)
    .innerJoin(classes, eq(students.classId, classes.id))
    .where(and(eq(classes.id, demoClass.id), eq(classes.teacherId, DEMO_TEACHER.id)));
  const ids = new Set(existing.map((row) => row.id));
  const roster = demoClass.students.filter((student) => ids.has(student.id));
  if (roster.length === 0) throw new Error("Демо-класс не найден. Запустите сервер с SEED_DEMO=true.");

  const today = schoolDate();
  const rows = buildDemoGrades(new Date(), roster)
    .filter((grade) => grade.date <= today)
    .map(({ id, studentId, subjectId, value, date, assessmentType = "FO" }) => ({ id, studentId, subjectId, value, date, assessmentType }));
  await db.insert(subjects).values(DEMO_SUBJECT).onConflictDoNothing();
  const removed = await db.transaction(async (tx) => {
    // Only ids produced by the demo generator: <student>-[sor-]<week>[-<number>].
    const old = await tx
      .delete(grades)
      .where(and(
        inArray(grades.studentId, roster.map((student) => student.id)),
        gte(grades.date, demoPeriodStart()),
        eq(grades.source, "manual"),
        sql`${grades.id} ~ ('^' || ${grades.studentId} || '-(sor-)?[0-9]{4}-[0-9]{2}-[0-9]{2}(-[0-9]+)?$')`
      ))
      .returning({ id: grades.id });
    await tx.insert(grades).values(rows);
    return old.length;
  });
  console.log(`Демо обновлено: учеников ${roster.length}, заменено оценок ${removed}, записано ${rows.length}`);
}

main()
  .catch((error) => {
    console.error("Не удалось обновить демо:", error.cause?.code ?? error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
