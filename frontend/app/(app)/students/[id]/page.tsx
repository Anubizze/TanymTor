"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StudentTrendChart } from "@/components/dashboard/TrendChart";
import { useAppStore, useContextLessons } from "@/store/useAppStore";
import { formatDate, formatShortDate } from "@/lib/calculations";
import { plural } from "@/lib/utils";
import { ArrowLeft, Trash2 } from "lucide-react";

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const classGroup = useAppStore((s) => s.getClassGroup());
  const subject = useAppStore((s) => s.getSubject());
  const lessons = useContextLessons();
  const removeStudent = useAppStore((s) => s.removeStudent);
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");

  const student = classGroup.students.find((s) => s.id === id);

  const handleRemove = async () => {
    if (!student || !confirm(`Удалить ${student.name} из класса?`)) return;
    setRemoving(true);
    setRemoveError("");
    try {
      await removeStudent(student.id);
      router.replace("/students");
    } catch (error) {
      setRemoving(false);
      setRemoveError(error instanceof Error ? error.message : "Не удалось удалить ученика");
    }
  };

  // Already deleted, the list is opening.
  if (!student && removing) return null;

  if (!student) {
    return (
      <div className="text-center py-20">
        <p className="text-lg text-slate-600">Ученик не найден</p>
        <Link href="/students" className="mt-4 text-brand-600 hover:underline">
          Вернуться к списку
        </Link>
      </div>
    );
  }

  const lessonData = lessons
    .filter((l) => {
      const r = l.studentResults.find((sr) => sr.studentId === id);
      return r && r.plusCount + r.minusCount > 0;
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const chartData = lessonData.map((lesson) => {
    const result = lesson.studentResults.find((r) => r.studentId === id)!;
    return {
      name: formatShortDate(lesson.date),
      result: result.percentage,
    };
  });

  const avgPercentage =
    lessonData.length > 0
      ? Math.round(
          lessonData.reduce((sum, lesson) => {
            const r = lesson.studentResults.find((sr) => sr.studentId === id)!;
            return sum + r.percentage;
          }, 0) / lessonData.length
        )
      : 0;

  const stageFails = new Map<string, number>();
  for (const lesson of lessonData) {
    const result = lesson.studentResults.find((r) => r.studentId === id);
    if (!result) continue;
    for (const stage of result.stages) {
      if (stage.mark === "-") {
        const stageTitle =
          lesson.stages.find((s) => s.id === stage.stageId)?.title ??
          stage.stageId;
        stageFails.set(stageTitle, (stageFails.get(stageTitle) ?? 0) + 1);
      }
    }
  }

  return (
    <div>
      <Link
        href="/students"
        className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft size={16} />
        Все ученики
      </Link>

      <Header
        title={student.name}
        subtitle={`${subject.name} · средний результат ${avgPercentage}% · ${lessonData.length} ${plural(lessonData.length, "урок", "урока", "уроков")}`}
        showContext={false}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Динамика по урокам</CardTitle>
          </CardHeader>
          <StudentTrendChart data={chartData} studentName={student.name} />
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Где не справляется</CardTitle>
          </CardHeader>
          {stageFails.size === 0 ? (
            <p className="text-sm text-slate-500">Затруднений не зафиксировано</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {Array.from(stageFails.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([stage, count]) => (
                  <div
                    key={stage}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="text-[15px] text-slate-800">{stage}</span>
                    <Badge variant={count >= 2 ? "danger" : "warning"}>
                      {count} {plural(count, "раз", "раза", "раз")}
                    </Badge>
                  </div>
                ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <CardHeader>
            <CardTitle>Уроки</CardTitle>
          </CardHeader>
          <div className="divide-y divide-slate-100">
            {lessonData
              .sort(
                (a, b) =>
                  new Date(b.date).getTime() - new Date(a.date).getTime()
              )
              .map((lesson) => {
                const result = lesson.studentResults.find(
                  (r) => r.studentId === id
                )!;
                return (
                  <div
                    key={lesson.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 first:pt-0 sm:gap-x-6 last:pb-0"
                  >
                    <div className="min-w-0 flex-1 basis-full sm:basis-52">
                      <p className="text-[15px] font-medium text-slate-900">{lesson.title}</p>
                      <p className="mt-0.5 text-sm text-slate-500">{formatDate(lesson.date)}</p>
                    </div>
                    <ul className="flex gap-1.5">
                      {result.stages.map((stage) => {
                        const title = lesson.stages.find((s) => s.id === stage.stageId)?.title;
                        const label = stage.mark === "+" ? "справился" : stage.mark === "-" ? "не справился" : "нет отметки";
                        return (
                          <li
                            key={stage.stageId}
                            title={`${title}: ${label}`}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg text-base font-semibold ${stage.mark === "+" ? "bg-brand-100 text-brand-800" : stage.mark === "-" ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-500"}`}
                          >
                            <span aria-hidden="true">{stage.mark === "-" ? "−" : (stage.mark ?? "·")}</span>
                            <span className="sr-only">{title}: {label}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <ProgressBar value={result.percentage} size="sm" showLabel className="min-w-20 flex-1 sm:w-32 sm:flex-none" />
                  </div>
                );
              })}
          </div>
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button variant="danger" className="max-sm:w-full" disabled={removing} onClick={() => void handleRemove()}><Trash2 size={17} />Удалить из класса</Button>
        {removeError && <p role="alert" className="text-[15px] text-rose-700">{removeError}</p>}
      </div>
    </div>
  );
}
