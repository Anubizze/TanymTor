"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import { Loader2 } from "lucide-react";
import { Landscape } from "@/components/art/Landscape";
import { Logo } from "@/components/art/Logo";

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
    <div className="relative isolate flex min-h-dvh flex-col bg-brand-950 lg:flex-row">
      <div className="relative isolate overflow-hidden px-6 pb-52 pt-[calc(1.5rem+env(safe-area-inset-top))] text-white lg:hidden">
        <Landscape className="-z-10" artClassName="h-[58%]" />
        <div className="mx-auto max-w-md">
          <Logo />
          <p className="mt-7 text-balance font-display text-[25px] font-semibold leading-[1.2] tracking-tight">Видно, кому из учеников нужна помощь</p>
        </div>
      </div>
      <aside className="relative isolate hidden w-[56%] flex-col overflow-hidden px-12 py-11 text-white lg:flex xl:px-16">
        <Landscape className="-z-10" artClassName="h-[54%]" />
        <Logo className="text-[22px]" markClassName="h-11 w-11" />
        <h2 className="mt-[9vh] max-w-2xl font-display text-[38px] font-semibold leading-[1.12] tracking-[-0.03em] xl:text-[50px]">Видно, кому из учеников нужна помощь</h2>
        <p className="mt-5 max-w-lg text-[18px] leading-relaxed text-white">TanymTor сравнивает оценки ученика с его собственной нормой и показывает, когда результат заметно снизился.</p>

        <figure className="animate-fade-up mt-auto w-full max-w-sm [animation-delay:700ms]">
          <div className="rounded-3xl bg-white p-5 text-slate-900 shadow-lift">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-[17px] font-semibold">Ученик 7 «А»</p><p className="mt-0.5 text-sm text-slate-500">Математика</p></div>
              <p className="font-display text-[19px] tabular-nums text-slate-500">7,4 → <span className="font-semibold text-rose-700">5,8</span></p>
            </div>
            <svg viewBox="0 0 400 84" className="mt-3 w-full" aria-hidden="true">
              <line x1="0" x2="400" y1="22" y2="22" stroke="#bccbcf" strokeDasharray="4 6" strokeWidth="2" />
              <path d="M6 24C38 18 44 18 71 18s38 7 65 7 38-5 65-5 40 4 65 12 42 10 65 20 40 20 59 20" fill="none" stroke="#d92d4f" strokeWidth="4" strokeLinecap="round" pathLength="1" className="line-draw [animation-delay:1.1s] [animation-duration:1.600s]" />
              <circle cx="390" cy="72" r="6" fill="#d92d4f" stroke="#fff" strokeWidth="2.5" />
            </svg>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Пример сигнала: три недели ниже личной нормы. Что делать дальше, решает учитель.</p>
          </div>
        </figure>
      </aside>
      <div className="flex flex-1 justify-center relative z-10 -mt-8 rounded-t-[32px] bg-white px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8 lg:mt-0 lg:items-center lg:rounded-none lg:bg-white lg:px-10 lg:py-10"><div className="w-full max-w-md">{children}</div></div>
    </div>
  );
}
