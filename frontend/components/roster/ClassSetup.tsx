"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { decodeCsv } from "@/lib/read-csv";
import { useAppStore } from "@/store/useAppStore";

const SAMPLE_CSV = `ученик;предмет;дата;оценка;тип;максимум;id
Иванов Иван;Математика;01.09.2026;8;ФО;10;ivan-math-1
Иванов Иван;Математика;08.09.2026;6;ФО;10;ivan-math-2
Петрова Алия;Математика;01.09.2026;16;СОР;20;aliya-math-1
`;

export function ClassSetup() {
  const classes = useAppStore((s) => s.classes);
  const classGroup = useAppStore((s) => s.getClassGroup());
  const createClass = useAppStore((s) => s.createClass);
  const addStudent = useAppStore((s) => s.addStudent);
  const importGrades = useAppStore((s) => s.importGrades);

  const [className, setClassName] = useState("");
  const [studentName, setStudentName] = useState("");
  const [busy, setBusy] = useState<"class" | "student" | "import" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fail = (err: unknown) => {
    setError(err instanceof ApiError || err instanceof Error ? err.message : "Ошибка");
  };

  const handleCreateClass = async () => {
    if (!className.trim()) return;
    setBusy("class");
    setError(null);
    try {
      await createClass(className.trim());
      setClassName("");
      setMessage(`Класс «${className.trim()}» создан. Теперь добавьте учеников.`);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const handleAddStudent = async () => {
    if (!studentName.trim()) return;
    setBusy("student");
    setError(null);
    try {
      await addStudent(studentName.trim());
      setStudentName("");
      setMessage("Ученик в журнале. Можно ставить отметки на уроке.");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const handleFile = async (file: File) => {
    setBusy("import");
    setError(null);
    try {
      const csv = decodeCsv(await file.arrayBuffer());
      const result = await importGrades(csv);
      setMessage(
        `Загружено ${result.imported} оценок. Новых учеников: ${result.createdStudents}, предметов: ${result.createdSubjects}. Сигналы пересчитаются сразу.`
      );
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {classes.length === 0 && (
        <Card variant="spotlight" className="lg:col-span-2">
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            Здесь ещё нет ни одного класса
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Создайте класс и добавьте учеников или импортируйте CSV из журнала.
            После загрузки оценок здесь появятся недельные результаты.
          </p>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
              {classes.length === 0 ? "Создать класс" : "Ещё один класс"}
            </CardTitle>
        </CardHeader>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Input
              label="Название"
              placeholder="7А, 8Б, профильная группа…"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && void handleCreateClass()}
            />
          </div>
          <Button
            onClick={() => void handleCreateClass()}
            disabled={!className.trim() || busy === "class"}
          >
            {busy === "class" ? <Loader2 size={16} className="animate-spin" /> : "Создать"}
          </Button>
        </div>
      </Card>

      <Card className={!classGroup.id ? "pointer-events-none opacity-50" : undefined}>
        <CardHeader>
          <CardTitle>Добавить ученика</CardTitle>
        </CardHeader>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Input
              label={classGroup.id ? `Класс: ${classGroup.name}` : "Сначала класс"}
              placeholder="Фамилия Имя"
              value={studentName}
              onChange={(event) => setStudentName(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && void handleAddStudent()}
              disabled={!classGroup.id}
            />
          </div>
          <Button
            onClick={() => void handleAddStudent()}
            disabled={!studentName.trim() || !classGroup.id || busy === "student"}
          >
            {busy === "student" ? <Loader2 size={16} className="animate-spin" /> : "Добавить"}
          </Button>
        </div>
      </Card>

      <Card className={`lg:col-span-2 ${!classGroup.id ? "pointer-events-none opacity-50" : ""}`}>
        <CardHeader>
          <div>
              <CardTitle>Загрузить журнал из CSV</CardTitle>
              <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-slate-500">
                Нужны столбцы: ученик, предмет, дата, оценка. Можно добавить тип (ФО, СОР, СОЧ), максимум и id. Новые ученики появятся в классе сами.
              </p>
          </div>
        </CardHeader>

        <label
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            dragOver
              ? "border-brand-400 bg-brand-50"
              : "border-slate-200 bg-slate-50/70 hover:border-brand-300 hover:bg-brand-50/40"
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            if (classGroup.id && busy !== "import") setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            const file = event.dataTransfer.files[0];
            if (file && classGroup.id && busy !== "import") void handleFile(file);
          }}
        >
          {busy === "import" ? (
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-800">
                Перетащите файл или нажмите, чтобы выбрать
              </p>
              <p className="mt-1 text-[13px] text-slate-500">
                CSV или TSV, разделитель запятая или точка с запятой. Даты 01.09.2026 или 2026-09-01.
              </p>
            </>
          )}
          <input
            type="file"
            accept=".csv,.tsv,text/csv,text/plain"
            className="hidden"
            disabled={!classGroup.id || busy === "import"}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleFile(file);
              event.target.value = "";
            }}
          />
        </label>

        <button
          type="button"
          className="mt-3 min-h-9 text-[15px] font-medium text-brand-700 hover:text-brand-800"
          onClick={() => {
            const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "tanymtor-journal-sample.csv";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Скачать образец CSV
        </button>
      </Card>

      {(message || error) && (
        <div
          className={`lg:col-span-2 rounded-2xl border px-4 py-3 text-sm ${
            error
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {error ?? message}
        </div>
      )}
    </div>
  );
}
