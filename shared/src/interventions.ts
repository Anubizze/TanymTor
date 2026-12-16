import { defaultConfig } from "./config";
import { areAdjacentSchoolWeeks, isVacationWeek, schoolWeekAtOrBefore, shiftSchoolWeeksBack } from "./calendar";
import { addDays, addWeeks, isoWeekStart, pointAt, schoolDate } from "./series";
import { round } from "./stats";
import { formatScore, pluralWeeks } from "./text";
import type {
  AnalysisConfig,
  ClassSubjectSeries,
  Intervention,
  InterventionOutcome,
  InterventionReview,
  Signal,
  StudentSubjectSeries,
  WeeklyPoint,
} from "./types";

export const REVIEW_CAVEAT =
  "Изменение результата могло произойти и без вмешательства — в том числе за счёт естественного возврата к обычному уровню ученика. Система фиксирует совпадение во времени, а не причинно-следственную связь.";

export interface CreateInterventionInput {
  id: string;
  signal: Signal;
  teacherId: string;
  presumedCause: string;
  action: string;
  startedAt?: string;
  reviewAfterWeeks?: number;
  config?: AnalysisConfig;
}

export function createIntervention(
  input: CreateInterventionInput
): Intervention {
  const config = input.config ?? defaultConfig;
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

export function reviewIntervention(
  intervention: Intervention,
  series: StudentSubjectSeries,
  classSeries: ClassSubjectSeries | undefined,
  config: AnalysisConfig = defaultConfig,
  reviewedAt: string = new Date().toISOString()
): InterventionReview {
  if (intervention.finalReview) return intervention.finalReview;
  const startWeek = isoWeekStart(intervention.startedAt);
  const reviewDate = schoolDate(new Date(reviewedAt));
  const completedWeek = schoolWeekAtOrBefore(addWeeks(isoWeekStart(reviewDate), -1), config.vacations);
  const oldestAllowed = shiftSchoolWeeksBack(completedWeek, config.observationMaxAgeWeeks, config.vacations);
  const startDate = intervention.startedAt.includes("T") ? schoolDate(new Date(intervention.startedAt)) : intervention.startedAt;
  const dueAt = addWeeks(startDate, intervention.reviewAfterWeeks);
  const readyForReview = reviewDate >= dueAt;
  const observed = series.points.filter(
    (point) =>
      point.weekStart > startWeek && point.weekStart <= completedWeek &&
      point.gradeCount >= config.minGradesPerWeek && !isVacationWeek(point.weekStart, config.vacations)
  ).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  const latest = observed[observed.length - 1];
  const dataThrough = latest ? addDays(latest.weekStart, 6) : null;
  const enoughRecentWeeks = observed.slice(-config.sustainedWeeksForOutcome).every(
    (point, index, tail) => index === 0 || follows(tail[index - 1], point, config)
  );

  if (!readyForReview || !latest || latest.weekStart < oldestAllowed || !enoughRecentWeeks || observed.length < config.sustainedWeeksForOutcome) {
    return {
      interventionId: intervention.id,
      reviewedAt,
      weeksObserved: observed.length,
      levelNow: latest?.average ?? null,
      changeSinceDrop: latest ? round(latest.average - intervention.dropLevel) : 0,
      changeVsBaseline: latest ? round(latest.average - intervention.baseline) : 0,
      classChangeSamePeriod: 0,
      adjustedChange: 0,
      sustainedWeeks: 0,
      outcome: "inconclusive",
      message: config.observationMaxAgeWeeks ? `${!readyForReview ? `Проверка запланирована на ${dueAt}. ` : ""}Новых работ после начала: ${observed.length}. Минимум для вывода: ${config.sustainedWeeksForOutcome}, последняя не старше ${pluralWeeks(config.observationMaxAgeWeeks)}.` : `${!readyForReview ? `Проверка запланирована на ${dueAt}. ` : ""}После начала работы доступно ${pluralWeeks(
        observed.length
      )} с достаточным количеством оценок. Для вывода о результате нужно не менее ${pluralWeeks(
        config.sustainedWeeksForOutcome
      )} подряд, включая последнюю завершённую неделю.`,
      caveat: REVIEW_CAVEAT,
      dueAt, readyForReview, dataThrough,
    };
  }

  const classChange = classSeries
    ? getClassChange(classSeries, startWeek, latest.weekStart)
    : 0;
  const changeSinceDrop = round(latest.average - intervention.dropLevel);
  const changeVsBaseline = round(latest.average - intervention.baseline);
  const adjustedChange = round(changeSinceDrop - classChange);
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
    classChangeSamePeriod: round(classChange),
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
    caveat: REVIEW_CAVEAT,
    dueAt, readyForReview, dataThrough,
  };
}

function decideOutcome(args: {
  changeVsBaseline: number;
  changeSinceDrop: number;
  sustainedWeeks: number;
  config: AnalysisConfig;
}): InterventionOutcome {
  const { changeVsBaseline, changeSinceDrop, sustainedWeeks, config } = args;

  if (changeSinceDrop <= -config.minAbsoluteDrop) return "worsened";

  const reachedBaseline = changeVsBaseline >= -config.recoveryTolerance;
  const heldLongEnough = sustainedWeeks >= config.sustainedWeeksForOutcome;
  if (reachedBaseline && heldLongEnough && changeSinceDrop > 0) {
    return "recovered";
  }

  if (changeSinceDrop >= config.minAbsoluteDrop) return "partial";
  return "no_change";
}

function follows(earlier: WeeklyPoint, later: WeeklyPoint, config: AnalysisConfig): boolean {
  return config.observationMaxAgeWeeks > 0 || areAdjacentSchoolWeeks(earlier.weekStart, later.weekStart, config.vacations);
}

function countSustained(points: WeeklyPoint[], level: number, config: AnalysisConfig): number {
  let count = 0;
  for (let i = points.length - 1; i >= 0; i--) {
    if (points[i].average < level) break;
    if (i < points.length - 1 && !follows(points[i], points[i + 1], config)) break;
    count++;
  }
  return count;
}

function getClassChange(
  classSeries: ClassSubjectSeries,
  fromWeek: string,
  toWeek: string
): number {
  const from =
    pointAt(classSeries.points, fromWeek) ??
    classSeries.points.find((point) => point.weekStart >= fromWeek);
  const to = pointAt(classSeries.points, toWeek);
  if (!from || !to) return 0;
  return to.average - from.average;
}

function buildReviewMessage(args: {
  outcome: InterventionOutcome;
  intervention: Intervention;
  levelNow: number;
  sustainedWeeks: number;
  classChange: number;
  config: AnalysisConfig;
}): string {
  const { outcome, intervention, levelNow, sustainedWeeks, classChange } = args;
  const from = formatScore(intervention.dropLevel);
  const to = formatScore(levelNow);
  const baseline = formatScore(intervention.baseline);

  const classNote =
    Math.abs(classChange) >= args.config.classWideDropThreshold
      ? ` За тот же период средний балл класса изменился на ${formatScore(
          classChange
        )}. Это контекст для интерпретации динамики, а не доказательство причины изменения.`
      : "";

  switch (outcome) {
    case "recovered":
      return `После дополнительной работы наблюдается положительная динамика: средний результат повысился с ${from} до ${to} и держится ${args.config.observationMaxAgeWeeks ? `работ подряд: ${sustainedWeeks},` : pluralWeeks(
        sustainedWeeks
      )} на уровне до снижения (${baseline}).${classNote}`;
    case "partial":
      return `Наблюдается положительная динамика: средний результат повысился с ${from} до ${to}, но пока не закрепился на уровне до снижения (${baseline}). Рекомендуется продолжить работу.${classNote}`;
    case "worsened":
      return `После начала дополнительной работы результат продолжил снижаться: ${from} → ${to}. Рекомендуется пересмотреть принятое решение и провести повторную диагностику.${classNote}`;
    default:
      return `Значимого изменения результата не зафиксировано: ${from} → ${to}. Рекомендуется пересмотреть характер дополнительной работы.${classNote}`;
  }
}
