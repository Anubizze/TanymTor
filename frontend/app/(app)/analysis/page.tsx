"use client";

import { Header } from "@/components/layout/Header";
import { AIAnalysisPanel } from "@/components/analysis/AIAnalysisPanel";
import { GradeAIAnalysis } from "@/components/analysis/GradeAIAnalysis";

export default function AnalysisPage() {
  return (
    <div>
      <Header title="ИИ-анализ" />
      <GradeAIAnalysis />
      <AIAnalysisPanel />
    </div>
  );
}
