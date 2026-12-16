import type { AssessmentType } from "./types";
export interface ParsedGradeRow {
    name: string;
    subject: string;
    date: string;
    value: number;
    assessmentType: AssessmentType;
    rawValue: number;
    maxValue: number;
    externalId?: string;
}
export interface GradeImportIssue {
    row: number;
    message: string;
}
export declare function parseGradeCsvReport(text: string): {
    rows: ParsedGradeRow[];
    errors: GradeImportIssue[];
};
/** Compatibility helper; use the report API for transactional imports. */
export declare function parseGradeCsv(text: string): ParsedGradeRow[];
//# sourceMappingURL=grade-csv.d.ts.map