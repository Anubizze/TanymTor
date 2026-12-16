"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isVacationWeek = isVacationWeek;
exports.schoolWeekAtOrBefore = schoolWeekAtOrBefore;
exports.shiftSchoolWeeksBack = shiftSchoolWeeksBack;
exports.areAdjacentSchoolWeeks = areAdjacentSchoolWeeks;
const series_1 = require("./series");
/** A year of steps is more than any real vacation; it only stops a broken calendar from looping. */
const MAX_STEPS = 60;
/** A week is a vacation week when every weekday (Mon–Fri) falls into the school's vacations. */
function isVacationWeek(weekStart, vacations = []) {
    if (!vacations.length)
        return false;
    for (let day = 0; day < 5; day++) {
        const date = (0, series_1.addDays)(weekStart, day);
        if (!vacations.some((vacation) => vacation.start <= date && date <= vacation.end))
            return false;
    }
    return true;
}
/** The week itself when it is a school week, otherwise the closest earlier one. */
function schoolWeekAtOrBefore(weekStart, vacations = []) {
    let week = weekStart;
    for (let i = 0; i < MAX_STEPS && isVacationWeek(week, vacations); i++)
        week = (0, series_1.addWeeks)(week, -1);
    return week;
}
function shiftSchoolWeeksBack(weekStart, count, vacations = []) {
    let week = schoolWeekAtOrBefore(weekStart, vacations);
    for (let i = 0; i < count; i++)
        week = schoolWeekAtOrBefore((0, series_1.addWeeks)(week, -1), vacations);
    return week;
}
/** Neighbouring school weeks: a vacation between them does not break the sequence. */
function areAdjacentSchoolWeeks(earlier, later, vacations = []) {
    return earlier < later && schoolWeekAtOrBefore((0, series_1.addWeeks)(later, -1), vacations) === earlier;
}
