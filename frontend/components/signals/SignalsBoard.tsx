"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import {
  ACTION_PRESETS,
  CAUSE_PRESETS,
  LEVEL_LABEL,
  OUTCOME_LABEL,
  type InterventionItem,
  type Signal,
  type SignalResult,
  type SignalsPayload,
} from "@/lib/signal-types";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatScore, plural } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { DropChart } from "./DropChart";
import { WeeklyOverview, formatDate } from "./WeeklyOverview";
import { DecisionClosure } from "./DecisionClosure";
import { AnalysisStatus } from "./AnalysisStatus";
import type { AssessmentType } from "../../../shared/src";

function levelVariant(level: Signal["level"]): "warning" | "danger" | "info" {
  if (level === "intervene") return "danger";
  if (level === "attention") return "warning";
  return "info";
}

function outcomeVariant(
  outcome: NonNullable<InterventionItem["review"]>["outcome"]
): "success" | "warning" | "danger" | "default" | "info" {
  if (outcome === "recovered") return "success";
  if (outcome === "partial") return "info";
  if (outcome === "worsened") return "danger";
  if (outcome === "no_change") return "warning";
  return "default";
}

export function SignalsBoard() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const subjects = useAppStore((s) => s.subjects);
  const selectedSubject = useAppStore((s) => s.getSubject());
  const [assessmentType, setAssessmentType] = useState<AssessmentType>("FO");
  const [payload, setPayload] = useState<SignalsPayload | null>(null);
  const [items, setItems] = useState<InterventionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openSignalId, setOpenSignalId] = useState<string | null>(null);
  const [cause, setCause] = useState(CAUSE_PRESETS[0]);
  const [action, setAction] = useState(ACTION_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [reviewAfterWeeks, setReviewAfterWeeks] = useState(3);

  const subjectName = useCallback(
    (id: string) => subjects.find((subject) => subject.id === id)?.name ?? id,
    [subjects]
  );

  const load = useCallback(async () => {
    setError(null);
    try {
      const [signals, interventions] = await Promise.all([
        api<SignalsPayload>(`/api/signals?assessmentType=${assessmentType}`),
        api<{ interventions: InterventionItem[] }>(`/api/interventions?assessmentType=${assessmentType}`),
      ]);
      setPayload(signals);
      setItems(interventions.interventions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить сигналы");
    } finally {
      setLoading(false);
    }
  }, [assessmentType]);

  useEffect(() => {
    void load();
  }, [load]);

  const classIds = useMemo(
    () => new Set(classGroup.students.map((student) => student.id)),
    [classGroup]
  );

  const classResults = useMemo(() => {
    const results = payload?.results ?? [];
    return results.filter((result) => classIds.has(result.studentId) && result.subjectId === selectedSubject.id);
  }, [payload, classIds, selectedSubject.id]);

  const signals = classResults.filter(
    (result): result is SignalResult & { status: "signal"; signal: Signal } =>
      result.status === "signal" && Boolean(result.signal)
  );
  const taken = new Set(items.map((item) => item.intervention.signalId));
  const classItems = items.filter((item) => classIds.has(item.intervention.studentId) && item.intervention.subjectId === selectedSubject.id);
  const activeItems = classItems.filter((item) => item.intervention.status === "active" || item.intervention.status === "under_review");
  const openSignals = signals.filter((item) => !taken.has(item.signal.id) && !activeItems.some(({ intervention }) => intervention.studentId === item.studentId && intervention.subjectId === item.subjectId));
  const closedCount = classResults.filter((item) => item.status === "stable").length;
  const inReview = activeItems.length;
  const otherOpen = (payload?.results ?? []).filter(
    (result): result is SignalResult & { status: "signal"; signal: Signal } => {
      if (result.status !== "signal" || !result.signal) return false;
      return !classIds.has(result.studentId) && !taken.has(result.signal.id);
    }
  );

  const submit = async (signalId: string) => {
    setSaving(true);
    setError(null);
    try {
      await api("/api/interventions", {
        method: "POST",
        body: JSON.stringify({
          signalId,
          assessmentType,
          presumedCause: cause.trim(),
          action: action.trim(),
          reviewAfterWeeks,
        }),
      });
      setOpenSignalId(null);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Не удалось зафиксировать решение"
      );
    } finally {
      setSaving(false);
    }
  };

  const closeDecision = async (id: string, status: "completed" | "cancelled", completionNote: string) => {
    setSaving(true);
    setError(null);
    try {
      await api(`/api/interventions/${id}`, { method: "PATCH", body: JSON.stringify({ status, completionNote }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить итог");
    } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-[22px] font-semibold text-slate-900">
            {openSignals.length > 0
              ? `${openSignals.length} ${plural(openSignals.length, "сигнал ждёт", "сигнала ждут", "сигналов ждут")} решения`
              : "Открытых сигналов нет"}
          </h2>
          <p className="mt-1 text-[15px] text-slate-500">В норме: {closedCount} · Решения в работе: {inReview}</p>
        </div>
        <div className="flex w-full items-center gap-2.5 sm:w-auto">
          <select id="assessment-type" aria-label="Тип оценивания" value={assessmentType} disabled={saving} onChange={event => { setLoading(true); setOpenSignalId(null); setAssessmentType(event.target.value as AssessmentType); }} className="min-h-11 min-w-0 flex-1 rounded-[10px] border border-slate-200 bg-white px-3 text-[15px] text-slate-800">
            <option value="FO">ФО, формативное</option><option value="SOR">СОР, за раздел</option><option value="SOCH">СОЧ, за четверть</option><option value="LESSON">Результаты уроков</option>
          </select>
          <Button variant="secondary" disabled={saving} onClick={() => void load()}><RefreshCw size={16} />Обновить</Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] text-rose-800">
          {error}
        </div>
      )}

      {openSignals.length === 0 ? (
        <Card>
          <p className="text-[17px] font-semibold text-slate-900">Разбирать пока нечего</p>
          <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-slate-600">
            Если оценок мало,{" "}
            <Link href="/students" className="font-medium text-brand-700 underline underline-offset-2">загрузите журнал из CSV</Link>.
            Кому не хватает данных, видно в недельной таблице ниже.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {openSignals
            .slice()
            .sort((a, b) => {
              const order = { intervene: 0, attention: 1, watch: 2 };
              return order[a.signal.level] - order[b.signal.level];
            })
            .map((item) => (
              <Card key={item.signal.id} hover>
                <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                  <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                    <Avatar name={item.studentName} />
                    <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                      <Link href={`/students/${item.studentId}`} className="text-lg font-semibold text-slate-900 hover:text-brand-700">{item.studentName}</Link>
                      <Badge variant={levelVariant(item.signal.level)}>{LEVEL_LABEL[item.signal.level]}</Badge>
                      {item.signal.classWide && <Badge>снижение у всего класса</Badge>}
                    </div>
                    <p className="mt-1 text-[15px] text-slate-500">{subjectName(item.subjectId)}</p>
                    </div>
                  </div>
                  <DropChart signal={item.signal} className="h-[72px] w-40 max-sm:order-2 max-sm:h-16 max-sm:flex-1" />
                  <dl className="flex gap-6 tabular-nums max-sm:order-1">
                    <div><dt className="text-[13px] text-slate-500">Обычно</dt><dd className="mt-1 font-display text-2xl font-medium leading-tight text-slate-500">{formatScore(item.signal.baseline)}</dd></div>
                    <div><dt className="text-[13px] text-slate-500">Сейчас</dt><dd className="mt-1 font-display text-2xl font-semibold leading-tight text-rose-700">{formatScore(item.signal.current)}</dd></div>
                  </dl>
                  <Button
                    className="w-full max-sm:order-3 sm:w-auto"
                    aria-expanded={openSignalId === item.signal.id}
                    variant={openSignalId === item.signal.id ? "secondary" : "primary"}
                    onClick={() => {
                      setCause(CAUSE_PRESETS[0]); setAction(ACTION_PRESETS[0]); setReviewAfterWeeks(payload?.criteria.reviewAfterWeeks ?? 3);
                      setOpenSignalId(openSignalId === item.signal.id ? null : item.signal.id);
                    }}
                  >
                    {openSignalId === item.signal.id ? "Скрыть" : "Принять решение"}
                  </Button>
                </div>

                <details className="mt-4 border-t border-slate-100 pt-3 text-[15px]">
                  <summary className="w-fit py-1 font-medium text-slate-600 hover:text-slate-900">Почему появился сигнал</summary>
                  <p className="mt-2 max-w-3xl leading-relaxed text-slate-700">{item.signal.message}</p>
                  <ul className="mt-2 max-w-3xl list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-600">
                    {item.signal.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                    {item.recentGrades.length > 0 && <li>Последние оценки: {item.recentGrades.map((grade) => grade.value.toLocaleString("ru-RU")).join("; ")}. Динамика считается по недельным средним.</li>}
                  </ul>
                </details>

                {openSignalId === item.signal.id && (
                  <form
                    className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 sm:p-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void submit(item.signal.id);
                    }}
                  >
                    <label className="block text-sm font-medium text-slate-700">
                      Предполагаемая причина (можно пока не знать)
                      <select
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[15px]"
                        value={CAUSE_PRESETS.includes(cause) ? cause : "__custom"}
                        onChange={(event) => {
                          if (event.target.value === "__custom") {
                            setCause("");
                            return;
                          }
                          setCause(event.target.value);
                        }}
                      >
                        {CAUSE_PRESETS.map((preset) => (
                          <option key={preset} value={preset}>
                            {preset}
                          </option>
                        ))}
                        <option value="__custom">Своя формулировка…</option>
                      </select>
                    </label>
                    {!CAUSE_PRESETS.includes(cause) && (
                      <textarea
                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[15px]"
                        rows={2}
                        placeholder="Своими словами, без лишних деталей"
                        value={cause}
                        onChange={(event) => setCause(event.target.value)}
                      />
                    )}

                    <label className="block text-sm font-medium text-slate-700">
                      Что делаете
                      <select
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[15px]"
                        value={ACTION_PRESETS.includes(action) ? action : "__custom"}
                        onChange={(event) => {
                          if (event.target.value === "__custom") {
                            setAction("");
                            return;
                          }
                          setAction(event.target.value);
                        }}
                      >
                        {ACTION_PRESETS.map((preset) => (
                          <option key={preset} value={preset}>
                            {preset}
                          </option>
                        ))}
                        <option value="__custom">Своё действие…</option>
                      </select>
                    </label>
                    {!ACTION_PRESETS.includes(action) && (
                      <textarea
                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[15px]"
                        rows={2}
                        value={action}
                        onChange={(event) => setAction(event.target.value)}
                      />
                    )}

                    <label className="block text-sm font-medium text-slate-700">
                      Проверить результат через (недель)
                      <input type="number" min={1} max={12} required value={reviewAfterWeeks} onChange={(event) => setReviewAfterWeeks(event.target.valueAsNumber)} className="mt-1.5 block w-24 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[15px]" />
                    </label>
                    <Button
                      type="submit"
                      disabled={saving || !action.trim() || !Number.isInteger(reviewAfterWeeks)}
                    >
                      {saving ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        "Сохранить решение учителя"
                      )}
                    </Button>
                  </form>
                )}
              </Card>
            ))}
        </div>
      )}

      {openSignals.length > 0 && (
        <p className="max-w-3xl text-sm leading-relaxed text-slate-500">
          Причину снижения по оценкам не узнать. Начните с наблюдения или короткой диагностики, выберите действие и срок проверки.
        </p>
      )}

      {otherOpen.length > 0 && (
        <p className="text-[15px] text-slate-600">
          Ещё {otherOpen.length} {plural(otherOpen.length, "сигнал", "сигнала", "сигналов")} в других классах. Переключите класс вверху страницы.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Решения и результаты</CardTitle>
        </CardHeader>

        {classItems.length === 0 ? (
          <p className="text-[15px] text-slate-500">
            Здесь появятся принятые решения и то, как после них изменились оценки.
          </p>
        ) : (
          <div className="space-y-3">
            {classItems.map(({ intervention, studentName, review }) => (
              <div
                key={intervention.id}
                className="rounded-2xl bg-slate-50 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2.5 font-semibold text-slate-900"><Avatar name={studentName} size="sm" />{studentName}</p>
                    <p className="mt-0.5 text-[13px] text-slate-500">
                      {subjectName(intervention.subjectId)} · {intervention.presumedCause}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge>{intervention.status === "completed" ? "Завершено" : intervention.status === "cancelled" ? "План отменён" : "В работе"}</Badge>
                  {review ? (
                    <Badge variant={outcomeVariant(review.outcome)}>
                      {OUTCOME_LABEL[review.outcome]}
                    </Badge>
                  ) : (
                    <Badge>ожидает данные</Badge>
                  )}
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  Действие: {intervention.action}
                </p>
                <p className="mt-2 text-[13px] text-slate-500">
                  Начало: {formatDate(intervention.startedAt)} · Проверка: {review ? formatDate(review.dueAt) : `через ${intervention.reviewAfterWeeks} нед.`}
                  {review?.readyForReview && intervention.status === "active" ? " · Наступил срок проверки" : ""}
                </p>
                {review?.levelNow != null && (
                  <p className="mt-2 text-sm font-medium text-slate-800">
                    До работы {formatScore(intervention.dropLevel)} → сейчас {formatScore(review.levelNow)}
                    {review.dataThrough ? ` · данные по ${formatDate(review.dataThrough)}` : ""}
                  </p>
                )}
                {review && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {review.message}{" "}
                    <span className="text-slate-500">{review.caveat}</span>
                  </p>
                )}
                <DecisionClosure item={{ intervention, studentName, review }} saving={saving} onClose={closeDecision} />
              </div>
            ))}
          </div>
        )}
      </Card>

      {payload && <WeeklyOverview payload={payload} results={classResults} />}
      <AnalysisStatus assessmentType={assessmentType} />
    </div>
  );
}
