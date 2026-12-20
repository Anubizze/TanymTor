"use client";

import type { SignalResult, SignalsPayload } from "@/lib/signal-types";
import { LEVEL_LABEL } from "@/lib/signal-types";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useState } from "react";
import { formatScore, plural } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronDown } from "lucide-react";

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Qyzylorda" }).format(new Date(value));
}

function StatusBadge({ result }: { result: SignalResult }) {
  if (result.status === "insufficient_data") return <Badge>Мало данных</Badge>;
  if (!result.signal) return <Badge variant="success">В норме</Badge>;
  const { level } = result.signal;
  return <Badge variant={level === "intervene" ? "danger" : level === "attention" ? "warning" : "info"}>{LEVEL_LABEL[level]}</Badge>;
}

export function WeeklyOverview({ payload, results }: { payload: SignalsPayload; results: SignalResult[] }) {
  const config = payload.criteria;
  const rareWorks = config.observationMaxAgeWeeks > 0;
  const [filter, setFilter] = useState<"all" | "signal" | "insufficient_data">("all");
  const [expanded, setExpanded] = useState(false);
  const filtered = results.filter((result) => filter === "all" || result.status === filter);
  const visible = expanded ? filtered : filtered.slice(0, 8);
  const emptyText = results.length === 0 ? "Нет учеников в выбранном классе" : "Нет учеников с таким статусом";
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-semibold text-slate-900">{rareWorks ? "Таблица работ" : "Недельная таблица"}</h3>
          <p className="mt-1 text-[15px] text-slate-500">{rareWorks ? "Последняя работа и предыдущая" : "Средний балл за последнюю завершённую учебную неделю"}</p>
        </div>
        <span className="flex items-center gap-2 text-[15px] tabular-nums text-slate-600"><CalendarDays size={16} />{formatDate(payload.weekStart)} – {formatDate(payload.periodEnd)}</span>
      </div>
      <div className="-mx-1 my-4 flex flex-wrap gap-1 sm:mx-0">
        {([{ value: "all", label: "Все", count: results.length }, { value: "signal", label: "Сигнал", count: results.filter((item) => item.status === "signal").length }, { value: "insufficient_data", label: "Мало данных", count: results.filter((item) => item.status === "insufficient_data").length }] as const).map((tab) => <button type="button" key={tab.value} aria-pressed={filter === tab.value} onClick={() => { setFilter(tab.value); setExpanded(false); }} className={`flex items-center gap-1.5 min-h-11 rounded-lg px-2.5 sm:min-h-10 sm:px-3 text-sm font-medium transition-colors ${filter === tab.value ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-600"}`}>{tab.label}<span className={filter === tab.value ? "tabular-nums text-brand-600" : "tabular-nums text-slate-500"}>{tab.count}</span></button>)}
      </div>
      <ul className="divide-y divide-slate-100 border-t border-slate-100 md:hidden">
        {visible.map((result) => (
          <li key={`${result.studentId}:${result.subjectId}`} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-[15px] font-medium leading-snug text-slate-800">{result.studentName}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500"><StatusBadge result={result} />{result.gradeCount} {plural(result.gradeCount, "оценка", "оценки", "оценок")}</div>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="text-lg font-semibold leading-tight text-slate-900"><span className="sr-only">{rareWorks ? "Последняя работа: " : "Эта неделя: "}</span>{formatScore(result.current)}</p>
              <p className="mt-0.5 text-[13px] text-slate-500">было {formatScore(result.previous)}{result.change != null && result.change !== 0 && <span className={`ml-1.5 font-medium ${result.change > 0 ? "text-emerald-700" : "text-rose-700"}`}>{result.change > 0 ? "+" : ""}{formatScore(result.change)}</span>}</p>
            </div>
          </li>
        ))}
        {visible.length === 0 && <li className="py-8 text-center text-[15px] text-slate-500">{emptyText}</li>}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border border-slate-100 md:block">
        <table className="data-table w-full text-left text-[15px]">
          <thead>
            <tr>{["Ученик", rareWorks ? "Предыдущая" : "Неделей раньше", rareWorks ? "Последняя" : "Эта неделя", "Изменение", "Статус"].map((label) => <th key={label}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {visible.map((result) => (
              <tr key={`${result.studentId}:${result.subjectId}`}>
                <td className="min-w-48 font-medium text-slate-700">{result.studentName}</td>
                <td className="tabular-nums text-slate-500">{formatScore(result.previous)}</td>
                <td className="tabular-nums"><span className="font-semibold text-slate-700">{formatScore(result.current)}</span><span className="ml-2 whitespace-nowrap text-[13px] text-slate-500">{result.gradeCount} {plural(result.gradeCount, "оценка", "оценки", "оценок")}</span></td>
                <td className="tabular-nums"><span className={`inline-flex items-center gap-1 font-medium ${result.change == null || result.change === 0 ? "text-slate-500" : result.change > 0 ? "text-emerald-700" : "text-rose-700"}`}>{result.change != null && result.change !== 0 && (result.change > 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />)}{result.change == null ? "—" : `${result.change > 0 ? "+" : ""}${formatScore(result.change)}`}</span></td>
                <td className="whitespace-nowrap" title={result.note ?? result.signal?.message}>
                  <StatusBadge result={result} />
                </td>
              </tr>
            ))}
            {visible.length === 0 && <tr><td colSpan={5} className="text-center text-slate-500">{emptyText}</td></tr>}
          </tbody>
        </table>
      </div>
      {filtered.length > 8 && <button type="button" onClick={() => setExpanded(!expanded)} className="mt-3 flex w-full items-center justify-center gap-2 min-h-11 text-[15px] font-medium text-brand-700">{expanded ? "Свернуть таблицу" : `Показать всех (${filtered.length})`}<ChevronDown size={13} className={expanded ? "rotate-180" : ""} /></button>}
      <details className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
        <summary className="w-fit cursor-pointer text-[15px] font-medium text-slate-600">Критерии сигналов и проверки результата</summary>
        <ul className="mt-3 list-disc max-w-3xl space-y-2 pl-5 text-sm leading-relaxed">
          <li>Шкала {config.scale.min}–{config.scale.max}. Минимум оценок за неделю: {config.minGradesPerWeek}. Отсутствие оценок не считается нулём.</li>
          {rareWorks && <li>Работы сравниваются по порядку, даже если между ними прошло несколько недель. Последняя работа остаётся актуальной, учебных недель: {config.observationMaxAgeWeeks}. Одна работа ниже порога даёт «Внимание», а не «Действовать».</li>}
          <li>Личная норма: среднее до начала снижения. Берутся последние {rareWorks ? "работы" : "недели с данными"}, не больше {config.baselineWeeks} и не меньше {config.minBaselineWeeks}.</li>
          {config.vacations.length > 0 && <li>Каникулы не анализируются и не прерывают динамику: {config.vacations.map((vacation) => `${vacation.name} ${formatDate(vacation.start)} – ${formatDate(vacation.end)}`).join("; ")}.</li>}
          <li>Наблюдение: снижение относительно нормы не меньше максимума из {formatScore(config.minAbsoluteDrop)} балла и {config.watchSigmas} обычного разброса ученика.</li>
          <li>Внимание: снижение не меньше максимума из {formatScore(config.minAbsoluteDrop * 2)} балла и {config.attentionSigmas} обычного разброса либо два снижения подряд при превышении порога.</li>
          <li>Действовать: три снижения подряд при превышении порога или результат ниже {formatScore(config.scale.passingThreshold)}. Общее снижение в классе показывается отдельно и не скрывает сигнал.</li>
          <li>Результат проверяется в срок, выбранный педагогом. {rareWorks ? <>Новых работ после начала нужно не меньше: {config.sustainedWeeksForOutcome}.</> : <>Нужны завершённые учебные недели подряд с достаточными оценками после недели начала работы, включая последнюю отчётную. Минимум: {config.sustainedWeeksForOutcome}.</>}</li>
          <li>Восстановление: результат держится на уровне личной нормы с допуском {formatScore(config.recoveryTolerance)}. Изменение от {formatScore(config.minAbsoluteDrop)} балла считается сдвигом; меньшие колебания — без значимого изменения.</li>
        </ul>
        <p className="mt-3 text-[13px]">Критерии и каникулы задаёт администратор школы. Система фиксирует динамику; причину и педагогическое решение определяет учитель.</p>
      </details>
      <p className="mt-4 text-[13px] leading-relaxed text-slate-500">Источник: {payload.source} · Последняя оценка: {payload.latestGradeDate ? formatDate(payload.latestGradeDate) : "данных нет"}. Доступны CSV и данные уроков. Автоматическая загрузка из BilimClass ещё не подключена.</p>
    </Card>
  );
}
