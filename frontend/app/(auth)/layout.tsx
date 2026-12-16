"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import { GraduationCap, Loader2 } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const restoreSession = useAuthStore((s) => s.restoreSession);

  useEffect(() => { if (!isHydrated) void restoreSession(); }, [isHydrated, restoreSession]);
  useEffect(() => { if (isHydrated && currentUser) router.replace(currentUser.role === "admin" ? "/admin" : "/"); }, [isHydrated, currentUser, router]);

  if (!isHydrated && currentUser) return <div className="auth-backdrop flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-brand-300" /></div>;
  if (currentUser) return null;

  return (
    <div className="flex min-h-dvh flex-col bg-brand-950 lg:flex-row">
      <div className="px-6 pb-9 pt-[calc(1.75rem+env(safe-area-inset-top))] text-white lg:hidden">
        <div className="mx-auto max-w-md">
          <p className="flex items-center gap-2.5 text-xl font-semibold tracking-tight"><GraduationCap size={28} strokeWidth={1.6} className="text-brand-300" />TanymTor</p>
          <p className="mt-7 text-balance text-[28px] font-semibold leading-[1.15] tracking-tight">Видно, кому из учеников нужна помощь</p>
        </div>
      </div>
      <aside className="hidden w-[46%] max-w-[680px] flex-col justify-between bg-brand-950 px-12 py-11 text-white lg:flex xl:px-16">
        <p className="flex items-center gap-3 text-[22px] font-semibold tracking-tight"><GraduationCap size={30} strokeWidth={1.6} className="text-brand-300" />TanymTor</p>

        <div className="max-w-lg py-12">
          <h2 className="text-[38px] font-semibold leading-[1.15] xl:text-[44px]">Видно, кому из учеников нужна помощь</h2>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-brand-100/85">TanymTor сравнивает оценки ученика с его собственной нормой и показывает, когда результат заметно снизился.</p>

          <figure className="mt-10 max-w-md">
            <div className="rounded-2xl bg-white p-5 text-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div><p className="text-[17px] font-semibold">Ученик 7 «А»</p><p className="mt-0.5 text-sm text-slate-500">Математика</p></div>
                <p className="text-[22px] tabular-nums text-slate-500">7,4 → <span className="font-semibold text-rose-700">5,8</span></p>
              </div>
              <svg viewBox="0 0 400 84" className="mt-4 w-full" aria-hidden="true">
                <line x1="0" x2="400" y1="22" y2="22" stroke="#c3cdc8" strokeDasharray="4 5" />
                <polyline points="6,24 71,18 136,25 201,20 266,32 331,52" fill="none" stroke="#20735b" strokeWidth="2.5" strokeLinejoin="round" />
                <polyline points="331,52 394,72" fill="none" stroke="#be123c" strokeWidth="2.5" />
                <circle cx="394" cy="72" r="4.5" fill="#be123c" />
              </svg>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">Три недели подряд ниже личной нормы</p>
            </div>
            <figcaption className="mt-3 text-sm text-brand-200/80">Пример сигнала. Что делать дальше, решает учитель.</figcaption>
          </figure>
        </div>
        <span />
      </aside>
      <div className="flex flex-1 justify-center rounded-t-[28px] bg-white px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8 lg:items-center lg:rounded-none lg:bg-slate-50 lg:px-10 lg:py-10"><div className="w-full max-w-md">{children}</div></div>
    </div>
  );
}
