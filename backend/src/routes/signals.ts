import { Router } from "express";
import { loadAnalysis, parseAssessmentType } from "../services/analysis";
import { seriesKey } from "@tanymtor/shared";
import type { AuthedRequest } from "../middleware/auth";

export const signalsRouter = Router();

signalsRouter.get("/", async (req: AuthedRequest, res, next) => {
  try {
    const assessmentType = parseAssessmentType(req.query.assessmentType);
    const snapshot = await loadAnalysis(req.teacher?.id, assessmentType);
    const results = snapshot.weekly.results;

    res.json({
      source: snapshot.source.name,
      assessmentType,
      generatedAt: new Date().toISOString(),
      weekStart: snapshot.weekly.weekStart,
      periodEnd: snapshot.weekly.periodEnd,
      latestGradeDate: snapshot.weekly.latestGradeDate,
      criteria: snapshot.weekly.criteria,
      counts: {
        signals: results.filter((r) => r.status === "signal").length,
        stable: results.filter((r) => r.status === "stable").length,
        insufficientData: results.filter(
          (r) => r.status === "insufficient_data"
        ).length,
      },
      results,
    });
  } catch (error) {
    next(error);
  }
});

signalsRouter.get("/series/:studentId/:subjectId", async (req: AuthedRequest, res, next) => {
  try {
    const snapshot = await loadAnalysis(req.teacher?.id, parseAssessmentType(req.query.assessmentType));
    const series = snapshot.series.find(
      (item) =>
        item.studentId === req.params.studentId &&
        item.subjectId === req.params.subjectId
    );

    if (!series) {
      res.status(404).json({ error: "Данные по ученику и предмету не найдены" });
      return;
    }

    res.json({
      series,
      classSeries: snapshot.classSeriesByPair.get(seriesKey(req.params.studentId, req.params.subjectId)),
    });
  } catch (error) {
    next(error);
  }
});
