"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CRITERIA_LIMITS = exports.EMPTY_SCHOOL_SETTINGS = exports.ASSESSMENT_TYPES = exports.defaultConfig = void 0;
exports.withConfig = withConfig;
exports.configForType = configForType;
exports.parseSchoolSettings = parseSchoolSettings;
exports.defaultConfig = {
    scale: { min: 0, max: 10, passingThreshold: 5 },
    minGradesPerWeek: 3,
    baselineWeeks: 8,
    minBaselineWeeks: 3,
    watchSigmas: 1,
    attentionSigmas: 1.5,
    minAbsoluteDrop: 0.5,
    classWideDropThreshold: 0.5,
    recoveryTolerance: 0.3,
    sustainedWeeksForOutcome: 2,
    reviewAfterWeeks: 3,
    observationMaxAgeWeeks: 0,
    vacations: [],
};
/**
 * Starting criteria per assessment type. SOR and SOCH are written a few times a
 * term, so works are compared with each other rather than week by week, and a
 * larger drop is required because each point rests on a single mark.
 */
const TYPE_DEFAULTS = {
    FO: {},
    LESSON: { minGradesPerWeek: 2 },
    SOR: { minGradesPerWeek: 1, minBaselineWeeks: 2, minAbsoluteDrop: 1, sustainedWeeksForOutcome: 1, reviewAfterWeeks: 6, observationMaxAgeWeeks: 4 },
    SOCH: { minGradesPerWeek: 1, minBaselineWeeks: 2, baselineWeeks: 4, minAbsoluteDrop: 1, sustainedWeeksForOutcome: 1, reviewAfterWeeks: 10, observationMaxAgeWeeks: 8 },
};
exports.ASSESSMENT_TYPES = ["FO", "SOR", "SOCH", "LESSON"];
exports.EMPTY_SCHOOL_SETTINGS = { vacations: [], criteria: {} };
/** Fields the school may change, with the limits that keep the calculation meaningful. */
exports.CRITERIA_LIMITS = {
    minGradesPerWeek: { min: 1, max: 10, integer: true, label: "Оценок за неделю, не меньше" },
    minBaselineWeeks: { min: 2, max: 8, integer: true, label: "Наблюдений для личной нормы, не меньше" },
    minAbsoluteDrop: { min: 0.3, max: 5, integer: false, label: "Снижение для сигнала, баллов" },
    passingThreshold: { min: 1, max: 9, integer: false, label: "Порог успешности, баллов" },
};
function withConfig(overrides) {
    return { ...exports.defaultConfig, ...overrides };
}
function configForType(type, settings = exports.EMPTY_SCHOOL_SETTINGS) {
    const { passingThreshold, ...overrides } = settings.criteria[type] ?? {};
    const config = { ...exports.defaultConfig, ...TYPE_DEFAULTS[type], ...overrides, vacations: settings.vacations };
    return {
        ...config,
        baselineWeeks: Math.max(config.baselineWeeks, config.minBaselineWeeks),
        scale: { ...exports.defaultConfig.scale, passingThreshold: passingThreshold ?? exports.defaultConfig.scale.passingThreshold },
    };
}
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
/** Validates untrusted input. Throws an Error with a user-facing message. */
function parseSchoolSettings(input) {
    if (!isObject(input) || !Array.isArray(input.vacations) || !isObject(input.criteria))
        throw new Error("Некорректные настройки");
    if (input.vacations.length > 30)
        throw new Error("Можно сохранить не больше 30 периодов каникул");
    const vacations = input.vacations.map((item) => {
        if (!isObject(item))
            throw new Error("Некорректный период каникул");
        const name = String(item.name ?? "").trim().slice(0, 60) || "Каникулы";
        if (!isDate(item.start) || !isDate(item.end))
            throw new Error(`${name}: укажите даты начала и конца`);
        if (item.end < item.start)
            throw new Error(`${name}: конец раньше начала`);
        if (Date.parse(item.end) - Date.parse(item.start) > 120 * 86_400_000)
            throw new Error(`${name}: период длиннее 120 дней`);
        return { name, start: item.start, end: item.end };
    }).sort((a, b) => a.start.localeCompare(b.start));
    const criteria = {};
    for (const type of exports.ASSESSMENT_TYPES) {
        const raw = input.criteria[type];
        if (raw === undefined)
            continue;
        if (!isObject(raw))
            throw new Error("Некорректные критерии");
        const parsed = {};
        for (const [key, limit] of Object.entries(exports.CRITERIA_LIMITS)) {
            const value = raw[key];
            if (value === undefined)
                continue;
            if (typeof value !== "number" || !Number.isFinite(value) || value < limit.min || value > limit.max || (limit.integer && !Number.isInteger(value))) {
                throw new Error(`${limit.label}: ${limit.integer ? "целое число " : ""}от ${limit.min} до ${limit.max}`);
            }
            parsed[key] = value;
        }
        criteria[type] = parsed;
    }
    return { vacations, criteria };
}
