"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface MarkButtonProps {
  mark: "+" | "-";
  active: boolean;
  large?: boolean;
  onClick: () => void;
}

export function MarkButton({ mark, active, large = false, onClick }: MarkButtonProps) {
  const isPlus = mark === "+";
  const Icon = isPlus ? Plus : Minus;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={isPlus ? "Справился" : "Не справился"}
      title={isPlus ? "Справился" : "Не справился"}
      className={cn(
        "ring-focus flex touch-manipulation items-center justify-center border transition-all duration-150 active:scale-90",
        large ? "h-12 w-13 rounded-xl" : "h-10 w-10 rounded-[10px]",
        active
          ? isPlus
            ? "animate-pop border-emerald-500 bg-emerald-500 text-white"
            : "animate-pop border-rose-500 bg-rose-500 text-white"
          : isPlus
            ? "border-slate-200 bg-white text-slate-500 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
            : "border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
      )}
    >
      <Icon size={large ? 22 : 17} strokeWidth={2.4} />
    </button>
  );
}
