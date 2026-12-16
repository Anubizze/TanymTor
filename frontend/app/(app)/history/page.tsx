"use client";

import { Header } from "@/components/layout/Header";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StageStat } from "@/components/dashboard/StatCard";
import type { StudentLessonResult } from "@/lib/types";
import { useAppStore, useContextLessons } from "@/store/useAppStore";
import { formatDate } from "@/lib/calculations";
import { shortName } from "@/lib/seating";

export default function HistoryPage() {
  const lessons = useContextLessons();
  const classGroup = useAppStore((s) => s.getClassGroup());
  const nameOf = (id: string) => {
    const student = classGroup.students.find((s) => s.id === id);
    return student ? shortName(student.name) : "Ученик удалён";
  };

  const allLessons = lessons
    .filter((l) => !l.isActive || l.classPercentage > 0)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div>
      <Header title="История уроков" />

      <div className="space-y-4">
        {allLessons.length === 0 ? (
          <Card><p className="text-[15px] text-slate-600">Здесь появятся завершённые уроки.</p></Card>
        ) : (
          allLessons.map((lesson) => {
            const ranked = lesson.studentResults
              .filter((r) => r.plusCount + r.minusCount > 0)
              .sort((a, b) => b.percentage - a.percentage);
            const best = ranked.filter((r) => r.percentage >= 80).slice(0, 3);
            const weak = ranked.filter((r) => r.percentage < 60).reverse().slice(0, 3);
            return (
              <Card key={lesson.id}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-semibold text-slate-900">{lesson.title}</h2>
                      {lesson.isActive && <Badge variant="success">Идёт сейчас</Badge>}
                    </div>
                    <p className="mt-1 text-[15px] text-slate-500">{formatDate(lesson.date)}</p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="block text-[32px] font-semibold leading-none tabular-nums text-slate-900">{lesson.classPercentage}%</span>
                    <span className="mt-1 block text-sm text-slate-500">по классу</span>
                  </p>
                </div>

                <div className="mt-5 grid gap-x-6 gap-y-4 sm:mt-6 sm:grid-cols-2 sm:gap-y-5 lg:grid-cols-5">
                  {lesson.stages.map((stage) => {
                    const result = lesson.classStageResults.find((r) => r.stageId === stage.id);
                    const plus = result?.plusCount ?? 0;
                    return <StageStat key={stage.id} title={stage.title} percentage={result?.percentage ?? 0} plusCount={plus} total={plus + (result?.minusCount ?? 0)} />;
                  })}
                </div>

                {(best.length > 0 || weak.length > 0) && (
                  <dl className="mt-5 grid gap-x-8 gap-y-3 border-t border-slate-100 pt-4 text-[15px] lg:grid-cols-2">
                    <StudentLine label="Лучшие результаты" results={best} nameOf={nameOf} />
                    <StudentLine label="Нужна помощь" results={weak} nameOf={nameOf} />
                  </dl>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

function StudentLine({ label, results, nameOf }: { label: string; results: StudentLessonResult[]; nameOf: (id: string) => string }) {
  if (results.length === 0) return null;
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-slate-800">
        {results.map((r) => (
          <span key={r.studentId} className="whitespace-nowrap">{nameOf(r.studentId)} <span className="tabular-nums text-slate-500">{r.percentage}%</span></span>
        ))}
      </dd>
    </div>
  );
}
