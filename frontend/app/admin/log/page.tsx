"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { LOCAL_DATA_MODE } from "@/lib/data-mode";

interface Entry { id: string; at: string; action: string; targetId: string | null; status: number; ip: string | null; actorName: string | null; actorEmail: string | null }

const ACTION_LABEL: Record<string, string> = {
  login: "Вход", "password.change": "Смена пароля", "teachers.view": "Просмотр списка учителей",
  "teacher.approve": "Одобрение учителя", "teacher.reject": "Отклонение учителя", "teacher.reset-password": "Сброс пароля учителя",
  "settings.change": "Изменение критериев или каникул", "access-log.view": "Просмотр журнала доступа",
  "classroom.view": "Просмотр классов и уроков", "grades.import": "Импорт оценок", "student.create": "Добавление ученика",
  "student.delete": "Удаление ученика", "class.delete": "Удаление класса", "lesson.complete": "Завершение урока",
  "signals.view": "Просмотр сигналов", "interventions.view": "Просмотр решений", "intervention.create": "Новое решение",
  "intervention.close": "Закрытие решения", "reports.view": "Просмотр архива отчётов", "ai.request": "Запрос к внешнему ИИ",
  "consents.view": "Просмотр согласий", "consent.record": "Запись о согласии", "student.export": "Выгрузка данных ученика",
};
const time = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Qyzylorda", dateStyle: "short", timeStyle: "short" });

export default function AccessLogPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(!LOCAL_DATA_MODE);
  const [error, setError] = useState("");

  const load = useCallback(async (before?: string) => {
    if (LOCAL_DATA_MODE) return;
    setLoading(true);
    setError("");
    try {
      const data = await api<{ entries: Entry[] }>(`/api/admin/access-log${before ? `?before=${before}` : ""}`);
      setEntries((current) => (before ? [...current, ...data.entries] : data.entries));
      setMore(data.entries.length === 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить журнал");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <>
      <h1 className="text-[26px] font-semibold leading-tight text-slate-900 sm:text-[32px]">Журнал доступа</h1>
      <p className="mb-6 mt-1.5 max-w-2xl text-[15px] leading-relaxed text-slate-500">Кто и когда открывал или менял данные учеников. Имена учеников и оценки сюда не записываются. Повторные просмотры за 10 минут считаются одним.</p>
      <Card>
        {LOCAL_DATA_MODE && <p className="text-[15px] text-slate-600">В демо-версии журнал не ведётся: данные хранятся только в этом браузере.</p>}
        {error && <p role="alert" className="mb-4 text-[15px] text-rose-700">{error}</p>}
        <ul className="divide-y divide-slate-100">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-slate-900">{ACTION_LABEL[entry.action] ?? entry.action}{entry.status >= 400 && <span className="ml-2 font-normal text-rose-700">отказано</span>}</p>
                <p className="mt-0.5 text-sm text-slate-500 wrap-break-word">{entry.actorName ? `${entry.actorName}, ${entry.actorEmail}` : "Неизвестный аккаунт"}{entry.targetId ? ` · объект ${entry.targetId}` : ""}</p>
              </div>
              <p className="text-sm tabular-nums text-slate-500">{time.format(new Date(entry.at))}{entry.ip ? ` · ${entry.ip}` : ""}</p>
            </li>
          ))}
        </ul>
        {!loading && !error && !LOCAL_DATA_MODE && entries.length === 0 && <p className="text-[15px] text-slate-500">Записей пока нет.</p>}
        {loading && <Loader2 className="mx-auto my-6 h-7 w-7 animate-spin text-brand-600" />}
        {more && !loading && <Button variant="secondary" className="mt-4 w-full" onClick={() => void load(entries.at(-1)?.id)}>Показать ещё</Button>}
      </Card>
    </>
  );
}
