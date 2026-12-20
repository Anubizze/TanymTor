"use client";

import { useEffect, useMemo, useState } from "react";
import { Eraser, Minus, Plus, SlidersHorizontal, Wand2 } from "lucide-react";
import { EmptyRoster } from "@/components/roster/EmptyRoster";
import {
  SeatingMatrix,
  type SeatSelection,
  type SeatStudent,
} from "@/components/seating/SeatingChart";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/Button";
import { SEATS_PER_DESK, heatBand, shortName } from "@/lib/seating";
import { cn, plural } from "@/lib/utils";
import { useAppStore, useCompletedLessons, useSeating } from "@/store/useAppStore";

const MAX_ROWS = 8;
const MAX_COLUMNS = 5;

export default function SeatingPage() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const lessons = useCompletedLessons();
  const layout = useSeating();

  const assignSeat = useAppStore((s) => s.assignSeat);
  const swapSeats = useAppStore((s) => s.swapSeats);
  const setSeatingSize = useAppStore((s) => s.setSeatingSize);
  const autoFillSeating = useAppStore((s) => s.autoFillSeating);
  const clearSeating = useAppStore((s) => s.clearSeating);
  const activeLesson = useAppStore((s) => s.getActiveLesson());
  const toggleMark = useAppStore((s) => s.toggleMark);

  const [heatmap, setHeatmap] = useState(true);
  const [marking, setMarking] = useState(true);
  const [stageId, setStageId] = useState("");
  const [setupOpen, setSetupOpen] = useState(false);
  const [selection, setSelection] = useState<SeatSelection | null>(null);
  const [hoverSeat, setHoverSeat] = useState<string | null>(null);

  const students = useMemo<SeatStudent[]>(() => {
    return classGroup.students.map((student) => {
      const scores = lessons
        .map((lesson) =>
          lesson.studentResults.find((result) => result.studentId === student.id)
        )
        .filter((result) => result && result.plusCount + result.minusCount > 0)
        .map((result) => result!.percentage);

      return {
        id: student.id,
        name: student.name,
        percentage:
          scores.length > 0
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            : null,
      };
    });
  }, [classGroup, lessons]);

  const studentById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students]
  );

  const seatedIds = useMemo(
    () => new Set(Object.values(layout.assignments)),
    [layout]
  );

  const unseated = students
    .filter((student) => !seatedIds.has(student.id))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  const capacity = layout.rows * layout.columns * SEATS_PER_DESK;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setSelection(null);
  }, [classGroup.id]);

  useEffect(() => {
    if (!activeLesson) {
      setStageId("");
      return;
    }
    if (!activeLesson.stages.some((stage) => stage.id === stageId)) {
      setStageId(activeLesson.stages[0]?.id ?? "");
    }
  }, [activeLesson, stageId]);

  const placeAt = (seat: string, next: SeatSelection) => {
    if (next.fromSeat) {
      if (next.fromSeat !== seat) swapSeats(next.fromSeat, seat);
    } else {
      assignSeat(seat, next.studentId);
    }
    setSelection(null);
  };

  const handleSeatClick = (seat: string) => {
    const occupant = layout.assignments[seat];

    if (selection) {
      if (selection.fromSeat === seat) {
        setSelection(null);
        return;
      }
      placeAt(seat, selection);
      return;
    }

    if (occupant) {
      setSelection({ studentId: occupant, fromSeat: seat });
    }
  };

  const handleRosterClick = (studentId: string) => {
    if (selection?.studentId === studentId && !selection.fromSeat) {
      setSelection(null);
      return;
    }
    setSelection({ studentId });
  };

  const selectedStudent = selection
    ? studentById.get(selection.studentId)
    : undefined;

  // On phones the room settings stay folded so the plan itself is on screen.
  const setupClass = setupOpen || seatedIds.size === 0 ? "" : "max-sm:hidden";

  return (
    <div>
      <Header
        title="Рассадка"
        subtitle={`Рассажено ${seatedIds.size} из ${classGroup.students.length}. Чтобы пересадить ученика, нажмите на него, затем на новое место.`}
      />

      {(!classGroup.id || classGroup.students.length === 0) && (
        <div className="mb-4">
          <EmptyRoster
            title="Некого рассаживать"
            text="Добавьте в класс учеников, и здесь появится план кабинета."
          />
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-x-2.5 gap-y-3 rounded-2xl sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 border border-slate-200 bg-white px-4 py-3">
        <Stepper
          className={setupClass}
          label="Рядов"
          value={layout.rows}
          min={1}
          max={MAX_ROWS}
          onChange={(rows) => setSeatingSize(rows, layout.columns)}
        />
        <Stepper
          className={setupClass}
          label="Парт в ряду"
          value={layout.columns}
          min={1}
          max={MAX_COLUMNS}
          onChange={(columns) => setSeatingSize(layout.rows, columns)}
        />
        <span className="hidden text-[13px] text-slate-500 sm:inline">{capacity} {plural(capacity, "место", "места", "мест")}</span>

        <div className="col-span-2 grid grid-cols-2 gap-2.5 sm:ml-auto sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <button
            type="button"
            onClick={() => setHeatmap((value) => !value)}
            aria-pressed={heatmap}
            className={cn(
              !activeLesson && "max-sm:col-span-2",
              "ring-focus inline-flex items-center justify-center gap-1.5 min-h-11 rounded-[10px] border px-3 text-sm font-medium transition-colors sm:min-h-9",
              heatmap
                ? "border-brand-200 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            Результаты
          </button>
          {activeLesson && (
            <>
              <button
                type="button"
                onClick={() => setMarking((value) => !value)}
                aria-pressed={marking}
                className={cn(
                  "ring-focus inline-flex items-center justify-center gap-1.5 min-h-11 rounded-[10px] border px-3 text-sm font-medium transition-colors sm:min-h-9",
                  marking
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )}
              >
                Отмечать здесь
              </button>
              {marking && (
                <select
                  value={stageId}
                  onChange={(event) => setStageId(event.target.value)}
                  aria-label="Этап для отметок"
                  className="col-span-2 min-h-11 max-w-full rounded-[10px] sm:min-h-9 border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
                >
                  {activeLesson.stages.map((stage, index) => (
                    <option key={stage.id} value={stage.id}>
                      Этап {index + 1}: {stage.title}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
          <Button variant="secondary" size="sm" className={cn("max-sm:min-h-11", setupClass)} onClick={autoFillSeating}>
            <Wand2 size={15} />
            По алфавиту
          </Button>
          <Button
            variant="danger"
            size="sm"
            className={cn("max-sm:min-h-11", setupClass)}
            onClick={() => {
              clearSeating();
              setSelection(null);
            }}
            disabled={seatedIds.size === 0}
          >
            <Eraser size={15} />
            Очистить
          </Button>
          {seatedIds.size > 0 && (
            <button
              type="button"
              aria-expanded={setupOpen}
              onClick={() => setSetupOpen((value) => !value)}
              className="col-span-2 flex min-h-11 items-center justify-center gap-2 text-[15px] font-medium text-brand-700 sm:hidden"
            >
              <SlidersHorizontal size={16} />
              {setupOpen ? "Скрыть настройки" : "Настроить ряды и парты"}
            </button>
          )}
        </div>
      </div>

      {unseated.length > 0 && (
        <div className="mb-4 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <p className="text-xs font-semibold text-slate-500">
              Без места · нажмите ученика, затем ячейку
            </p>
            {capacity < classGroup.students.length && (
              <p className="text-[13px] text-amber-700">
                Мест меньше, чем учеников
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unseated.map((student) => {
              const active = selection?.studentId === student.id;
              const band = heatBand(student.percentage);

              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => handleRosterClick(student.id)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-1.5 text-sm sm:min-h-9 font-medium transition-all",
                    active
                      ? "border-brand-400 bg-brand-50 text-brand-800 ring-2 ring-brand-200"
                      : "border-slate-200 bg-white text-slate-700 hover:border-brand-300"
                  )}
                >
                  {shortName(student.name)}
                  {heatmap && (
                    <span
                      className={cn(
                        "text-xs font-semibold tabular-nums",
                        band === "high" && "text-emerald-600",
                        band === "mid" && "text-amber-600",
                        band === "low" && "text-rose-600",
                        band === "empty" && "text-slate-500"
                      )}
                    >
                      {student.percentage === null
                        ? "—"
                        : `${student.percentage}%`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selection && selectedStudent && (
        <div className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-2 text-sm text-brand-800 shadow-lift lg:sticky lg:inset-x-auto lg:bottom-auto lg:top-2 lg:mb-4">
          <span className="font-semibold">{selectedStudent.name}</span>
          <span className="text-brand-600">
            {selection.fromSeat
              ? "Нажмите новое место"
              : "Нажмите место, куда посадить"}
          </span>
          <span className="flex gap-5 sm:ml-auto">
            {selection.fromSeat && (
              <button
                type="button"
                onClick={() => {
                  if (selection.fromSeat) assignSeat(selection.fromSeat, null);
                  setSelection(null);
                }}
                className="min-h-11 font-medium text-rose-700 sm:min-h-8"
              >
                Убрать с места
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelection(null)}
              className="min-h-11 font-medium text-brand-700 hover:text-brand-900 sm:min-h-8"
            >
              Отмена
            </button>
          </span>
        </div>
      )}

      <SeatingMatrix
        layout={layout}
        studentById={studentById}
        heatmap={heatmap}
        selection={selection}
        hoverSeat={hoverSeat}
        onHoverSeat={setHoverSeat}
        onSeatClick={handleSeatClick}
        onClear={(seat) => {
          assignSeat(seat, null);
          if (selection?.fromSeat === seat) setSelection(null);
        }}
        marking={
          marking && activeLesson && stageId
            ? {
                getMark: (studentId) => {
                  const result = activeLesson.studentResults.find(
                    (item) => item.studentId === studentId
                  );
                  return result?.stages.find((stage) => stage.stageId === stageId)?.mark ?? null;
                },
                onToggle: (studentId, mark) => toggleMark(studentId, stageId, mark),
              }
            : null
        }
      />

      {heatmap && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-sm text-slate-500">
          <LegendDot className="bg-brand-300" label="80% и выше" />
          <LegendDot className="bg-amber-300" label="60–79%" />
          <LegendDot className="bg-rose-300" label="ниже 60%" />
          <LegendDot className="bg-slate-300" label="нет данных" />
        </div>
      )}
    </div>
  );
}

function Stepper({
  className,
  label,
  value,
  min,
  max,
  onChange,
}: {
  className?: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2.5", className)}>
      <span className="text-[13px] font-medium text-slate-600">{label}</span>
      <div className="flex items-center justify-between gap-1 rounded-xl border border-slate-200 bg-white p-1">
        <StepButton
          ariaLabel={`${label}: меньше`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <Minus size={14} />
        </StepButton>
        <span className="w-6 text-center text-sm font-semibold tabular-nums text-slate-800">
          {value}
        </span>
        <StepButton
          ariaLabel={`${label}: больше`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus size={14} />
        </StepButton>
      </div>
    </div>
  );
}

function StepButton({
  children,
  ariaLabel,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  ariaLabel: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className="ring-focus flex h-9 w-11 items-center justify-center rounded-lg sm:h-8 sm:w-8 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-2.5 w-2.5 rounded-full", className)} />
      {label}
    </span>
  );
}
