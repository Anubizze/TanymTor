"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { InterventionItem } from "@/lib/signal-types";

export function DecisionClosure({ item, saving, onClose }: {
  item: InterventionItem;
  saving: boolean;
  onClose: (id: string, status: "completed" | "cancelled", note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"completed" | "cancelled">("completed");
  const [open, setOpen] = useState(false);
  if (item.intervention.status === "completed" || item.intervention.status === "cancelled") {
    return <p className="mt-3 text-sm text-slate-700">Итог педагога: {item.intervention.completionNote ?? "Решение закрыто"}</p>;
  }
  const canComplete = item.review?.readyForReview && item.review.outcome !== "inconclusive";
  return (
    <div className="mt-3">
      <Button size="sm" variant="secondary" onClick={() => setOpen(!open)}>{open ? "Скрыть" : "Подвести итог или изменить"}</Button>
      {open && (
        <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); void onClose(item.intervention.id, status, note); }}>
          <label className="block text-[13px] font-medium text-slate-600">
            Итог учителя
            <textarea required rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Что выполнено, какие изменения наблюдаются и что делать дальше" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
          </label>
          <label className="block text-[13px] font-medium text-slate-600">
            Решение по итогам
            <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="completed">Завершить после проверки</option>
              <option value="cancelled">Отменить / пересмотреть план</option>
            </select>
          </label>
          {!canComplete && status === "completed" && <p className="text-[13px] text-amber-700">Завершение доступно после срока проверки при достаточных новых данных. Продолжайте работу или пересмотрите план.</p>}
          <Button size="sm" type="submit" disabled={saving || !note.trim() || (status === "completed" && !canComplete)}>Сохранить итог</Button>
        </form>
      )}
    </div>
  );
}
