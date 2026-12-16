"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { schoolDate } from "../../../../shared/src";
import { Header } from "@/components/layout/Header";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { api } from "@/lib/api";
import { LOCAL_DATA_MODE } from "@/lib/data-mode";
import { useAppStore } from "@/store/useAppStore";

interface StudentConsent { id: string; name: string; classId: string; className: string; status: "granted" | "withdrawn" | null; signedAt: string | null; document: string | null }

const showDate = (value: string) => value.split("-").reverse().join(".");

export default function PrivacyPage() {
  const classGroup = useAppStore((s) => s.getClassGroup());
  const [students, setStudents] = useState<StudentConsent[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [signedAt, setSignedAt] = useState("");
  const [document, setDocument] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (LOCAL_DATA_MODE) return;
    try {
      setStudents((await api<{ students: StudentConsent[] }>("/api/privacy/students")).students);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить список");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await work(); } catch (err) { setError(err instanceof Error ? err.message : "Не удалось выполнить действие"); } finally { setBusy(false); }
  };
  const record = (id: string, status: "granted" | "withdrawn") => run(async () => {
    await api(`/api/privacy/students/${id}/consent`, { method: "POST", body: JSON.stringify({ status, signedAt, document }) });
    setOpenId(null);
    await load();
  });
  const download = (student: StudentConsent) => run(async () => {
    const data = await api<unknown>(`/api/privacy/students/${student.id}/export`);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${student.name}.json`;
    link.click();
    URL.revokeObjectURL(url);
  });

  const visible = students?.filter((student) => student.classId === classGroup.id) ?? [];
  const granted = visible.filter((student) => student.status === "granted").length;

  return (
    <>
      <Header title="Персональные данные" subtitle="Согласия родителей и выгрузка данных по запросу. Удалить ученика со всеми данными можно в разделе «Ученики»." />
      {LOCAL_DATA_MODE ? (
        <Card><p className="text-[15px] text-slate-600">Раздел работает с сервером. В демо-версии вводите только вымышленные имена.</p></Card>
      ) : (
        <Card>
          <p className="text-[17px] font-semibold text-slate-900">Согласие отмечено: {granted} из {visible.length}</p>
          <p className="mb-4 mt-1 max-w-2xl text-[15px] leading-relaxed text-slate-500">Отметка фиксирует бумажный документ школы и не заменяет его. После отзыва оценки ученика не входят в сводку для внешнего ИИ. Остальные данные остаются, пока вы их не удалите.</p>
          {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] text-rose-800">{error}</p>}
          {!students && !error && <Loader2 className="mx-auto my-8 h-7 w-7 animate-spin text-brand-600" />}
          {students && visible.length === 0 && <p className="text-[15px] text-slate-500">В классе пока нет учеников.</p>}
          <ul className="divide-y divide-slate-100">
            {visible.map((student) => (
              <li key={student.id} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <p className="text-[15px] font-medium text-slate-900">{student.name}</p>
                      <Badge variant={student.status === "granted" ? "success" : student.status === "withdrawn" ? "danger" : "default"}>
                        {student.status === "granted" ? "Согласие есть" : student.status === "withdrawn" ? "Отозвано" : "Нет отметки"}
                      </Badge>
                    </div>
                    {student.signedAt && <p className="mt-0.5 text-sm text-slate-500">{showDate(student.signedAt)}{student.document ? ` · ${student.document}` : ""}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" aria-expanded={openId === student.id} onClick={() => { setOpenId(openId === student.id ? null : student.id); setSignedAt(schoolDate()); setDocument(""); }}>{openId === student.id ? "Скрыть" : "Отметить"}</Button>
                    <Button size="sm" variant="ghost" disabled={busy} aria-label={`Скачать данные: ${student.name}`} onClick={() => void download(student)}><Download size={15} />Скачать</Button>
                  </div>
                </div>
                {openId === student.id && (
                  <form className="mt-3 grid items-end gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[10rem_1fr]" onSubmit={(event) => { event.preventDefault(); void record(student.id, "granted"); }}>
                    <Input id={`date-${student.id}`} label="Дата документа" type="date" required max={schoolDate()} value={signedAt} onChange={(e) => setSignedAt(e.target.value)} />
                    <Input id={`document-${student.id}`} label="Номер документа (необязательно)" maxLength={120} value={document} onChange={(e) => setDocument(e.target.value)} />
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      <Button type="submit" size="sm" disabled={busy}>Согласие получено</Button>
                      <Button type="button" size="sm" variant="danger" disabled={busy || !signedAt} onClick={() => void record(student.id, "withdrawn")}>Согласие отозвано</Button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
