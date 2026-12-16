"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Signal, SignalResult, SignalsPayload } from "@/lib/signal-types";
import { LEVEL_LABEL } from "@/lib/signal-types";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatScore } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

export function SignalPulse() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const subject = useAppStore((s) => s.getSubject());
  const [payload, setPayload] = useState<SignalsPayload | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void api<SignalsPayload>("/api/signals")
      .then((data) => {
        if (!cancelled) { setPayload(data); setError(false); }
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
    };
  }, [classGroup.id, subject.id]);

  const open = useMemo(() => {
    const ids = new Set(classGroup.students.map((student) => student.id));
    return (payload?.results ?? []).filter(
      (result): result is SignalResult & { status: "signal"; signal: Signal } =>
        result.status === "signal" &&
        Boolean(result.signal) &&
        ids.has(result.studentId) && result.subjectId === subject.id
    );
  }, [payload, classGroup, subject.id]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="!mb-3">
        <CardTitle>Требуют внимания</CardTitle>
        {open.length > 0 && <span className="text-[17px] font-semibold tabular-nums text-slate-900">{open.length}</span>}
      </CardHeader>
      <div className="flex flex-1 flex-col">
        {!payload && !error && <div className="flex flex-1 items-center justify-center py-12"><Loader2 size={22} className="animate-spin text-brand-500" /></div>}
        {error && <p role="alert" className="py-8 text-[15px] leading-relaxed text-slate-600">Не удалось загрузить сигналы. Обновите страницу или попробуйте позже.</p>}
        {payload && open.length === 0 && <div className="flex flex-1 flex-col justify-center py-8"><p className="text-[15px] font-medium text-slate-800">Сигналов нет</p><p className="mt-1 text-sm leading-relaxed text-slate-500">Хватает ли оценок для анализа, видно в недельной таблице.</p></div>}
        {open.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {open.slice(0, 4).map((item) => (
              <li key={item.signal.id}>
                <Link href={`/students/${item.studentId}`} className="group flex min-h-16 items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium text-slate-800 group-hover:text-brand-700">{item.studentName}</p>
                    <p className="mt-0.5 text-sm text-slate-500">{LEVEL_LABEL[item.signal.level]}</p>
                  </div>
                  <p className="shrink-0 text-[15px] tabular-nums text-slate-500" title="Личная норма → последняя неделя">
                    {formatScore(item.signal.baseline)} → <span className="font-semibold text-rose-700">{formatScore(item.signal.current)}</span>
                  </p>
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
