"use client";

import { useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { MarkButton } from "./MarkButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { Lesson, Student } from "@/lib/types";

interface StageMarkingProps {
  lesson: Lesson;
  students: Student[];
  onToggle: (studentId: string, stageId: string, mark: "+" | "-") => void;
  onComplete: () => void;
}

/** Phone view of the lesson: one stage at a time, so nothing scrolls sideways. */
export function StageMarking({ lesson, students, onToggle, onComplete }: StageMarkingProps) {
  const topRef = useRef<HTMLDivElement>(null);
  const total = students.length;
  const progress = lesson.stages.map((stage) => {
    const result = lesson.classStageResults.find((item) => item.stageId === stage.id);
    const plus = result?.plusCount ?? 0;
    return { ...stage, plus, marked: plus + (result?.minusCount ?? 0), percentage: result?.percentage ?? 0 };
  });

  // Coming back mid-lesson opens the stage that is still being marked.
  const [stageId, setStageId] = useState(() => (progress.find((stage) => stage.marked < total) ?? progress[0])?.id);
  const index = Math.max(0, progress.findIndex((stage) => stage.id === stageId));
  const stage = progress[index];
  const next = progress[index + 1];
  if (!stage || total === 0) return null;

  const openStage = (id: string) => {
    setStageId(id);
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
  };

  const mark = (studentId: string, value: "+" | "-") => {
    navigator.vibrate?.(10);
    onToggle(studentId, stage.id, value);
  };

  return (
    <div ref={topRef}>
      <div className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-slate-50 px-4 pb-3 pt-2 sm:-mx-7 sm:px-7">
        <div className="flex gap-1.5" role="group" aria-label="Этапы урока">
          {progress.map((item, i) => {
            const active = item.id === stage.id;
            const done = item.marked >= total;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                aria-label={`Этап ${i + 1}: ${item.title}, отмечено ${item.marked} из ${total}`}
                onClick={() => openStage(item.id)}
                className={cn(
                  "relative flex h-11 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-xl text-base font-semibold tabular-nums transition-colors",
                  active ? "bg-brand-700 text-white" : done ? "bg-brand-100 text-brand-800" : "border border-slate-200 bg-white text-slate-600"
                )}
              >
                {done ? <Check size={18} strokeWidth={2.6} /> : i + 1}
                {!done && item.marked > 0 && (
                  <span
                    className={cn("absolute bottom-0 left-0 h-1 transition-[width] duration-300", active ? "bg-brand-300" : "bg-brand-500")}
                    style={{ width: `${(item.marked / total) * 100}%` }}
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 text-lg font-semibold leading-snug text-slate-900">{stage.title}</h2>
          <p className="shrink-0 text-sm tabular-nums text-slate-500">{stage.marked} из {total}</p>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {students.map((student) => {
          const result = lesson.studentResults.find((item) => item.studentId === student.id);
          const markOf = (id: string) => result?.stages.find((item) => item.stageId === id)?.mark ?? null;
          const current = markOf(stage.id);
          const marked = Boolean(result && result.plusCount + result.minusCount > 0);
          return (
            <li key={student.id} className="flex items-center gap-3 py-2.5 pl-4 pr-3">
              <div className="min-w-0 flex-1">
                <p className="text-base font-medium leading-snug text-slate-900">{student.name}</p>
                <div className="mt-1.5 flex h-3.5 items-center gap-1">
                  {lesson.stages.map((item) => {
                    const value = markOf(item.id);
                    return <span key={item.id} aria-hidden="true" className={cn("h-1.5 w-3.5 rounded-full", value === "+" ? "bg-emerald-500" : value === "-" ? "bg-rose-400" : "bg-slate-200")} />;
                  })}
                  {marked && <span className="ml-1.5 text-[13px] leading-none tabular-nums text-slate-500">{result?.percentage}%</span>}
                </div>
              </div>
              <div role="group" aria-label={student.name} className="flex shrink-0 gap-2">
                <MarkButton mark="+" large active={current === "+"} onClick={() => mark(student.id, "+")} />
                <MarkButton mark="-" large active={current === "-"} onClick={() => mark(student.id, "-")} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4">
        {stage.marked > 0 && <p className="mb-3 text-center text-[15px] tabular-nums text-slate-600">Справились {stage.plus} из {stage.marked} · {stage.percentage}%</p>}
        {next ? (
          <Button size="lg" className="w-full" onClick={() => openStage(next.id)}>
            <span className="min-w-0 truncate">Дальше: {next.title}</span>
            <ArrowRight size={18} className="shrink-0" />
          </Button>
        ) : (
          <Button size="lg" className="w-full" onClick={onComplete}><Check size={18} />Завершить урок</Button>
        )}
      </div>
    </div>
  );
}
