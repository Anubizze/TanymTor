"use client";

import { useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ProgressBar, TrendIndicator } from "@/components/ui/ProgressBar";
import { ClassSetup } from "@/components/roster/ClassSetup";
import { useAppStore, useCompletedLessons } from "@/store/useAppStore";
import { getTrend } from "@/lib/calculations";
import { plural } from "@/lib/utils";
import { Plus, Trash2, X } from "lucide-react";

export default function StudentsPage() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const lessons = useCompletedLessons();
  const removeStudent = useAppStore((s) => s.removeStudent);

  const [setupOpen, setSetupOpen] = useState(false);
  const showSetup = setupOpen || !classGroup.id || classGroup.students.length === 0;

  const students = classGroup.students
    .map((student) => {
      // Newest first: the last result is compared with the one before it.
      const results = [...lessons]
        .sort((a, b) => b.date.localeCompare(a.date))
        .flatMap((lesson) => {
          const result = lesson.studentResults.find((item) => item.studentId === student.id);
          return result && result.plusCount + result.minusCount > 0 ? [result.percentage] : [];
        });
      return {
        ...student,
        current: results[0] as number | undefined,
        previous: results[1] as number | undefined,
        average: results.length ? Math.round(results.reduce((sum, value) => sum + value, 0) / results.length) : null,
        lessonsCount: results.length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  return (
    <div>
      <Header
        title="Ученики"
        subtitle={classGroup.id ? `${students.length} ${plural(students.length, "ученик", "ученика", "учеников")} в классе` : "Создайте класс и добавьте учеников"}
        actions={
          students.length > 0 && (
            <Button variant={setupOpen ? "secondary" : "primary"} aria-expanded={setupOpen} onClick={() => setSetupOpen(!setupOpen)}>
              {setupOpen ? <X size={17} /> : <Plus size={17} />}
              {setupOpen ? "Закрыть" : "Добавить или загрузить"}
            </Button>
          )
        }
      />

      {showSetup && <div className="mb-5"><ClassSetup /></div>}

      {students.length > 0 && (
        <Card padded={false} className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1fr)_100px_190px_100px_44px] gap-4 border-b border-slate-200 px-6 py-3 text-sm text-slate-500 md:grid">
            <span>Имя</span><span>Среднее</span><span>Последний урок</span><span>Изменение</span><span />
          </div>
          <ul className="divide-y divide-slate-100">
            {students.map((student) => (
              <li key={student.id} className="relative grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 active:bg-slate-50 transition-colors hover:bg-slate-50 md:grid-cols-[minmax(0,1fr)_100px_190px_100px_44px] md:gap-4 md:px-6 md:py-2.5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <Avatar name={student.name} />
                  <div className="min-w-0">
                  <Link href={`/students/${student.id}`} className="block truncate text-[15px] font-medium text-slate-900 after:absolute after:inset-0">{student.name}</Link>
                  <div className="mt-0.5 flex items-center gap-2 text-sm text-slate-500">
                    {student.lessonsCount ? `${student.lessonsCount} ${plural(student.lessonsCount, "урок", "урока", "уроков")}` : "Ещё нет отметок"}
                    {student.current !== undefined && student.previous !== undefined && <span className="md:hidden"><TrendIndicator trend={getTrend(student.current, student.previous)} change={student.current - student.previous} size="sm" /></span>}
                  </div>
                  </div>
                </div>
                <span className="hidden text-[15px] tabular-nums text-slate-700 md:block">{student.average === null ? "—" : `${student.average}%`}</span>
                {student.current === undefined ? <span className="text-slate-400">—</span> : <ProgressBar value={student.current} size="sm" showLabel className="w-24 md:w-44" />}
                <span className="hidden md:block">
                  {student.current !== undefined && student.previous !== undefined ? <TrendIndicator trend={getTrend(student.current, student.previous)} change={student.current - student.previous} size="sm" /> : <span className="text-slate-400">—</span>}
                </span>
                <button
                  type="button"
                  aria-label={`Удалить из класса: ${student.name}`}
                  title="Удалить из класса"
                  className="relative z-10 hidden h-11 w-11 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 md:flex"
                  onClick={() => {
                    if (confirm(`Удалить ${student.name} из класса?`)) void removeStudent(student.id);
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
