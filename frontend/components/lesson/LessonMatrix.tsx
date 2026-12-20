"use client";

import { useAppStore, useContextLessons } from "@/store/useAppStore";
import { MarkButton } from "./MarkButton";
import { StageMarking } from "./StageMarking";
import { ProgressBar, TrendIndicator } from "@/components/ui/ProgressBar";
import { getStudentPreviousPercentage, getTrend } from "@/lib/calculations";
import type { Student } from "@/lib/types";

interface LessonMatrixProps {
  students: Student[];
  onComplete: () => void;
}

export function LessonMatrix({ students, onComplete }: LessonMatrixProps) {
  const activeLesson = useAppStore((s) => s.getActiveLesson());
  const lessons = useContextLessons();
  const toggleMark = useAppStore((s) => s.toggleMark);

  if (!activeLesson) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-16 text-center">
        <p className="text-lg font-semibold text-slate-800">Урок ещё не начат</p>
        <p className="mt-1.5 text-[15px] text-slate-500">Нажмите «Новый урок» и введите тему.</p>
      </div>
    );
  }

  return (
    <>
    <div className="md:hidden">
      <StageMarking key={activeLesson.id} lesson={activeLesson} students={students} onToggle={toggleMark} onComplete={onComplete} />
    </div>
    <div className="hidden overflow-hidden rounded-3xl border border-white shadow-soft bg-white md:block">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 border-b border-slate-200 bg-slate-50 px-4 py-3.5 text-left text-sm font-medium text-slate-500">
                Ученик
              </th>
              {activeLesson.stages.map((stage) => (
                <th
                  key={stage.id}
                  className="border-b border-slate-200 bg-slate-50 px-2 py-3.5 text-center text-[13px] font-semibold text-slate-600"
                >
                  <span className="mx-auto block max-w-[124px] text-sm font-medium leading-snug text-slate-700">{stage.title}</span>
                </th>
              ))}
              <th className="border-b border-slate-200 bg-slate-50 px-4 py-3.5 text-center text-sm font-medium text-slate-500">
                Результат
              </th>
              <th className="border-b border-slate-200 bg-slate-50 px-4 py-3.5 text-center text-sm font-medium text-slate-500">
                Динамика
              </th>
            </tr>
          </thead>

          <tbody>
            {students.map((student, rowIndex) => {
              const result = activeLesson.studentResults.find(
                (r) => r.studentId === student.id
              );
              const prevPct = getStudentPreviousPercentage(
                student.id,
                lessons.filter((l) => l.id !== activeLesson.id)
              );
              const marked = Boolean(result && result.plusCount + result.minusCount > 0);
              const trend =
                prevPct !== null && result
                  ? getTrend(result.percentage, prevPct)
                  : "stable";

              return (
                <tr key={student.id} className="group bg-white transition-colors hover:bg-slate-50">
                  <td className="sticky left-0 z-10 border-b border-slate-100 bg-white min-w-56 px-4 py-2.5 text-[15px] font-medium leading-snug text-slate-800 group-hover:bg-slate-50">
                    <span className="mr-3 inline-block w-5 text-right text-[13px] tabular-nums text-slate-500">{rowIndex + 1}</span>
                    {student.name}
                  </td>

                  {activeLesson.stages.map((stage) => {
                    const stageResult = result?.stages.find(
                      (s) => s.stageId === stage.id
                    );
                    const currentMark = stageResult?.mark ?? null;

                    return (
                      <td key={stage.id} className="border-b border-slate-100 px-2 py-2">
                        <div className="flex items-center justify-center gap-1.5">
                          <MarkButton
                            mark="+"
                            active={currentMark === "+"}
                            onClick={() => toggleMark(student.id, stage.id, "+")}
                          />
                          <MarkButton
                            mark="-"
                            active={currentMark === "-"}
                            onClick={() => toggleMark(student.id, stage.id, "-")}
                          />
                        </div>
                      </td>
                    );
                  })}

                  <td className="border-b border-slate-100 px-4 py-2">
                    {marked ? <ProgressBar value={result?.percentage ?? 0} size="sm" showLabel className="w-28" /> : <span className="block w-28 text-center text-slate-400">—</span>}
                  </td>

                  <td className="border-b border-slate-100 px-4 py-2 text-center">
                    {marked && prevPct !== null ? (
                      <TrendIndicator
                        trend={trend}
                        change={result ? result.percentage - prevPct : undefined}
                        size="sm"
                      />
                    ) : (
                      <span className="text-[13px] text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr>
              <td className="sticky left-0 z-10 bg-brand-50 px-3 py-3.5 text-[15px] font-semibold sm:px-4 text-brand-900">
                Класс
              </td>
              {activeLesson.classStageResults.map((stageResult) => (
                <td
                  key={stageResult.stageId}
                  className="bg-brand-50 px-2 py-3.5 text-center"
                >
                  <div className="text-[15px] font-semibold tabular-nums text-brand-800">
                    {stageResult.plusCount + stageResult.minusCount > 0 ? `${stageResult.percentage}%` : "—"}
                  </div>
                  <div className="text-[13px] tabular-nums text-brand-700">
                    {stageResult.plusCount}/
                    {stageResult.plusCount + stageResult.minusCount}
                  </div>
                </td>
              ))}
              <td className="bg-brand-50 px-4 py-3.5">
                {activeLesson.studentResults.some((r) => r.plusCount + r.minusCount > 0) ? <ProgressBar value={activeLesson.classPercentage} size="sm" showLabel className="w-28" /> : <span className="block w-28 text-center text-brand-700">—</span>}
              </td>
              <td className="bg-brand-50" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
    </>
  );
}
