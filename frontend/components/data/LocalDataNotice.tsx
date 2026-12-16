import { LOCAL_DATA_MODE } from "@/lib/data-mode";

export function LocalDataNotice() {
  if (!LOCAL_DATA_MODE) return null;
  return (
    <p className="mb-4 text-sm leading-relaxed text-slate-500">Демо-версия: данные хранятся только в этом браузере.</p>
  );
}
