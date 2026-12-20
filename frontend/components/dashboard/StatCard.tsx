import { ProgressBar } from "@/components/ui/ProgressBar";
import { ScoreRing } from "@/components/ui/ScoreRing";
import type { ReactNode } from "react";

/** Key figures of the class in one ruled strip. */
export function StatStrip({ items }: { items: { label: string; value: string | number; ring?: number; detail?: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[1.35fr_1fr_1fr] divide-x divide-slate-100 rounded-3xl bg-white shadow-soft sm:grid-cols-[1.6fr_1fr_1fr]">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 items-center gap-5 px-4 py-4 sm:px-6 sm:py-5">
          {item.ring !== undefined && <ScoreRing value={item.ring} className="max-sm:hidden" />}
          <div className="min-w-0">
            <dt className="text-sm text-slate-500">{item.label}</dt>
            <dd className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-1.5">
              <span className={`font-display text-[24px] font-semibold leading-none tabular-nums text-slate-900 sm:text-[32px] ${item.ring !== undefined ? "sm:hidden" : ""}`}>{item.value}</span>
              {item.detail}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

interface StageStatProps {
  title: string;
  percentage: number;
  plusCount: number;
  total: number;
}

export function StageStat({ title, percentage, plusCount, total }: StageStatProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_2.75rem] items-baseline gap-x-2 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-rows-[1fr_auto_auto]">
      <p className="text-[15px] leading-snug text-slate-700 sm:col-span-2 sm:self-start sm:text-sm">{title}</p>
      <span className="order-2 text-right text-[15px] font-semibold tabular-nums text-slate-900 sm:order-1 sm:text-left sm:text-xl">{total > 0 ? `${percentage}%` : "—"}</span>
      <span className="order-1 text-[13px] tabular-nums text-slate-500 sm:order-2">{plusCount} из {total}</span>
      <ProgressBar value={percentage} size="sm" className="order-3 col-span-3 sm:col-span-2" />
    </div>
  );
}
