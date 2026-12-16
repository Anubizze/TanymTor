import { Router } from "express";
import { configForType, createIntervention, reviewIntervention, seriesKey } from "@tanymtor/shared";
import type { Intervention, InterventionReview } from "@tanymtor/shared";
import {
  evaluateSnapshot,
  findSeries,
  isSignal,
  loadAnalysis,
  parseAssessmentType,
  type AnalysisSnapshot,
} from "../services/analysis";
import { interventionStore } from "../store/interventions";
import type { AuthedRequest } from "../middleware/auth";

export const interventionsRouter = Router();

interventionsRouter.get("/", async (req: AuthedRequest, res, next) => {
  try {
    const assessmentType = parseAssessmentType(req.query.assessmentType);
    const snapshot = await loadAnalysis(req.teacher?.id, assessmentType);
    const nameById = new Map(
      snapshot.students.map((student) => [student.id, student.name])
    );

    const items = (await interventionStore.list()).filter(
      (item) => item.teacherId === req.teacher?.id && (item.assessmentType ?? "FO") === assessmentType
    );

    res.json({
      interventions: items.map((intervention) => ({
        intervention,
        studentName:
          nameById.get(intervention.studentId) ?? intervention.studentId,
        review: buildReview(intervention, snapshot),
      })),
    });
  } catch (error) {
    next(error);
  }
});

interventionsRouter.post("/", async (req: AuthedRequest, res, next) => {
  try {
    const assessmentType = parseAssessmentType(req.body?.assessmentType);
    const { signalId, presumedCause, action, reviewAfterWeeks = configForType(assessmentType).reviewAfterWeeks } = req.body ?? {};

    if (typeof signalId !== "string" || !signalId.trim() || typeof action !== "string" || !action.trim() || (presumedCause !== undefined && typeof presumedCause !== "string")) {
      res.status(400).json({
        error:
          "Укажите сигнал и действие учителя. Причину можно уточнить после диагностики.",
      });
      return;
    }
    if (!Number.isInteger(reviewAfterWeeks) || reviewAfterWeeks < 1 || reviewAfterWeeks > 12) {
      res.status(400).json({ error: "Срок проверки — целое число от 1 до 12 недель" });
      return;
    }

    const snapshot = await loadAnalysis(req.teacher?.id, assessmentType);
    const found = evaluateSnapshot(snapshot)
      .filter(isSignal)
      .find((evaluation) => evaluation.signal.id === signalId);

    if (!found) {
      res.status(404).json({ error: `Сигнал ${signalId} не найден` });
      return;
    }

    const existing = await interventionStore.findBySignal(signalId);
    if (existing) {
      res.status(409).json({
        error: "По этому сигналу уже зарегистрировано вмешательство",
        intervention: existing,
      });
      return;
    }
    const active = (await interventionStore.list()).find((item) => item.teacherId === req.teacher?.id && item.studentId === found.studentId && item.subjectId === found.subjectId && (item.assessmentType ?? "FO") === assessmentType && (item.status === "active" || item.status === "under_review"));
    if (active) {
      res.status(409).json({ error: "По ученику и предмету уже есть решение в работе" });
      return;
    }

    const intervention = await interventionStore.add(
      { ...createIntervention({
        id: await interventionStore.nextId(),
        signal: found.signal,
        teacherId: req.teacher?.id ?? "unknown",
        presumedCause: presumedCause?.trim() || "Нужна диагностика — причина пока неясна",
        action: action.trim(),
        reviewAfterWeeks,
      }), assessmentType }
    );

    res.status(201).json({ intervention });
  } catch (error) {
    next(error);
  }
});

interventionsRouter.get("/:id/review", async (req: AuthedRequest, res, next) => {
  try {
    const intervention = await interventionStore.get(req.params.id);
    if (!intervention || intervention.teacherId !== req.teacher?.id) {
      res.status(404).json({ error: `Вмешательство ${req.params.id} не найдено` });
      return;
    }

    const snapshot = await loadAnalysis(req.teacher?.id, intervention.assessmentType);
    const review = buildReview(intervention, snapshot);

    if (!review) {
      res.status(404).json({ error: "Нет данных по ученику для проверки результата" });
      return;
    }

    res.json({ intervention, review });
  } catch (error) {
    next(error);
  }
});

interventionsRouter.patch("/:id", async (req: AuthedRequest, res, next) => {
  try {
    const intervention = await interventionStore.get(req.params.id);
    if (!intervention || intervention.teacherId !== req.teacher?.id) {
      res.status(404).json({ error: "Решение не найдено" });
      return;
    }
    if (intervention.status === "completed" || intervention.status === "cancelled") {
      res.status(409).json({ error: "Решение уже закрыто" });
      return;
    }
    const { status, completionNote } = req.body ?? {};
    if ((status !== "completed" && status !== "cancelled") || typeof completionNote !== "string" || !completionNote.trim()) {
      res.status(400).json({ error: "Укажите итог учителя и статус completed или cancelled" });
      return;
    }
    const snapshot = await loadAnalysis(req.teacher?.id, intervention.assessmentType);
    const review = buildReview(intervention, snapshot);
    if (status === "completed" && (!review?.readyForReview || review.outcome === "inconclusive")) {
      res.status(409).json({ error: "Для завершения дождитесь срока проверки и достаточных новых данных" });
      return;
    }
    const saved = await interventionStore.close(intervention.id, {
      status, completionNote: completionNote.trim(), closedAt: new Date().toISOString(), finalReview: review ?? undefined,
    });
    if (!saved) {
      res.status(409).json({ error: "Решение уже закрыто" });
      return;
    }
    res.json({ intervention: saved });
  } catch (error) { next(error); }
});

function buildReview(
  intervention: Intervention,
  snapshot: AnalysisSnapshot
): InterventionReview | null {
  if (intervention.finalReview) return intervention.finalReview;
  const series = findSeries(
    snapshot.series,
    intervention.studentId,
    intervention.subjectId
  );
  if (!series) return null;

  return reviewIntervention(
    intervention,
    series,
    snapshot.classSeriesByPair.get(seriesKey(intervention.studentId, intervention.subjectId)),
    snapshot.weekly.criteria
  );
}
