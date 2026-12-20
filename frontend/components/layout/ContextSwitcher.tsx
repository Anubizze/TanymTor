"use client";

import { BookOpen, ChevronDown, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import type { ReactNode } from "react";

interface PickerProps {
  label: string;
  value: string;
  icon: ReactNode;
  options: { id: string; name: string }[];
  onChange: (id: string) => void;
  className?: string;
}

function Picker({
  label,
  value,
  icon,
  options,
  onChange,
  className,
}: PickerProps) {
  return (
    <label
      className={cn(
        "group relative flex min-w-0 cursor-pointer items-center min-h-11 gap-2 rounded-xl border border-white bg-white shadow-soft py-2 pl-3 pr-9 transition-all hover:border-brand-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/10",
        className
      )}
    >
      <span className="shrink-0 text-slate-500 max-sm:hidden">{icon}</span>
      <span className="truncate text-[15px] font-medium text-slate-800">
        {options.find((option) => option.id === value)?.name ?? "—"}
      </span>

      <ChevronDown
        size={15}
        className="pointer-events-none absolute right-3 text-slate-500 transition-colors group-hover:text-brand-500"
      />

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className="absolute inset-0 w-full cursor-pointer opacity-0"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ContextSwitcher() {
  const classes = useAppStore((s) => s.classes);
  const subjects = useAppStore((s) => s.subjects);
  const activeClassId = useAppStore((s) => s.activeClassId);
  const activeSubjectId = useAppStore((s) => s.activeSubjectId);
  const setActiveClass = useAppStore((s) => s.setActiveClass);
  const setActiveSubject = useAppStore((s) => s.setActiveSubject);

  if (classes.length === 0) return null;

  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2.5 sm:flex sm:flex-wrap sm:items-center">
      <Picker
        label="Класс"
        value={activeClassId}
        icon={<Users size={17} />}
        options={classes}
        onChange={setActiveClass}
      />
      {subjects.length > 0 && (
        <Picker
          label="Предмет"
          value={activeSubjectId}
          icon={<BookOpen size={17} />}
          options={subjects}
          onChange={setActiveSubject}
        />
      )}
    </div>
  );
}
