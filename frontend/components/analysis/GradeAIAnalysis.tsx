"use client";

import { useState } from "react";
import { AlertCircle, LoaderCircle, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { LOCAL_DATA_MODE } from "@/lib/data-mode";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type AssessmentType = "FO" | "SOR" | "SOCH" | "LESSON";
type AnalysisResponse = { text: string; model: string };

export function GradeAIAnalysis() {
  const [assessmentType, setAssessmentType] = useState<AssessmentType>("FO");
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    setError("");
    setAnalysis(null);
    try {
      const result = await api<AnalysisResponse>("/api/analysis/ai", {
        method: "POST",
        body: JSON.stringify({ assessmentType }),
      }, 35_000);
      setAnalysis(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось получить анализ ИИ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <div>
          <CardTitle>Выводы по оценкам за последние недели</CardTitle>
          <p className="mt-1 text-[15px] text-slate-500">ИИ опишет динамику ваших классов и предложит идеи для следующего урока</p>
        </div>
      </CardHeader>

      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="ai-assessment-type">Вид оценивания</label>
        <select
          id="ai-assessment-type"
          value={assessmentType}
          disabled={loading}
          onChange={(event) => {
            setAssessmentType(event.target.value as AssessmentType);
            setAnalysis(null);
            setError("");
          }}
          className="min-h-11 rounded-[10px] border border-slate-200 bg-white px-3 text-[15px] text-slate-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
        >
          <option value="FO">Формативное оценивание</option>
          <option value="SOR">СОР</option>
          <option value="SOCH">СОЧ</option>
          <option value="LESSON">Оценки за урок</option>
        </select>
        <Button onClick={() => void generate()} disabled={loading || LOCAL_DATA_MODE}>
          {loading ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {loading ? "Анализирую…" : LOCAL_DATA_MODE ? "Нужен серверный режим" : analysis ? "Обновить анализ" : "Сформировать анализ"}
        </Button>
      </div>

      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-500">
        В OpenAI отправляются только сводные недельные показатели класса (от 5 учеников): без имён, результатов отдельных учеников, точных дат и комментариев. ИИ может ошибаться; выводы нужно сверять с контекстом урока.
      </p>
      {LOCAL_DATA_MODE && (
        <p className="mt-2 text-sm text-amber-800">
          Для ИИ включите серверный режим: задайте NEXT_PUBLIC_DATA_MODE=api в frontend/.env.local и запустите backend.
        </p>
      )}

      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />{error}
        </div>
      )}

      {analysis && (
        <div className="mt-5 rounded-xl bg-brand-50 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-900">
            <Sparkles size={16} /> Вывод модели
            <span className="ml-auto text-[13px] font-normal text-slate-500">{analysis.model}</span>
          </div>
          <div className="whitespace-pre-wrap max-w-3xl text-[15px] leading-7 text-slate-700">{analysis.text}</div>
        </div>
      )}
    </Card>
  );
}
