"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Lock,
  AlertCircle,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DEMO_CREDENTIALS, useAuthStore } from "@/store/useAuthStore";
import { LocalDataNotice } from "@/components/data/LocalDataNotice";
import { SHOW_DEMO_LOGIN } from "@/lib/data-mode";

export function LoginForm() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await login(email, password);
    setLoading(false);

    if (result.success) {
      router.push("/");
    } else {
      setError(result.error ?? "Ошибка входа");
    }
  };

  const fillDemo = () => {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    setError("");
  };

  return (
    <div>
      <LocalDataNotice />

      <div className="mb-6 lg:mb-7">
        <h1 className="text-[26px] font-semibold leading-tight lg:text-[32px] text-slate-900">
          Вход
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-500">
          Кабинет учителя
        </p>
      </div>

      <div className="lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:p-7">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="teacher@school.kz"
            icon={<Mail size={16} />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <div className="relative">
            <Input
              label="Пароль"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              icon={<Lock size={16} />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-0.5 top-[26px] flex h-11 w-11 items-center justify-center text-slate-500 transition-colors hover:text-slate-600"
              tabIndex={-1}
              aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {error && (
            <div className="animate-pop flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Вход...
              </>
            ) : (
              "Войти"
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">Забыли пароль? Администратор школы выдаст временный.</p>

        {SHOW_DEMO_LOGIN && <button
          type="button"
          onClick={fillDemo}
          className="group mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[15px] font-medium text-brand-700 transition-colors hover:bg-brand-50"
        >
          <Wand2
            size={15}
            className="transition-transform group-hover:-rotate-12"
          />
          Заполнить демо-аккаунт
        </button>}
      </div>

        <p className="mt-6 text-center text-[15px] text-slate-500">
        Нет аккаунта?{" "}
        <Link
          href="/register"
          className="font-semibold text-brand-600 transition-colors hover:text-brand-700"
        >
          Зарегистрироваться
        </Link>
      </p>
      <p className="mt-2 text-center text-[15px] text-slate-500">
        Админ?{" "}
        <Link
          href="/admin/login"
          className="font-semibold text-slate-600 transition-colors hover:text-slate-900"
        >
          Вход в админку
        </Link>
      </p>
    </div>
  );
}
