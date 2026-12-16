import { cn } from "@/lib/utils";
import type { Trend } from "@/lib/types";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

interface ProgressBarProps {
  value: number;
  className?: string;
  size?: "sm" | "md";
  showLabel?: boolean;
}

function fillFor(value: number) {
  if (value >= 80) return "bg-brand-500";
  if (value >= 60) return "bg-amber-400";
  return "bg-rose-400";
}

export function ProgressBar({
  value,
  className,
  size = "md",
  showLabel = false,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "relative flex-1 overflow-hidden rounded-full bg-slate-100",
          size === "sm" ? "h-1.5" : "h-2"
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            fillFor(clamped)
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="min-w-[4ch] text-right text-sm font-semibold tabular-nums text-slate-700">
          {value}%
        </span>
      )}
    </div>
  );
}

interface TrendIndicatorProps {
  trend: Trend;
  change?: number;
  size?: "sm" | "md";
}

export function TrendIndicator({
  trend,
  change,
  size = "md",
}: TrendIndicatorProps) {
  const iconSize = size === "sm" ? 13 : 15;
  const base =
    "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[13px] font-medium tabular-nums";

  if (trend === "up") {
    return (
      <span className={cn(base, "bg-emerald-50 text-emerald-700")}>
        <TrendingUp size={iconSize} />
        {change !== undefined && <span>+{change}%</span>}
      </span>
    );
  }

  if (trend === "down") {
    return (
      <span className={cn(base, "bg-rose-50 text-rose-700")}>
        <TrendingDown size={iconSize} />
        {change !== undefined && <span>−{Math.abs(change)}%</span>}
      </span>
    );
  }

  return (
    <span className={cn(base, "bg-slate-100 text-slate-500")}>
      <Minus size={iconSize} />
      {change !== undefined && <span>{change > 0 ? "+" : change < 0 ? "−" : ""}{Math.abs(change)}%</span>}
    </span>
  );
}
