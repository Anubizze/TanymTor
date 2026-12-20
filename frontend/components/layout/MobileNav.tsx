"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, KeyRound, LogOut, Menu, X } from "lucide-react";
import { Logo } from "@/components/art/Logo";
import { cn } from "@/lib/utils";
import { isActivePath, navItems } from "./nav";

interface MobileNavProps {
  openSignals: number;
  lessonActive: boolean;
  userName: string;
  school: string;
  onLogout: () => void;
}

const tabs = navItems.filter((item) => item.tab);
const more = navItems.filter((item) => !item.tab);

/** Phone and tablet navigation: tabs within thumb reach, the rest in a bottom sheet. */
export function MobileNav({ openSignals, lessonActive, userName, school, onLogout }: MobileNavProps) {
  const pathname = usePathname();
  const sheetRef = useRef<HTMLDialogElement>(null);
  const moreActive = more.some((item) => isActivePath(pathname, item.href));
  const close = () => sheetRef.current?.close();

  useEffect(() => { sheetRef.current?.close(); }, [pathname]);

  // A modal hidden by CSS would still block the page after rotating to a wide screen.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const sync = () => { if (desktop.matches) sheetRef.current?.close(); };
    desktop.addEventListener("change", sync);
    return () => desktop.removeEventListener("change", sync);
  }, []);

  return (
    <div className="lg:hidden">
      <div className="bg-brand-950 px-4 pt-[env(safe-area-inset-top)] text-white sm:px-7">
        <Link href="/" className="inline-flex h-15 items-center"><Logo className="text-[17px]" markClassName="h-8 w-8" /></Link>
      </div>

      <nav aria-label="Основная навигация" className="fixed inset-x-0 bottom-0 z-30 rounded-t-3xl bg-white shadow-[0_-10px_30px_-12px_rgb(7_38_47/0.25)] pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 px-1">
          {tabs.map(({ href, short, icon: Icon }) => {
            const active = isActivePath(pathname, href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
                <span className={pillClass(active)}>
                  <Icon size={21} strokeWidth={1.9} />
                  {href === "/signals" && openSignals > 0 && <span className="absolute -top-1 left-1/2 ml-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-300 px-1 text-[11px] font-semibold tabular-nums text-[#5a1f06] ring-2 ring-white">{openSignals}</span>}
                  {href === "/lesson" && lessonActive && <span className="absolute left-1/2 top-0 ml-2 h-2.5 w-2.5 rounded-full bg-brand-400 ring-2 ring-white"><span className="sr-only">идёт</span></span>}
                </span>
                {short}
              </Link>
            );
          })}
          <button type="button" aria-haspopup="dialog" onClick={() => sheetRef.current?.showModal()} className={tabClass(moreActive)}>
            <span className={pillClass(moreActive)}><Menu size={21} strokeWidth={1.9} /></span>
            Ещё
          </button>
        </div>
      </nav>

      <dialog
        ref={sheetRef}
        aria-label="Ещё"
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        className="sheet fixed inset-x-0 bottom-0 top-auto mx-auto w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white text-slate-900"
      >
        <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4">
          <div className="flex items-center gap-3 pb-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold">{userName}</p>
              {school && <p className="mt-0.5 truncate text-sm text-slate-500">{school}</p>}
            </div>
            <button type="button" aria-label="Закрыть" onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><X size={19} /></button>
          </div>
          <ul className="divide-y divide-slate-100 border-y border-slate-100">
            {more.map(({ href, label, icon: Icon }) => {
              const active = isActivePath(pathname, href);
              return (
                <li key={href}>
                  <Link href={href} onClick={close} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 items-center gap-3.5 text-base active:bg-slate-50", active ? "font-semibold text-brand-700" : "text-slate-800")}>
                    <Icon size={21} strokeWidth={1.8} className="text-brand-600" />
                    {label}
                    <ChevronRight size={18} className="ml-auto text-slate-400" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/account" onClick={close} className="mt-2 flex min-h-14 items-center gap-3.5 text-base text-slate-600"><KeyRound size={20} strokeWidth={1.8} />Аккаунт и пароль</Link>
          <button type="button" onClick={onLogout} className="flex min-h-14 w-full items-center gap-3.5 text-base text-slate-600"><LogOut size={20} strokeWidth={1.8} />Выйти</button>
        </div>
      </dialog>
    </div>
  );
}

function tabClass(active: boolean) {
  return cn("flex flex-col items-center justify-center gap-1 rounded-lg text-xs -outline-offset-2", active ? "font-semibold text-brand-800" : "font-medium text-slate-500");
}

function pillClass(active: boolean) {
  return cn("relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200", active && "bg-brand-700 text-white");
}
