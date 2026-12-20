import { cn } from "@/lib/utils";

const R = 42;
const LENGTH = 2 * Math.PI * R;

function tone(value: number) {
  if (value >= 80) return "text-brand-500";
  return value >= 60 ? "text-amber-400" : "text-rose-500";
}

/** Percentage as a ring. Thresholds match ProgressBar. */
export function ScoreRing({ value, className, light = false }: { value: number | undefined; className?: string; light?: boolean }) {
  const clamped = Math.min(100, Math.max(0, value ?? 0));
  return (
    <span className={cn("relative inline-flex h-20 w-20 shrink-0 items-center justify-center", className)}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="9" className={light ? "stroke-white/20" : "stroke-slate-100"} />
        {value !== undefined && clamped > 0 && <circle cx="50" cy="50" r={R} fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(clamped / 100) * LENGTH} ${LENGTH}`} className={cn("ring-draw", light ? "text-accent-300" : tone(clamped))} style={{ "--ring": LENGTH } as React.CSSProperties} />}
      </svg>
      <span className={cn("font-display text-[17px] font-semibold tabular-nums", light ? "text-white" : "text-slate-900")}>{value === undefined ? "—" : `${value}%`}</span>
    </span>
  );
}
