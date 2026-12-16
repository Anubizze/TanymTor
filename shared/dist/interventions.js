"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REVIEW_CAVEAT = void 0;
exports.createIntervention = createIntervention;
exports.reviewIntervention = reviewIntervention;
const config_1 = require("./config");
const calendar_1 = require("./calendar");
const series_1 = require("./series");
const stats_1 = require("./stats");
const text_1 = require("./text");
exports.REVIEW_CAVEAT = "Изменение результата могло произойти и без вмешательства — в том числе за счёт естественного возврата к обычному уровню ученика. Система фиксирует совпадение во времени, а не причинно-следственную связь.";
function createIntervention(input) {
    const config = input.config ?? config_1.defaultConfig;
    return {
        id: input.id,
        signalId: input.signal.id,
        studentId: input.signal.studentId,
        subjectId: input.signal.subjectId,
        teacherId: input.teacherId,
        presumedCause: input.presumedCause,
        action: input.action,
        baseline: input.signal.baseline,
        dropLevel: input.signal.current,
        startedAt: input.startedAt ?? new Date().toISOString(),
        reviewAfterWeeks: input.reviewAfterWeeks ?? config.reviewAfterWeeks,
        status: "active",
    };
}
function reviewIntervention(intervention, series, classSeries, config = config_1.defaultConfig, reviewedAt = new Date().toISOString()) {
    if (intervention.finalReview)
        return intervention.finalReview;
    const startWeek = (0, series_1.isoWeekStart)(intervention.startedAt);
    const reviewDate = (0, series_1.schoolDate)(new Date(reviewedAt));
    const completedWeek = (0, calendar_1.schoolWeekAtOrBefore)((0, series_1.addWeeks)((0, series_1.isoWeekStart)(reviewDate), -1), config.vacations);
    const oldestAllowed = (0, calendar_1.shiftSchoolWeeksBack)(completedWeek, config.observationMaxAgeWeeks, config.vacations);
    const startDate = intervention.startedAt.includes("T") ? (0, series_1.schoolDate)(new Date(intervention.startedAt)) : intervention.startedAt;
    const dueAt = (0, series_1.addWeeks)(startDate, intervention.reviewAfterWeeks);
    const readyForReview = reviewDate >= dueAt;
    const observed = series.points.filter((point) => point.weekStart > startWeek && point.weekStart <= completedWeek &&
        point.gradeCount >= config.minGradesPerWeek && !(0, calendar_1.isVacationWeek)(point.weekStart, config.vacations)).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
    const latest = observed[observed.length - 1];
    const dataThrough = latest ? (0, series_1.addDays)(latest.weekStart, 6) : null;
    const enoughRecentWeeks = observed.slice(-config.sustainedWeeksForOutcome).every((point, index, tail) => index === 0 || follows(tail[index - 1], point, config));
    if (!readyForReview || !latest || latest.weekStart < oldestAllowed || !enoughRecentWeeks || observed.length < config.sustainedWeeksForOutcome) {
        return {
            interventionId: intervention.id,
            reviewedAt,
            weeksObserved: observed.length,
            levelNow: latest?.average ?? null,
            changeSinceDrop: latest ? (0, stats_1.round)(latest.average - intervention.dropLevel) : 0,
            changeVsBaseline: latest ? (0, stats_1.round)(latest.average - intervention.baseline) : 0,
            classChangeSamePeriod: 0,
            adjustedChange: 0,
            sustainedWeeks: 0,
            outcome: "inconclusive",
            message: config.observationMaxAgeWeeks ? `${!readyForReview ? `Проверка запланирована на ${dueAt}. ` : ""}Новых работ после начала: ${observed.length}. Минимум для вывода: ${config.sustainedWeeksForOutcome}, последняя не старше ${(0, text_1.pluralWeeks)(config.observationMaxAgeWeeks)}.` : `${!readyForReview ? `Проверка запланирована на ${dueAt}. ` : ""}После начала работы доступно ${(0, text_1.pluralWeeks)(observed.length)} с достаточным количеством оценок. Для вывода о результате нужно не менее ${(0, text_1.pluralWeeks)(config.sustainedWeeksForOutcome)} подряд, включая последнюю завершённую неделю.`,
            caveat: exports.REVIEW_CAVEAT,
            dueAt, readyForReview, dataThrough,
        };
    }
    const classChange = classSeries
        ? getClassChange(classSeries, startWeek, latest.weekStart)
        : 0;
    const changeSinceDrop = (0, stats_1.round)(latest.average - intervention.dropLevel);
    const changeVsBaseline = (0, stats_1.round)(latest.average - intervention.baseline);
    const adjustedChange = (0, stats_1.round)(changeSinceDrop - classChange);
    const recoveryLevel = intervention.baseline - config.recoveryTolerance;
    const sustainedWeeks = countSustained(observed, recoveryLevel, config);
    const outcome = decideOutcome({
        changeVsBaseline,
        changeSinceDrop,
        sustainedWeeks,
        config,
    });
    return {
        interventionId: intervention.id,
        reviewedAt,
        weeksObserved: observed.length,
        levelNow: latest.average,
        changeSinceDrop,
        changeVsBaseline,
        classChangeSamePeriod: (0, stats_1.round)(classChange),
        adjustedChange,
        sustainedWeeks,
        outcome,
        message: buildReviewMessage({
            outcome,
            intervention,
            levelNow: latest.average,
            sustainedWeeks,
            classChange,
            config,
        }),
        caveat: exports.REVIEW_CAVEAT,
        dueAt, readyForReview, dataThrough,
    };
}
function decideOutcome(args) {
    const { changeVsBaseline, changeSinceDrop, sustainedWeeks, config } = args;
    if (changeSinceDrop <= -config.minAbsoluteDrop)
        return "worsened";
    const reachedBaseline = changeVsBaseline >= -config.recoveryTolerance;
    const heldLongEnough = sustainedWeeks >= config.sustainedWeeksForOutcome;
    if (reachedBaseline && heldLongEnough && changeSinceDrop > 0) {
        return "recovered";
    }
    if (changeSinceDrop >= config.minAbsoluteDrop)
        return "partial";
    return "no_change";
}
function follows(earlier, later, config) {
    return config.observationMaxAgeWeeks > 0 || (0, calendar_1.areAdjacentSchoolWeeks)(earlier.weekStart, later.weekStart, config.vacations);
}
function countSustained(points, level, config) {
    let count = 0;
    for (let i = points.length - 1; i >= 0; i--) {
        if (points[i].average < level)
            break;
        if (i < points.length - 1 && !follows(points[i], points[i + 1], config))
            break;
        count++;
    }
    return count;
}
function getClassChange(classSeries, fromWeek, toWeek) {
    const from = (0, series_1.pointAt)(classSeries.points, fromWeek) ??
        classSeries.points.find((point) => point.weekStart >= fromWeek);
    const to = (0, series_1.pointAt)(classSeries.points, toWeek);
    if (!from || !to)
        return 0;
    return to.average - from.average;
}
function buildReviewMessage(args) {
    const { outcome, intervention, levelNow, sustainedWeeks, classChange } = args;
    const from = (0, text_1.formatScore)(intervention.dropLevel);
    const to = (0, text_1.formatScore)(levelNow);
    const baseline = (0, text_1.formatScore)(intervention.baseline);
    const classNote = Math.abs(classChange) >= args.config.classWideDropThreshold
        ? ` За тот же период средний балл класса изменился на ${(0, text_1.formatScore)(classChange)}. Это контекст для интерпретации динамики, а не доказательство причины изменения.`
        : "";
    switch (outcome) {
        case "recovered":
            return `После дополнительной работы наблюдается положительная динамика: средний результат повысился с ${from} до ${to} и держится ${args.config.observationMaxAgeWeeks ? `работ подряд: ${sustainedWeeks},` : (0, text_1.pluralWeeks)(sustainedWeeks)} на уровне до снижения (${baseline}).${classNote}`;
        case "partial":
            return `Наблюдается положительная динамика: средний результат повысился с ${from} до ${to}, но пока не закрепился на уровне до снижения (${baseline}). Рекомендуется продолжить работу.${classNote}`;
        case "worsened":
            return `После начала дополнительной работы результат продолжил снижаться: ${from} → ${to}. Рекомендуется пересмотреть принятое решение и провести повторную диагностику.${classNote}`;
        default:
            return `Значимого изменения результата не зафиксировано: ${from} → ${to}. Рекомендуется пересмотреть характер дополнительной работы.${classNote}`;
    }
}
