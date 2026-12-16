import "dotenv/config";
import { schoolDate } from "@tanymtor/shared";
import { and, eq } from "drizzle-orm";
import { DEMO_TEACHER, SEED_CLASSES } from "../data/classroom";
import { buildDemoGrades, DEMO_SUBJECT } from "../data/demo-grades";
import { db, pool } from "../db/client";
import { classes, grades, students, subjects } from "../db/schema";

/** Добавляет свежие оценки демо-классу. Существующие записи не меняются и не удаляются. */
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
    .map(({ id, studentId, subjectId, value, date }) => ({ id, studentId, subjectId, value, date }));
  await db.insert(subjects).values(DEMO_SUBJECT).onConflictDoNothing();
  const added = await db.insert(grades).values(rows).onConflictDoNothing().returning({ id: grades.id });
  console.log(`Демо обновлено: учеников ${roster.length}, добавлено оценок ${added.length}`);
}

main()
  .catch((error) => {
    console.error("Не удалось обновить демо:", error.cause?.code ?? error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
