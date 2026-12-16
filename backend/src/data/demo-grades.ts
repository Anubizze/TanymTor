import {
  addDays,
  addWeeks,
  isoWeekStart,
  type Grade,
  type StudentRef,
  type Subject,
} from "@tanymtor/shared";

export const DEMO_SUBJECT: Subject = { id: "math", name: "Математика" };

export const DEMO_STUDENTS: StudentRef[] = [
  { id: "7a-1", name: "Алиева Айгерим" },
  { id: "7a-2", name: "Бекенов Арман" },
  { id: "7a-15", name: "Кенжебаев Дастан" },
  { id: "7a-8", name: "Тлеуберген Мадина" },
];

const WEEK_COUNT = 14;

const DAY_OFFSETS = [0, 2, 4, 1, 3];

const WEEKLY_GRADES: Record<string, number[][]> = {
  "7a-1": [
    [8, 8, 8],
    [9, 8, 8],
    [8, 8, 9],
    [8, 9, 8],
    [8, 8, 8],
    [9, 8, 8],
    [8, 8, 8],
    [8, 9, 8],
    [8, 8, 8],
    [9, 8, 8],
    [8, 8, 8],
    [8, 8, 9],
    [8, 8, 8],
    [8, 8, 8],
  ],
  "7a-2": [
    [6, 6, 6],
    [6, 7, 6],
    [6, 6, 7],
    [6, 6, 6],
    [7, 6, 6],
    [6, 7, 6],
    [7, 6, 7],
    [7, 7, 6],
    [7, 7, 7],
    [7, 8, 7],
    [7, 7, 8],
    [8, 7, 7],
    [8, 7, 8],
    [8, 7, 8],
  ],
  "7a-15": [
    [8, 7, 8],
    [7, 8, 7],
    [8, 7, 7],
    [7, 8, 8],
    [8, 7, 7],
    [7, 7, 8],
    [8, 8, 7],
    [7, 7, 7],
    [6, 6, 6],
    [6, 6, 6, 5],
    [6, 7, 6, 7, 6],
    [7, 7, 7],
    [7, 8, 7],
    [8, 7, 7, 8],
  ],
  "7a-8": [
    [6, 7, 6],
    [6, 6, 7],
    [7, 6, 6],
    [6, 6, 6],
    [6, 7, 6],
    [7, 6, 7],
    [6, 6, 7],
    [6, 7, 6],
    [6, 6, 6],
    [6, 7, 6],
    [6, 6, 6],
    [6, 7, 6],
    [6, 6, 6],
    [6, 6, 5],
  ],
};

/**
 * Последние недели учеников с открытыми сигналами, по одному на каждый уровень.
 * Последний элемент — текущая неделя, она повторяет предыдущую, поэтому сигнал
 * остаётся и после смены недели.
 */
const DECLINES: Record<string, number[][]> = {
  // Наблюдение: небольшое снижение.
  "7a-3": [[8, 8, 7], [8, 8, 7]],
  // Внимание: резкий спад за одну неделю.
  "7a-4": [[5, 5, 5], [5, 5, 5]],
  // Действовать: снижение три недели подряд.
  "7a-5": [[7, 6, 7], [6, 6, 6], [5, 5, 5], [5, 5, 5]],
};

/** Недели, в которые класс писал СОР: три работы, последняя две недели назад. */
const SOR_WEEKS = [3, 7, 11];
const SOR_DECLINES: Record<string, number[]> = {
  "7a-4": [7, 7, 5],
  "7a-5": [8, 7, 4],
};

/** Ровная успеваемость для остальных учеников, чтобы у класса было достаточно данных. */
function steadyWeeks(studentIndex: number): number[][] {
  const base = 6 + (studentIndex % 3);
  return Array.from({ length: WEEK_COUNT }, (_, week) =>
    [0, 1, 2].map((i) => base + ((studentIndex + week + i) % 3 === 0 ? 1 : 0))
  );
}

/** Начало периода, который целиком описывают демо-данные. */
export function demoPeriodStart(now: Date = new Date()): string {
  return addWeeks(isoWeekStart(now.toISOString()), -(WEEK_COUNT - 1));
}

export function buildDemoGrades(
  now: Date = new Date(),
  students: StudentRef[] = DEMO_STUDENTS
): Grade[] {
  const currentWeek = isoWeekStart(now.toISOString());
  const grades: Grade[] = [];

  for (const [studentIndex, student] of students.entries()) {
    const decline = DECLINES[student.id] ?? [];
    const weeks = WEEKLY_GRADES[student.id]
      ?? [...steadyWeeks(studentIndex).slice(0, WEEK_COUNT - decline.length), ...decline];

    SOR_WEEKS.forEach((weekIndex, work) => {
      const weekStart = addWeeks(currentWeek, weekIndex - (WEEK_COUNT - 1));
      grades.push({
        id: `${student.id}-sor-${weekStart}`,
        studentId: student.id,
        subjectId: DEMO_SUBJECT.id,
        assessmentType: "SOR",
        value: SOR_DECLINES[student.id]?.[work] ?? 6.5 + (studentIndex % 3) + (work === 1 ? 0.5 : 0),
        date: addDays(weekStart, 3),
      });
    });

    weeks.forEach((values, weekIndex) => {
      const weekStart = addWeeks(currentWeek, weekIndex - (WEEK_COUNT - 1));

      values.forEach((value, gradeIndex) => {
        const offset = DAY_OFFSETS[gradeIndex % DAY_OFFSETS.length];
        grades.push({
          id: `${student.id}-${weekStart}-${gradeIndex}`,
          studentId: student.id,
          subjectId: DEMO_SUBJECT.id,
          value,
          date: addDays(weekStart, offset),
        });
      });
    });
  }

  return grades.sort((a, b) => a.date.localeCompare(b.date));
}
