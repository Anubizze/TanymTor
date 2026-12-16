import type { AnalysisConfig, ClassSubjectSeries, Grade, SignalEvaluation, StudentRef, Subject } from "./types";
export type WeeklyAnalysisResult = SignalEvaluation & {
    studentName: string;
    previous: number | null;
    current: number | null;
    change: number | null;
    gradeCount: number;
    recentGrades: Grade[];
};
export declare function seriesKey(studentId: string, subjectId: string): string;
/** Analyse only the last completed school week, skipping vacations; never use future/partial data. */
export declare function analyzeWeeklyGrades(grades: Grade[], students: StudentRef[], subjects: Subject[], config?: AnalysisConfig, asOf?: string): {
    series: import("./types").StudentSubjectSeries[];
    classSeriesByPair: Map<string, ClassSubjectSeries>;
    results: WeeklyAnalysisResult[];
    weekStart: string;
    periodEnd: string;
    criteria: AnalysisConfig;
    latestGradeDate: string | null;
};
//# sourceMappingURL=weekly-analysis.d.ts.map