import {
  analyzeWeeklyGrades,
  type ClassSubjectSeries,
  type Grade,
  type SignalEvaluation,
  type StudentRef,
  type StudentSubjectSeries,
  type Subject,
  type AssessmentType,
  configForType,
} from "@tanymtor/shared";
import { getGradeSource, type GradeSource } from "./grade-source";
import { loadSchoolSettings } from "./school-settings";
import { studentIdsForTeacher } from "./scope";

export interface AnalysisSnapshot {
  source: GradeSource;
  students: StudentRef[];
  subjects: Subject[];
  grades: Grade[];
  series: StudentSubjectSeries[];
  classSeriesByPair: Map<string, ClassSubjectSeries>;
  weekly: ReturnType<typeof analyzeWeeklyGrades>;
}

export async function loadAnalysis(
  teacherId?: string, assessmentType: AssessmentType = "FO", asOf?: string
): Promise<AnalysisSnapshot> {
  const source = getGradeSource();
  let [students, subjects, grades] = await Promise.all([
    source.fetchStudents(),
    source.fetchSubjects(),
    source.fetchGrades(),
  ]);

  if (teacherId) {
    const allowed = await studentIdsForTeacher(teacherId);
    students = students.filter((student) => allowed.has(student.id));
    grades = grades.filter((grade) => allowed.has(grade.studentId));
    const subjectIds = new Set(grades.map((grade) => grade.subjectId));
    subjects = subjects.filter((subject) => subjectIds.has(subject.id));
  }

  grades = grades.filter(grade => (grade.assessmentType ?? "FO") === assessmentType);
  const weekly = analyzeWeeklyGrades(grades, students, subjects, configForType(assessmentType, await loadSchoolSettings()), asOf);
  for (const result of weekly.results) {
    if (result.status === "signal" && assessmentType !== "FO") result.signal.id += `:${assessmentType}`;
  }

  return {
    source,
    students,
    subjects,
    grades,
    series: weekly.series,
    classSeriesByPair: weekly.classSeriesByPair,
    weekly,
  };
}

export function parseAssessmentType(value: unknown): AssessmentType {
  if (value === undefined) return "FO";
  if (value === "FO" || value === "SOR" || value === "SOCH" || value === "LESSON") return value;
  throw Object.assign(new Error("Тип оценивания: FO, SOR, SOCH или LESSON"), { status: 400 });
}

export function evaluateSnapshot(
  snapshot: AnalysisSnapshot
): SignalEvaluation[] {
  return snapshot.weekly.results;
}

export function findSeries(
  series: StudentSubjectSeries[],
  studentId: string,
  subjectId: string
): StudentSubjectSeries | undefined {
  return series.find(
    (item) => item.studentId === studentId && item.subjectId === subjectId
  );
}

export function isSignal(
  evaluation: SignalEvaluation
): evaluation is Extract<SignalEvaluation, { status: "signal" }> {
  return evaluation.status === "signal";
}
