import { addDays, addWeeks } from "./series";
import type { Vacation } from "./types";

/** A year of steps is more than any real vacation; it only stops a broken calendar from looping. */
const MAX_STEPS = 60;

/** A week is a vacation week when every weekday (Mon–Fri) falls into the school's vacations. */
export function isVacationWeek(weekStart: string, vacations: Vacation[] = []): boolean {
  if (!vacations.length) return false;
  for (let day = 0; day < 5; day++) {
    const date = addDays(weekStart, day);
    if (!vacations.some((vacation) => vacation.start <= date && date <= vacation.end)) return false;
  }
  return true;
}

/** The week itself when it is a school week, otherwise the closest earlier one. */
export function schoolWeekAtOrBefore(weekStart: string, vacations: Vacation[] = []): string {
  let week = weekStart;
  for (let i = 0; i < MAX_STEPS && isVacationWeek(week, vacations); i++) week = addWeeks(week, -1);
  return week;
}

export function shiftSchoolWeeksBack(weekStart: string, count: number, vacations: Vacation[] = []): string {
  let week = schoolWeekAtOrBefore(weekStart, vacations);
  for (let i = 0; i < count; i++) week = schoolWeekAtOrBefore(addWeeks(week, -1), vacations);
  return week;
}

/** Neighbouring school weeks: a vacation between them does not break the sequence. */
export function areAdjacentSchoolWeeks(earlier: string, later: string, vacations: Vacation[] = []): boolean {
  return earlier < later && schoolWeekAtOrBefore(addWeeks(later, -1), vacations) === earlier;
}
