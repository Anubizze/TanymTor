"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seriesKey = seriesKey;
exports.analyzeWeeklyGrades = analyzeWeeklyGrades;
const config_1 = require("./config");
const calendar_1 = require("./calendar");
const series_1 = require("./series");
const signals_1 = require("./signals");
const stats_1 = require("./stats");
function seriesKey(studentId, subjectId) {
    return JSON.stringify([studentId, subjectId]);
}
/** Analyse only the last completed school week, skipping vacations; never use future/partial data. */
function analyzeWeeklyGrades(grades, students, subjects, config = config_1.defaultConfig, asOf = (0, series_1.schoolDate)()) {
    const weekStart = (0, calendar_1.schoolWeekAtOrBefore)((0, series_1.addWeeks)((0, series_1.isoWeekStart)(asOf), -1), config.vacations);
    const previousWeek = (0, calendar_1.shiftSchoolWeeksBack)(weekStart, 1, config.vacations);
    const oldestAllowed = (0, calendar_1.shiftSchoolWeeksBack)(weekStart, config.observationMaxAgeWeeks, config.vacations);
    const periodEnd = (0, series_1.addDays)(weekStart, 6);
    const studentIds = new Set(students.map((student) => student.id));
    const subjectIds = new Set(subjects.map((subject) => subject.id));
    const eligible = grades.filter((grade) => studentIds.has(grade.studentId) && subjectIds.has(grade.subjectId)
        && grade.date.slice(0, 10) <= periodEnd && Number.isFinite(grade.value)
        && grade.value >= config.scale.min && grade.value <= config.scale.max);
    const series = (0, series_1.buildStudentSeries)(eligible);
    const byPair = new Map(series.map((item) => [seriesKey(item.studentId, item.subjectId), item]));
    const recentByPair = new Map();
    for (const grade of [...eligible].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) {
        const key = seriesKey(grade.studentId, grade.subjectId);
        recentByPair.set(key, [...(recentByPair.get(key) ?? []).slice(-2), grade]);
    }
    const classSeriesByPair = new Map();
    const classIds = new Set(students.map((student) => student.classId ?? "unassigned"));
    for (const classId of classIds) {
        const members = students.filter((student) => (student.classId ?? "unassigned") === classId);
        const memberIds = new Set(members.map((student) => student.id));
        const classSeries = (0, series_1.buildClassSeriesBySubject)(series.filter((item) => memberIds.has(item.studentId)));
        for (const member of members)
            for (const [subjectId, points] of classSeries) {
                classSeriesByPair.set(seriesKey(member.id, subjectId), points);
            }
    }
    const results = students.flatMap((student) => subjects.map((subject) => {
        const key = seriesKey(student.id, subject.id);
        const item = byPair.get(key) ?? { studentId: student.id, subjectId: subject.id, points: [] };
        // Rare works: compare the two latest works instead of two neighbouring weeks.
        const works = config.observationMaxAgeWeeks ? item.points.filter((point) => !(0, calendar_1.isVacationWeek)(point.weekStart, config.vacations)) : [];
        const latest = config.observationMaxAgeWeeks
            ? works.filter((point) => point.weekStart >= oldestAllowed).at(-1)
            : item.points.find((point) => point.weekStart === weekStart);
        const previous = config.observationMaxAgeWeeks
            ? (latest && works[works.indexOf(latest) - 1])
            : item.points.find((point) => point.weekStart === previousWeek);
        return {
            ...(0, signals_1.evaluateStudentSubject)(item, classSeriesByPair.get(key), config, weekStart),
            studentName: student.name,
            current: latest?.average ?? null,
            previous: previous?.average ?? null,
            change: latest && previous ? (0, stats_1.round)(latest.average - previous.average) : null,
            gradeCount: latest?.gradeCount ?? 0,
            recentGrades: recentByPair.get(key) ?? [],
        };
    }));
    return { series, classSeriesByPair, results, weekStart, periodEnd, criteria: config,
        latestGradeDate: eligible.map((grade) => grade.date).sort().at(-1) ?? null };
}
