import type { AssessmentType, StudentRef, StudentSubjectSeries } from './types';
/** Weeks with fewer students are dropped: a tiny group would expose individual results. */
export declare const MIN_GROUP_SIZE = 5;
export declare const AI_PRIVACY_POLICY: Readonly<{
    mode: "openai_responses";
    externalTransferAllowed: true;
    granularity: "class_subject_aggregate";
    minGroupSize: 5;
    includesIndividualResults: false;
    includesNames: false;
    includesFreeText: false;
    includesExactDates: false;
}>;
export interface AiGroupWeek {
    offset: number;
    average: number;
    studentCount: number;
    gradeCount: number;
}
export interface AiGroup {
    ref: string;
    weeks: AiGroupWeek[];
    /** Students whose average moved by 0.5+ since the previous week; null when the group is too small. */
    lastWeekChange: {
        improved: number;
        declined: number;
        compared: number;
    } | null;
}
export interface AiMetricsInput {
    version: 2;
    assessmentType: AssessmentType;
    groups: AiGroup[];
}
export interface AiGroupKey {
    ref: string;
    classId: string;
    subjectId: string;
}
/** `keys` is never sent to the model; it is only used to put class/subject names back into the answer. */
export declare function prepareAiMetrics(snapshot: {
    students: StudentRef[];
    series: StudentSubjectSeries[];
    weekly: {
        weekStart: string;
    };
}, assessmentType: AssessmentType): {
    input: AiMetricsInput;
    keys: AiGroupKey[];
};
/** Allow-list serializer: rebuilds the payload from known numeric fields only. */
export declare function serializeAiMetrics(input: unknown): string;
/** Replaces G1, [G2]… in the model's answer with readable names. */
export declare function restoreGroupNames(text: string, labels: ReadonlyMap<string, string>): string;
//# sourceMappingURL=ai-metrics.d.ts.map