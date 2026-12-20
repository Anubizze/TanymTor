"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import type { InterventionItem, SignalsPayload } from "@/lib/signal-types";
import { findOpenSignals } from "@/lib/open-signals";
import { LEVEL_LABEL } from "@/lib/signal-types";
import { Avatar } from "@/components/ui/Avatar";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatScore } from "@/lib/utils";
import { DropChart } from "./DropChart";
import { useAppStore } from "@/store/useAppStore";

export function SignalPulse() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const subject = useAppStore((s) => s.getSubject());
  const [payload, setPayload] = useState<SignalsPayload | null>(null);
  const [items, setItems] = useState<InterventionItem[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      api<SignalsPayload>("/api/signals"),
      api<{ interventions: InterventionItem[] }>("/api/interventions?assessmentType=FO"),
    ])
      .then(([data, decisions]) => {
        if (!cancelled) { setPayload(data); setItems(decisions.interventions); setError(false); }
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
    };
  }, [classGroup.id, subject.id]);

  const open = useMemo(() => {
    const ids = new Set(classGroup.students.map((student) => student.id));
    return findOpenSignals(payload?.results ?? [], items, ids, subject.id);
  }, [payload, items, classGroup, subject.id]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="!mb-3">
        <CardTitle>Требуют внимания</CardTitle>
        {open.length > 0 && <span className="flex h-9 min-w-9 items-center justify-center rounded-full bg-accent-300 px-2 font-display text-[15px] font-semibold tabular-nums text-[#5a1f06]">{open.length}</span>}
      </CardHeader>
      <div className="flex flex-1 flex-col">
        {!payload && !error && <div className="flex flex-1 items-center justify-center py-12"><Loader2 size={22} className="animate-spin text-brand-500" /></div>}
        {error && <p role="alert" className="py-8 text-[15px] leading-relaxed text-slate-600">Не удалось загрузить сигналы. Обновите страницу или попробуйте позже.</p>}
        {payload && open.length === 0 && <div className="flex flex-1 flex-col justify-center py-8"><p className="text-[15px] font-medium text-slate-800">Открытых сигналов нет</p><p className="mt-1 text-sm leading-relaxed text-slate-500">Хватает ли оценок для анализа, видно в недельной таблице.</p></div>}
        {open.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {open.slice(0, 4).map((item) => (
              <li key={item.signal.id}>
                <Link href={`/students/${item.studentId}`} className="group flex min-h-16 items-center justify-between gap-3 py-2.5">
                  <Avatar name={item.studentName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-slate-800 group-hover:text-brand-700">{item.studentName}</p>
                    <p className="mt-0.5 text-sm text-slate-500">{LEVEL_LABEL[item.signal.level]}</p>
                  </div>
                  <div className="shrink-0 text-right">
                  <DropChart signal={item.signal} className="ml-auto h-11 w-24" />
                  <p className="mt-1 text-[15px] tabular-nums text-slate-500" title="Личная норма → последняя неделя">
                    {formatScore(item.signal.baseline)} → <span className="font-semibold text-rose-700">{formatScore(item.signal.current)}</span>
                  </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Link href="/signals" className="mt-4 inline-flex items-center gap-2 text-[15px] font-medium text-brand-700 hover:underline">{open.length > 0 ? "Разобрать сигналы" : "Недельная таблица"}<ArrowRight size={16} /></Link>
    </Card>
  );
}
