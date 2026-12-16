"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { MIN_PASSWORD_LENGTH } from "../../../shared/src";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/store/useAuthStore";

export function PasswordForm() {
  const changePassword = useAuthStore((s) => s.changePassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setDone(false);
    if (next !== repeat) {
      setError("Пароли не совпадают");
      return;
    }
    setError("");
    setSaving(true);
    const result = await changePassword(current, next);
    setSaving(false);
    if (!result.success) {
      setError(result.error ?? "Не удалось сменить пароль");
      return;
    }
    setCurrent("");
    setNext("");
    setRepeat("");
    setDone(true);
  };

  const type = visible ? "text" : "password";
  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <Input label="Текущий пароль" type={type} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      <div>
        <Input label="Новый пароль" type={type} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
        <p className="mt-1.5 text-sm text-slate-500">Минимум {MIN_PASSWORD_LENGTH} символов. Удобно взять несколько слов подряд.</p>
      </div>
      <Input label="Новый пароль ещё раз" type={type} value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" required />
      <label className="flex min-h-11 items-center gap-2.5 text-[15px] text-slate-700">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="h-5 w-5 accent-brand-600" />
        Показать пароли
      </label>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] text-rose-800">{error}</p>}
      {done && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[15px] text-emerald-800">Пароль изменён. На других устройствах нужно войти заново.</p>}
      <Button type="submit" disabled={saving}>{saving && <Loader2 size={16} className="animate-spin" />}Сменить пароль</Button>
    </form>
  );
}

/** Shown instead of the whole workspace after an administrator resets the password. */
export function ForcedPasswordChange() {
  const logout = useAuthStore((s) => s.logout);
  return (
    <div className="app-backdrop flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-lg">
        <h1 className="text-[26px] font-semibold leading-tight text-slate-900">Придумайте новый пароль</h1>
        <p className="mb-5 mt-2 text-[15px] leading-relaxed text-slate-600">Вы вошли с временным паролем. Смените его, чтобы открыть остальные разделы.</p>
        <PasswordForm />
        <Button type="button" variant="ghost" className="mt-3" onClick={logout}>Выйти</Button>
      </Card>
    </div>
  );
}
