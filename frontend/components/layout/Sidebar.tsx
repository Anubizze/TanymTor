"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GraduationCap, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import type { SignalsPayload } from "@/lib/signal-types";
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
    void api<SignalsPayload>("/api/signals").then((data) => {
      if (!cancelled) setOpenSignals(data.results.filter((result) => result.status === "signal" && ids.has(result.studentId) && result.subjectId === subject.id).length);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [classGroup.id, classGroup.students, subject.id]);

  const handleLogout = () => { logout(); router.push("/login"); };

  return (
    <>
      <MobileNav openSignals={openSignals} lessonActive={Boolean(activeLesson)} userName={currentUser?.name ?? "Учитель"} school={currentUser?.school ?? ""} onLogout={handleLogout} />
      <aside id="app-sidebar" className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col bg-brand-950 text-brand-100 lg:flex">
        <div className="flex h-20 shrink-0 items-center px-6">
          <Link href="/" className="flex items-center gap-3 text-[21px] font-semibold tracking-tight text-white">
            <GraduationCap size={28} strokeWidth={1.7} className="text-brand-300" />TanymTor
          </Link>
        </div>

        <nav aria-label="Основная навигация" className="flex-1 overflow-y-auto px-3 pb-4">
          {navItems.map(({ href, label, icon: Icon, group }) => {
            const active = isActivePath(pathname, href);
            return (
              <div key={href}>
                {group && <p className="mb-1.5 mt-5 px-3 text-[13px] text-brand-300/80">{group}</p>}
                <Link href={href} aria-current={active ? "page" : undefined} className={cn("my-0.5 flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors", active ? "bg-white font-medium text-brand-900" : "text-brand-100 hover:bg-white/8 hover:text-white")}>
                  <Icon size={19} strokeWidth={1.8} className={active ? "text-brand-600" : "text-brand-300"} />
                  <span>{label}</span>
                  {href === "/signals" && openSignals > 0 && <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-md bg-amber-300 px-1.5 text-[13px] font-semibold tabular-nums text-amber-950">{openSignals}</span>}
                  {href === "/lesson" && activeLesson && <span className={cn("ml-auto text-[13px]", active ? "text-brand-600" : "text-brand-300")}>идёт</span>}
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-3 border-t border-white/10 px-5 py-4">
          <Link href="/account" title="Аккаунт и пароль" className="min-w-0 flex-1 rounded-lg hover:underline"><span className="block truncate text-[15px] font-medium text-white">{currentUser?.name ?? "Учитель"}</span><span className="mt-0.5 block truncate text-[13px] text-brand-200/80">{currentUser?.school || "Учитель"}</span></Link>
          <button type="button" aria-label="Выйти из аккаунта" title="Выйти" onClick={handleLogout} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-brand-200 transition-colors hover:bg-white/10 hover:text-white"><LogOut size={18} /></button>
        </div>
      </aside>
    </>
  );
}
