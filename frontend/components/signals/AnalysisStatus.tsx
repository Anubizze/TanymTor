"use client";

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { LOCAL_DATA_MODE } from '@/lib/data-mode';
import type { AssessmentType } from '../../../shared/src';
import { formatDate } from './WeeklyOverview';

interface Status {
  latestImport: { created_at: string; row_count: number } | null;
  scheduler: { lastError: string | null };
}
interface Report { week_start: string; generated_at: string; payload: { results: { status: string }[] } }

export function AnalysisStatus({ assessmentType }: { assessmentType: AssessmentType }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (LOCAL_DATA_MODE) return;
    let active = true;
    Promise.all([api<Status>('/api/analysis/status'), api<{ reports: Report[] }>(`/api/analysis/history?assessmentType=${assessmentType}`)])
      .then(([value, history]) => { if (active) { setStatus(value); setReports(history.reports); setError(null); } })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Не удалось загрузить историю'); });
    return () => { active = false; };
  }, [assessmentType]);
  if (LOCAL_DATA_MODE) return null;
  return <details className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm leading-relaxed text-slate-600">
    <summary className="cursor-pointer text-[15px] font-medium text-slate-700">История анализа и загрузки данных</summary>
    <p className="mt-3">BilimClass: загрузка через CSV. Прямое подключение API пока недоступно.</p>
    <p className="mt-2">Защита данных: учитель видит ФИО и оценки своих классов. Для аналитического модуля используются временные ID и учебные показатели. Сигналы рассчитываются без внешнего ИИ. Сводные показатели класса передаются в OpenAI только по кнопке в разделе «ИИ-анализ», без имён и результатов отдельных учеников.</p>
    <p className="mt-2">{status?.latestImport ? `Последний импорт: ${formatDate(status.latestImport.created_at.slice(0, 10))}, ${status.latestImport.row_count} оценок.` : 'CSV ещё не загружался.'}</p>
    <p className="mt-2">Недельные отчёты сохраняются по понедельникам, время Казахстана (UTC+5). Пропущенные недели рассчитываются при запуске сервера. Текущая таблица пересчитывается по актуальным данным.</p>
    {(error || status?.scheduler.lastError) && <p role="alert" className="mt-2 text-rose-700">{error || status?.scheduler.lastError}</p>}
    {reports.length > 0 ? <ul className="mt-3 space-y-2">{reports.slice(0, 12).map(report => <li key={report.week_start} className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-2">
      <span>Неделя с {formatDate(report.week_start)}</span>
      <span>Сигналов: {report.payload.results.filter(r => r.status === 'signal').length} · недостаточно данных: {report.payload.results.filter(r => r.status === 'insufficient_data').length}</span>
    </li>)}</ul> : <p className="mt-3">Сохранённых отчётов пока нет.</p>}
  </details>;
}
