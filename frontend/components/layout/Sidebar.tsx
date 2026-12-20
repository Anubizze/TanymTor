"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/art/Logo";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import type { InterventionItem, SignalsPayload } from "@/lib/signal-types";
import { DECISIONS_CHANGED, findOpenSignals } from "@/lib/open-signals";
import { useAppStore } from "@/store/useAppStore";
import { useAuthStore } from "@/store/useAuthStore";
import { MobileNav } from "./MobileNav";
import { isActivePath, navItems } from "./nav";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const classGroup = useAppStore((s) => s.getClassGroup());
  const subject = useAppStore((s) => s.getSubject());
  const activeLesson = useAppStore((s) => s.getActiveLesson());
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const [openSignals, setOpenSignals] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const ids = new Set(classGroup.students.map((student) => student.id));
    const load = () => void Promise.all([
      api<SignalsPayload>("/api/signals"),
      api<{ interventions: InterventionItem[] }>("/api/interventions?assessmentType=FO"),
    ]).then(([data, decisions]) => {
      if (!cancelled) setOpenSignals(findOpenSignals(data.results, decisions.interventions, ids, subject.id).length);
    }).catch(() => undefined);
    load();
    window.addEventListener(DECISIONS_CHANGED, load);
    return () => { cancelled = true; window.removeEventListener(DECISIONS_CHANGED, load); };
  }, [classGroup.id, classGroup.students, subject.id]);

  const handleLogout = () => { logout(); router.push("/login"); };

  return (
    <>
      <MobileNav openSignals={openSignals} lessonActive={Boolean(activeLesson)} userName={currentUser?.name ?? "Учитель"} school={currentUser?.school ?? ""} onLogout={handleLogout} />
      <aside id="app-sidebar" className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col overflow-hidden bg-[linear-gradient(180deg,#0a3543,#07262f_60%)] text-brand-100 lg:flex">
        <svg viewBox="0 0 260 180" aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 w-full"><path d="M0 92 44 46 70 70 118 12 160 62 188 38 260 104V180H0Z" fill="#0d4758" opacity="0.6" /><path d="M118 12 160 62 142 56 130 74 116 50 100 58 98 36Z" fill="#6ec5d5" opacity="0.28" /><path d="M0 128c50-28 92-10 134 2s84-12 126-8v58H0Z" fill="#0a3543" /></svg>
        <div className="flex h-20 shrink-0 items-center px-6">
          <Link href="/" className="text-white"><Logo /></Link>
        </div>

        <nav aria-label="Основная навигация" className="relative flex-1 overflow-y-auto px-3 pb-4">
          {navItems.map(({ href, label, icon: Icon, group }) => {
            const active = isActivePath(pathname, href);
            return (
              <div key={href}>
                {group && <p className="mb-1.5 mt-5 px-3 text-[13px] text-brand-300/80">{group}</p>}
                <Link href={href} aria-current={active ? "page" : undefined} className={cn("my-0.5 flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[15px] transition-colors", active ? "bg-white font-semibold text-brand-900 shadow-lift" : "text-brand-100 hover:bg-white/8 hover:text-white")}>
                  <Icon size={19} strokeWidth={1.8} className={active ? "text-brand-600" : "text-brand-300"} />
                  <span>{label}</span>
                  {href === "/signals" && openSignals > 0 && <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-300 px-1.5 text-[13px] font-semibold tabular-nums text-[#5a1f06]">{openSignals}</span>}
                  {href === "/lesson" && activeLesson && <span className={cn("ml-auto text-[13px]", active ? "text-brand-600" : "text-brand-300")}>идёт</span>}
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="relative flex shrink-0 items-center gap-3 px-5 py-5">
          <Link href="/account" title="Аккаунт и пароль" className="min-w-0 flex-1 rounded-lg hover:underline"><span className="block truncate text-[15px] font-medium text-white">{currentUser?.name ?? "Учитель"}</span><span className="mt-0.5 block truncate text-[13px] text-brand-200/80">{currentUser?.school || "Учитель"}</span></Link>
          <button type="button" aria-label="Выйти из аккаунта" title="Выйти" onClick={handleLogout} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-brand-200 transition-colors hover:bg-white/10 hover:text-white"><LogOut size={18} /></button>
        </div>
      </aside>
    </>
  );
}
