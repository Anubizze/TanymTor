import { defaultConfig } from "./config";
import { isVacationWeek, schoolWeekAtOrBefore, shiftSchoolWeeksBack } from "./calendar";
import { addDays, addWeeks, buildClassSeriesBySubject, buildStudentSeries, isoWeekStart, schoolDate } from "./series";
import { evaluateStudentSubject } from "./signals";
import { round } from "./stats";
import type { AnalysisConfig, ClassSubjectSeries, Grade, SignalEvaluation, StudentRef, Subject } from "./types";

export type WeeklyAnalysisResult = SignalEvaluation & {
  studentName: string;
  previous: number | null;
  current: number | null;
  change: number | null;
  gradeCount: number;
  recentGrades: Grade[];
};

export function seriesKey(studentId: string, subjectId: string): string {
  return JSON.stringify([studentId, subjectId]);
}

/** Analyse only the last completed school week, skipping vacations; never use future/partial data. */
export function analyzeWeeklyGrades(
  grades: Grade[], students: StudentRef[], subjects: Subject[],
  config: AnalysisConfig = defaultConfig, asOf: string = schoolDate()
) {
  const weekStart = schoolWeekAtOrBefore(addWeeks(isoWeekStart(asOf), -1), config.vacations);
  const previousWeek = shiftSchoolWeeksBack(weekStart, 1, config.vacations);
  const oldestAllowed = shiftSchoolWeeksBack(weekStart, config.observationMaxAgeWeeks, config.vacations);
  const periodEnd = addDays(weekStart, 6);
  const studentIds = new Set(students.map((student) => student.id));
  const subjectIds = new Set(subjects.map((subject) => subject.id));
  const eligible = grades.filter((grade) => studentIds.has(grade.studentId) && subjectIds.has(grade.subjectId)
    && grade.date.slice(0, 10) <= periodEnd && Number.isFinite(grade.value)
    && grade.value >= config.scale.min && grade.value <= config.scale.max);
  const series = buildStudentSeries(eligible);
  const byPair = new Map(series.map((item) => [seriesKey(item.studentId, item.subjectId), item]));
  const recentByPair = new Map<string, Grade[]>();
  for (const grade of [...eligible].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) {
    const key = seriesKey(grade.studentId, grade.subjectId);
    recentByPair.set(key, [...(recentByPair.get(key) ?? []).slice(-2), grade]);
  }
  const classSeriesByPair = new Map<string, ClassSubjectSeries>();
  const classIds = new Set(students.map((student) => student.classId ?? "unassigned"));
  for (const classId of classIds) {
    const members = students.filter((student) => (student.classId ?? "unassigned") === classId);
    const memberIds = new Set(members.map((student) => student.id));
    const classSeries = buildClassSeriesBySubject(series.filter((item) => memberIds.has(item.studentId)));
    for (const member of members) for (const [subjectId, points] of classSeries) {
      classSeriesByPair.set(seriesKey(member.id, subjectId), points);
    }
  }
  const results: WeeklyAnalysisResult[] = students.flatMap((student) => subjects.map((subject) => {
    const key = seriesKey(student.id, subject.id);
    const item = byPair.get(key) ?? { studentId: student.id, subjectId: subject.id, points: [] };
    // Rare works: compare the two latest works instead of two neighbouring weeks.
    const works = config.observationMaxAgeWeeks ? item.points.filter((point) => !isVacationWeek(point.weekStart, config.vacations)) : [];
    const latest = config.observationMaxAgeWeeks
      ? works.filter((point) => point.weekStart >= oldestAllowed).at(-1)
      : item.points.find((point) => point.weekStart === weekStart);
    const previous = config.observationMaxAgeWeeks
      ? (latest && works[works.indexOf(latest) - 1])
      : item.points.find((point) => point.weekStart === previousWeek);
    return {
      ...evaluateStudentSubject(item, classSeriesByPair.get(key), config, weekStart),
      studentName: student.name,
      current: latest?.average ?? null,
      previous: previous?.average ?? null,
      change: latest && previous ? round(latest.average - previous.average) : null,
      gradeCount: latest?.gradeCount ?? 0,
      recentGrades: recentByPair.get(key) ?? [],
    } as WeeklyAnalysisResult;
  }));
  return { series, classSeriesByPair, results, weekStart, periodEnd, criteria: config,
    latestGradeDate: eligible.map((grade) => grade.date).sort().at(-1) ?? null };
}
