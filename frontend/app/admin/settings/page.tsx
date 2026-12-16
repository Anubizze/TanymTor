"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { ASSESSMENT_TYPES, CRITERIA_LIMITS, configForType, parseSchoolSettings, type AssessmentType, type SchoolSettings } from "../../../../shared/src";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { api } from "@/lib/api";

type Field = keyof typeof CRITERIA_LIMITS;
type Form = Record<AssessmentType, Record<Field, string>>;
interface Payload { settings: SchoolSettings; retention?: { dataMonths: number | null; accessLogDays: number } }

const FIELDS = Object.keys(CRITERIA_LIMITS) as Field[];
const TYPES: Record<AssessmentType, { title: string; note: string }> = {
  FO: { title: "ФО, формативное", note: "Сравниваются соседние учебные недели." },
  SOR: { title: "СОР, за раздел", note: "Работы редкие, поэтому сравниваются между собой. Последняя остаётся актуальной 4 учебные недели." },
  SOCH: { title: "СОЧ, за четверть", note: "Сравниваются работы за четверти. Последняя остаётся актуальной 8 учебных недель." },
  LESSON: { title: "Результаты уроков", note: "Одна оценка за каждый завершённый урок, сравниваются соседние недели." },
};

function currentValues(settings: SchoolSettings): Form {
  return Object.fromEntries(ASSESSMENT_TYPES.map((type) => {
    const config = configForType(type, settings);
    const values = { ...config, passingThreshold: config.scale.passingThreshold };
    return [type, Object.fromEntries(FIELDS.map((field) => [field, String(values[field])]))];
  })) as Form;
}

export default function SchoolSettingsPage() {
  const [vacations, setVacations] = useState<SchoolSettings["vacations"]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [retention, setRetention] = useState<Payload["retention"]>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const show = (data: Payload) => {
    setVacations(data.settings.vacations);
    setForm(currentValues(data.settings));
    setRetention(data.retention);
  };
  useEffect(() => {
    api<Payload>("/api/admin/settings").then(show).catch((err) => setError(err instanceof Error ? err.message : "Не удалось загрузить настройки"));
  }, []);

  const changeVacation = (index: number, patch: Partial<SchoolSettings["vacations"][number]>) => {
    setSaved(false);
    setVacations((items) => items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      const criteria = Object.fromEntries(ASSESSMENT_TYPES.map((type) => [type,
        Object.fromEntries(FIELDS.map((field) => [field, form[type][field].trim() === "" ? NaN : Number(form[type][field].replace(",", "."))]))]));
      const settings = parseSchoolSettings({ vacations, criteria });
      show(await api<Payload>("/api/admin/settings", { method: "PUT", body: JSON.stringify(settings) }));
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить настройки");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight text-slate-900 sm:text-[32px]">Критерии и каникулы</h1>
        <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-slate-500">Действуют для всех учителей школы. Текущие сигналы пересчитаются сразу, сохранённые недельные отчёты не изменятся.</p>
      </div>

      {!form && !error && <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-brand-600" />}
      {form && (
        <>
          <Card>
            <h2 className="text-[17px] font-semibold text-slate-900">Каникулы</h2>
            <p className="mb-4 mt-1 max-w-2xl text-[15px] leading-relaxed text-slate-500">Недели, целиком попавшие в каникулы, не анализируются и не прерывают динамику.</p>
            <div className="space-y-3">
              {vacations.map((vacation, index) => (
                <div key={index} className="grid items-end gap-3 border-b border-slate-100 pb-3 sm:grid-cols-[1fr_10rem_10rem_auto]">
                  <Input id={`vacation-name-${index}`} label="Название" value={vacation.name} maxLength={60} onChange={(e) => changeVacation(index, { name: e.target.value })} />
                  <Input id={`vacation-start-${index}`} label="Первый день" type="date" required value={vacation.start} onChange={(e) => changeVacation(index, { start: e.target.value })} />
                  <Input id={`vacation-end-${index}`} label="Последний день" type="date" required value={vacation.end} onChange={(e) => changeVacation(index, { end: e.target.value })} />
                  <Button type="button" variant="ghost" aria-label={`Убрать: ${vacation.name || "каникулы"}`} onClick={() => { setSaved(false); setVacations((items) => items.filter((_, i) => i !== index)); }}><Trash2 size={17} /></Button>
                </div>
              ))}
              {vacations.length === 0 && <p className="text-[15px] text-slate-600">Каникулы не указаны. Добавьте даты из школьного календаря.</p>}
            </div>
            <Button type="button" variant="secondary" className="mt-4" onClick={() => { setSaved(false); setVacations((items) => [...items, { name: "Каникулы", start: "", end: "" }]); }}><Plus size={16} />Добавить каникулы</Button>
          </Card>

          {ASSESSMENT_TYPES.map((type) => (
            <Card key={type}>
              <h2 className="text-[17px] font-semibold text-slate-900">{TYPES[type].title}</h2>
              <p className="mb-4 mt-1 max-w-2xl text-[15px] leading-relaxed text-slate-500">{TYPES[type].note}</p>
              <div className="grid items-end gap-4 sm:grid-cols-2">
                {FIELDS.map((field) => (
                  <Input key={field} id={`${type}-${field}`} label={CRITERIA_LIMITS[field].label} inputMode={CRITERIA_LIMITS[field].integer ? "numeric" : "decimal"} required
                    value={form[type][field]} onChange={(e) => { setSaved(false); setForm({ ...form, [type]: { ...form[type], [field]: e.target.value } }); }} />
                ))}
              </div>
            </Card>
          ))}

          {retention && (
            <Card>
              <h2 className="text-[17px] font-semibold text-slate-900">Сроки хранения</h2>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
                {retention.dataMonths ? `Оценки, уроки, отчёты и закрытые решения старше ${retention.dataMonths} мес. удаляются автоматически.` : "Автоматическое удаление учебных данных выключено."}
                {` Журнал доступа хранится ${retention.accessLogDays} дн. Сроки задаются на сервере, в backend/.env.`}
              </p>
            </Card>
          )}
        </>
      )}

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] text-rose-800">{error}</p>}
      {saved && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[15px] text-emerald-800">Настройки сохранены.</p>}
      {form && <Button type="submit" disabled={saving}>{saving && <Loader2 size={16} className="animate-spin" />}Сохранить</Button>}
    </form>
  );
}
