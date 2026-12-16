"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Header } from "@/components/layout/Header";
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
  // The lesson in progress counts only once someone is marked; otherwise compare the last two lessons.
  const scored = activeLesson && markedCount > 0 ? [activeLesson, ...completedLessons] : completedLessons;
  const current = scored[0]?.classPercentage;
  const previous = scored[1]?.classPercentage;
  const firstName = currentUser?.name.split(" ")[0];

  return (
    <div className="space-y-5">
      <Header title={firstName ? `Здравствуйте, ${firstName}` : "Здравствуйте"} />

      {!classGroup.id || total === 0 ? <EmptyRoster /> : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
        <div className="min-w-0 space-y-5">
          <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 rounded-2xl bg-brand-700 p-5 text-white sm:p-7">
            <div className="min-w-0 flex-1 basis-72">
              <p className="text-[15px] text-brand-100">{activeLesson ? "Сейчас идёт урок" : "Урок не начат"}</p>
              <h2 className="mt-1.5 text-[22px] font-semibold leading-snug wrap-break-word sm:text-[26px]">{activeLesson ? activeLesson.title : `${classGroup.name || "Класс"} · ${subject.name}`}</h2>
              {activeLesson && (
                <div className="mt-5 max-w-sm">
                  <p className="mb-2 text-sm tabular-nums text-brand-100">Отмечено {markedCount} из {total}</p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${total ? (markedCount / total) * 100 : 0}%` }} /></div>
                </div>
              )}
            </div>
            <Link href="/lesson" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-white px-5 sm:min-h-11 sm:w-auto text-[15px] font-medium text-brand-800 transition-colors hover:bg-brand-50">
              {activeLesson ? "Открыть урок" : "Начать урок"}<ArrowRight size={17} />
            </Link>
          </section>

          <StatStrip
            items={[
              { label: "Результат", value: current === undefined ? "—" : `${current}%`, detail: current !== undefined && previous !== undefined && <TrendIndicator trend={getTrend(current, previous)} change={current - previous} size="sm" /> },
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
