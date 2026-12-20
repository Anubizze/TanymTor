"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { TrendIndicator } from "@/components/ui/ProgressBar";
import { generateAIAnalysis } from "@/lib/ai-analysis";
import { plural } from "@/lib/utils";
import { useAppStore, useCompletedLessons } from "@/store/useAppStore";

const COLLAPSED_COUNT = 6;

export function AIAnalysisPanel() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const lessons = useCompletedLessons();
  const [expanded, setExpanded] = useState(false);

  const analysis = useMemo(
    () => generateAIAnalysis(classGroup, lessons),
    [classGroup, lessons]
  );
  const difficulties = analysis.studentDifficulties;
  const visible = expanded ? difficulties : difficulties.slice(0, COLLAPSED_COUNT);

  return (
    <section className="mt-9">
      <h2 className="mb-4 text-[22px] font-semibold text-slate-900">Разбор уроков по этапам</h2>

      <div className="space-y-5">
        <Card>
          <CardHeader className="!mb-3"><CardTitle>Что сделать</CardTitle></CardHeader>
          <ul className="max-w-4xl list-disc space-y-2.5 pl-5 text-[15px] leading-relaxed text-slate-700 marker:text-brand-500">
            {analysis.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}
          </ul>
        </Card>

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="!mb-2"><CardTitle>Сложные этапы</CardTitle></CardHeader>
            {analysis.commonDifficulties.length === 0 ? (
              <p className="text-[15px] text-slate-500">Общих проблемных этапов нет.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {analysis.commonDifficulties.map((stage) => (
                  <li key={stage.stageTitle} className="py-3.5 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-[15px] font-medium text-slate-800">{stage.stageTitle}</p>
                      <p className="shrink-0 text-[15px] tabular-nums text-slate-600"><span className="font-semibold text-slate-900">{stage.failRate}%</span> минусов</p>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${stage.failRate}%` }} /></div>
                    <details className="mt-2 text-sm text-slate-600">
                      <summary className="w-fit py-1 hover:text-slate-900">{stage.affectedStudents.length} {plural(stage.affectedStudents.length, "ученик", "ученика", "учеников")}</summary>
                      <p className="mt-1 leading-relaxed">{stage.affectedStudents.join(", ")}</p>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader className="!mb-2"><CardTitle>Кому трудно</CardTitle></CardHeader>
            {difficulties.length === 0 ? (
              <p className="text-[15px] text-slate-500">Повторяющихся затруднений нет.</p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {visible.map((student) => (
                    <li key={student.studentId} className="flex items-start justify-between gap-4 py-3.5 last:pb-0">
                      <div className="min-w-0">
                        <Link href={`/students/${student.studentId}`} className="text-[15px] font-medium text-slate-800 hover:text-brand-700">{student.studentName}</Link>
                        {student.recurringStages.length > 0 && (
                          <p className="mt-1 text-sm leading-relaxed text-slate-600">
                            {student.recurringStages.map((stage) => `${stage.stageTitle} (${stage.failCount})`).join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[15px] font-semibold tabular-nums text-slate-800">{student.currentPercentage}%</span>
                        <TrendIndicator trend={student.trend} size="sm" />
                      </div>
                    </li>
                  ))}
                </ul>
                {difficulties.length > COLLAPSED_COUNT && (
                  <button type="button" onClick={() => setExpanded(!expanded)} className="mt-3 min-h-11 text-[15px] font-medium text-brand-700 hover:underline">
                    {expanded ? "Свернуть" : `Показать всех (${difficulties.length})`}
                  </button>
                )}
                <p className="mt-2 text-[13px] text-slate-500">В скобках: сколько раз ученик не справился с этапом.</p>
              </>
            )}
          </Card>
        </div>

        <p className="max-w-3xl text-sm leading-relaxed text-slate-500">{analysis.disclaimer}</p>
      </div>
    </section>
  );
}
