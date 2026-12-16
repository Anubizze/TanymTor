"use client";

import { useState } from "react";
import { Header } from "@/components/layout/Header";
import { LessonMatrix } from "@/components/lesson/LessonMatrix";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { studentsInSeatOrder } from "@/lib/seating";
import { useAppStore, useSeating } from "@/store/useAppStore";
import { CheckCircle, Plus, RotateCcw } from "lucide-react";
import { EmptyRoster } from "@/components/roster/EmptyRoster";

export default function LessonPage() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const seating = useSeating();
  const activeLesson = useAppStore((s) => s.getActiveLesson());
  const completeLesson = useAppStore((s) => s.completeLesson);
  const startNewLesson = useAppStore((s) => s.startNewLesson);
  const resetData = useAppStore((s) => s.resetData);
  const notice = useAppStore((s) => s.notice);
  const setNotice = useAppStore((s) => s.setNotice);
  const [showNewLesson, setShowNewLesson] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const emptyClass = !classGroup.id || classGroup.students.length === 0;

  const handleComplete = () => {
    if (confirm("Завершить урок? Результаты уйдут в историю и в журнал оценок.")) {
      completeLesson();
    }
  };

  const handleStartNew = async () => {
    if (!newTitle.trim()) return;
    const error = await startNewLesson(newTitle.trim());
    if (!error) {
      setNewTitle("");
      setShowNewLesson(false);
    }
  };

  return (
    <div>
      <Header
        title={activeLesson ? activeLesson.title : "Текущий урок"}
        subtitle={
          activeLesson
            ? "Отметьте, кто справился. Повторное нажатие снимает отметку."
            : "Начните урок, чтобы отмечать результаты учеников."
        }
        actions={
          <div className="grid auto-cols-fr grid-flow-col gap-2.5 sm:flex sm:flex-wrap">
            {activeLesson && (
              <Button className="max-sm:px-2" onClick={handleComplete}>
                <CheckCircle size={16} />
                Завершить урок
              </Button>
            )}
            <Button
              className="max-sm:px-2"
              variant={activeLesson ? "secondary" : "primary"}
              onClick={() => setShowNewLesson(!showNewLesson)}
            >
              <Plus size={16} />
              Новый урок
            </Button>
            <Button variant="ghost" className="max-sm:hidden" onClick={resetData} title="Обновить данные" aria-label="Обновить данные">
              <RotateCcw size={16} />
            </Button>
          </div>
        }
      />

      {emptyClass && (
        <div className="mb-6">
          <EmptyRoster
            title="Некого отмечать"
            text="Добавьте в класс учеников, и здесь появится таблица для отметок."
          />
        </div>
      )}

      {notice && (
        <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {notice}
          <button
            type="button"
            className="ml-3 font-medium underline"
            onClick={() => setNotice(null)}
          >
            закрыть
          </button>
        </div>
      )}

      {showNewLesson && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 basis-60">
              <label htmlFor="lesson-title" className="mb-1.5 block text-sm font-medium text-slate-700">
                Название урока
              </label>
              <input
                id="lesson-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Например: Квадратные уравнения"
                className="w-full rounded-xl border border-slate-200 min-h-11 px-4 text-[15px] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                onKeyDown={(e) => e.key === "Enter" && void handleStartNew()}
              />
            </div>
            <Button className="max-sm:w-full" onClick={() => void handleStartNew()} disabled={!newTitle.trim()}>
              Начать
            </Button>
          </div>
        </Card>
      )}

      <LessonMatrix students={studentsInSeatOrder(classGroup.students, seating)} onComplete={handleComplete} />
    </div>
  );
}
