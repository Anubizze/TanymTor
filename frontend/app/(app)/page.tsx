"use client";

import Link from "next/link";
import { ContextSwitcher } from "@/components/layout/ContextSwitcher";
import { HomeHero } from "@/components/dashboard/HomeHero";
import { StageStat, StatStrip } from "@/components/dashboard/StatCard";
import { ClassTrendChart } from "@/components/dashboard/TrendChart";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressBar, TrendIndicator } from "@/components/ui/ProgressBar";
import { useAppStore, useContextLessons } from "@/store/useAppStore";
import { formatDate, getTrend } from "@/lib/calculations";
import { SignalPulse } from "@/components/signals/SignalPulse";
import { EmptyRoster } from "@/components/roster/EmptyRoster";
import { useAuthStore } from "@/store/useAuthStore";

export default function DashboardPage() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const subject = useAppStore((s) => s.getSubject());
  const lessons = useContextLessons();
  const activeLesson = useAppStore((s) => s.getActiveLesson());
  const currentUser = useAuthStore((s) => s.currentUser);
  const completedLessons = lessons.filter((lesson) => !lesson.isActive).sort((a, b) => b.date.localeCompare(a.date));
  const total = classGroup.students.length;
  const markedCount = activeLesson?.studentResults.filter((result) => result.plusCount + result.minusCount > 0).length ?? 0;
  // The lesson in progress counts only after it is completed; lessons without marks have no result.
  const scored = completedLessons.filter((lesson) => lesson.studentResults.some((result) => result.plusCount + result.minusCount > 0));
  const current = scored[0]?.classPercentage;
  const previous = scored[1]?.classPercentage;
  const firstName = currentUser?.name.split(" ")[0];

  return (
    <div className="space-y-5">
      <ContextSwitcher />

      {!classGroup.id || total === 0 ? <EmptyRoster /> : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
        <div className="min-w-0 space-y-5">
          <HomeHero
            name={firstName}
            active={Boolean(activeLesson)}
            title={activeLesson ? activeLesson.title : `${classGroup.name || "Класс"} · ${subject.name}`}
            marked={markedCount}
            total={total}
          />

          <StatStrip
            items={[
              { label: "Результат", value: current === undefined ? "—" : `${current}%`, ring: current, detail: current !== undefined && previous !== undefined && <TrendIndicator trend={getTrend(current, previous)} change={current - previous} size="sm" /> },
              { label: "Уроки", value: completedLessons.length },
              { label: "Ученики", value: total },
            ]}
          />
        </div>
        <SignalPulse />
      </div>

      {activeLesson && markedCount > 0 && (
        <Card>
          <CardHeader><CardTitle>Этапы текущего урока</CardTitle></CardHeader>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 sm:gap-y-5 xl:grid-cols-5">{activeLesson.stages.map((stage) => { const result = activeLesson.classStageResults.find((item) => item.stageId === stage.id); return <StageStat key={stage.id} title={stage.title} percentage={result?.percentage ?? 0} plusCount={result?.plusCount ?? 0} total={(result?.plusCount ?? 0) + (result?.minusCount ?? 0)} />; })}</div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ClassTrendChart lessons={lessons} />
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Последние уроки</CardTitle>
            <Link href="/history" className="text-[15px] font-medium text-brand-700 hover:underline">Вся история</Link>
          </CardHeader>
          {completedLessons.length === 0 ? <p className="py-10 text-center text-[15px] text-slate-500">Здесь появятся завершённые уроки</p> : (
            <ul className="divide-y divide-slate-100">
              {completedLessons.slice(0, 5).map((lesson) => (
                <li key={lesson.id} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0"><p className="truncate text-[15px] font-medium text-slate-800">{lesson.title}</p><p className="mt-0.5 text-sm text-slate-500">{formatDate(lesson.date)}</p></div>
                  <ProgressBar value={lesson.classPercentage} size="sm" showLabel className="w-28 shrink-0 sm:w-40" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
