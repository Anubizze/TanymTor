export interface Subject {
    id: string;
    name: string;
}
export interface StudentRef {
    id: string;
    name: string;
    classId?: string;
}
export type AssessmentType = "FO" | "SOR" | "SOCH" | "LESSON";
export interface Grade {
    id: string;
    studentId: string;
    subjectId: string;
    value: number;
    date: string;
    assessmentType?: AssessmentType;
}
export interface GradingScale {
    min: number;
    max: number;
    passingThreshold: number;
}
/** Inclusive school dates, YYYY-MM-DD. */
export interface Vacation {
    name: string;
    start: string;
    end: string;
}
export interface CriteriaOverrides {
    minGradesPerWeek?: number;
    minBaselineWeeks?: number;
    minAbsoluteDrop?: number;
    passingThreshold?: number;
}
export interface SchoolSettings {
    vacations: Vacation[];
    criteria: Partial<Record<AssessmentType, CriteriaOverrides>>;
}
export interface AnalysisConfig {
    scale: GradingScale;
    minGradesPerWeek: number;
    baselineWeeks: number;
    minBaselineWeeks: number;
    watchSigmas: number;
    attentionSigmas: number;
    minAbsoluteDrop: number;
    classWideDropThreshold: number;
    recoveryTolerance: number;
    sustainedWeeksForOutcome: number;
    reviewAfterWeeks: number;
    /**
     * 0: only the reporting week counts and declines must follow week by week.
     * Above 0 (rare works): the latest work stays current for this many school
     * weeks and works are compared in order, regardless of the gaps between them.
     */
    observationMaxAgeWeeks: number;
    vacations: Vacation[];
}
export interface WeeklyPoint {
    weekStart: string;
    average: number;
    gradeCount: number;
}
export interface StudentSubjectSeries {
    studentId: string;
    subjectId: string;
    points: WeeklyPoint[];
}
export interface ClassSubjectSeries {
    subjectId: string;
    points: WeeklyPoint[];
}
export type SignalLevel = "watch" | "attention" | "intervene";
export type SignalKind = "decline" | "below_threshold";
export interface Signal {
    id: string;
    studentId: string;
    subjectId: string;
    weekStart: string;
    level: SignalLevel;
    kind: SignalKind;
    current: number;
    previous: number;
    baseline: number;
    magnitude: number;
    classMagnitude: number;
    adjustedMagnitude: number;
    volatility: number;
    threshold: number;
    consecutiveDeclines: number;
    classWide: boolean;
    reasons: string[];
    message: string;
    disclaimer: string;
}
export type SignalEvaluation = {
    status: "insufficient_data";
    studentId: string;
    subjectId: string;
    weekStart: string | null;
    note: string;
} | {
    status: "stable";
    studentId: string;
    subjectId: string;
    weekStart: string;
    current: number;
    baseline: number;
    magnitude: number;
    volatility: number;
    threshold: number;
    note: string;
} | {
    status: "signal";
    studentId: string;
    subjectId: string;
    weekStart: string;
    signal: Signal;
};
export type InterventionStatus = "active" | "under_review" | "completed" | "cancelled";
export type InterventionOutcome = "recovered" | "partial" | "no_change" | "worsened" | "inconclusive";
export interface Intervention {
    assessmentType?: AssessmentType;
    id: string;
    signalId: string;
    studentId: string;
    subjectId: string;
    teacherId: string;
    presumedCause: string;
    action: string;
    baseline: number;
    dropLevel: number;
    startedAt: string;
    reviewAfterWeeks: number;
    status: InterventionStatus;
    closedAt?: string;
    completionNote?: string;
    finalReview?: InterventionReview;
}
export interface InterventionReview {
    interventionId: string;
    reviewedAt: string;
    weeksObserved: number;
    levelNow: number | null;
    changeSinceDrop: number;
    changeVsBaseline: number;
    classChangeSamePeriod: number;
    adjustedChange: number;
    sustainedWeeks: number;
    outcome: InterventionOutcome;
    message: string;
    caveat: string;
    dueAt: string;
    readyForReview: boolean;
    dataThrough: string | null;
}
//# sourceMappingURL=types.d.ts.map