import type { Vacation } from "./types";
/** A week is a vacation week when every weekday (Mon–Fri) falls into the school's vacations. */
export declare function isVacationWeek(weekStart: string, vacations?: Vacation[]): boolean;
/** The week itself when it is a school week, otherwise the closest earlier one. */
export declare function schoolWeekAtOrBefore(weekStart: string, vacations?: Vacation[]): string;
export declare function shiftSchoolWeeksBack(weekStart: string, count: number, vacations?: Vacation[]): string;
/** Neighbouring school weeks: a vacation between them does not break the sequence. */
export declare function areAdjacentSchoolWeeks(earlier: string, later: string, vacations?: Vacation[]): boolean;
//# sourceMappingURL=calendar.d.ts.map