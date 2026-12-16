import type { AnalysisConfig, AssessmentType, SchoolSettings } from "./types";
export declare const defaultConfig: AnalysisConfig;
export declare const ASSESSMENT_TYPES: AssessmentType[];
export declare const EMPTY_SCHOOL_SETTINGS: SchoolSettings;
/** Fields the school may change, with the limits that keep the calculation meaningful. */
export declare const CRITERIA_LIMITS: {
    readonly minGradesPerWeek: {
        readonly min: 1;
        readonly max: 10;
        readonly integer: true;
        readonly label: "Оценок за неделю, не меньше";
    };
    readonly minBaselineWeeks: {
        readonly min: 2;
        readonly max: 8;
        readonly integer: true;
        readonly label: "Наблюдений для личной нормы, не меньше";
    };
    readonly minAbsoluteDrop: {
        readonly min: 0.3;
        readonly max: 5;
        readonly integer: false;
        readonly label: "Снижение для сигнала, баллов";
    };
    readonly passingThreshold: {
        readonly min: 1;
        readonly max: 9;
        readonly integer: false;
        readonly label: "Порог успешности, баллов";
    };
};
export declare function withConfig(overrides: Partial<AnalysisConfig>): AnalysisConfig;
export declare function configForType(type: AssessmentType, settings?: SchoolSettings): AnalysisConfig;
/** Validates untrusted input. Throws an Error with a user-facing message. */
export declare function parseSchoolSettings(input: unknown): SchoolSettings;
//# sourceMappingURL=config.d.ts.map