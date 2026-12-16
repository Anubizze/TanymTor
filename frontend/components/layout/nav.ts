import { Armchair, Brain, History, LayoutDashboard, ShieldCheck, Table2, Users, Zap } from "lucide-react";

/** `tab` items sit in the bottom bar on phones; the rest open from "Ещё". */
export const navItems = [
  { href: "/", label: "Обзор", short: "Обзор", icon: LayoutDashboard, tab: true, group: undefined },
  { href: "/signals", label: "Сигналы", short: "Сигналы", icon: Zap, tab: true },
  { href: "/analysis", label: "ИИ-анализ", short: "ИИ-анализ", icon: Brain, tab: false },
  { href: "/lesson", label: "Текущий урок", short: "Урок", icon: Table2, tab: true, group: "Класс" },
  { href: "/students", label: "Ученики", short: "Ученики", icon: Users, tab: true },
  { href: "/seating", label: "Рассадка", short: "Рассадка", icon: Armchair, tab: false },
  { href: "/history", label: "История уроков", short: "История", icon: History, tab: false },
  { href: "/privacy", label: "Персональные данные", short: "Данные", icon: ShieldCheck, tab: false },
];

export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
