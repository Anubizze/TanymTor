"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Shield } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { ForcedPasswordChange } from "@/components/auth/PasswordForm";
import { LocalDataNotice } from "@/components/data/LocalDataNotice";
import { cn } from "@/lib/utils";

const sections = [
  { href: "/admin", label: "Учителя" },
  { href: "/admin/settings", label: "Критерии и каникулы" },
  { href: "/admin/log", label: "Журнал доступа" },
  { href: "/admin/account", label: "Пароль" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const isLogin = pathname === "/admin/login";

  useEffect(() => {
    if (!isHydrated) void restoreSession();
  }, [isHydrated, restoreSession]);

  useEffect(() => {
    if (!isHydrated) return;
    if (currentUser?.role === "admin") {
      if (isLogin) router.replace("/admin");
      return;
    }
    if (currentUser?.role === "teacher") {
      router.replace("/");
      return;
    }
    if (!isLogin) router.replace("/admin/login");
  }, [isHydrated, currentUser, isLogin, router]);

  if (!isHydrated) {
    return (
      <div className="auth-backdrop flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-300" />
      </div>
    );
  }

  if (isLogin) {
    if (currentUser?.role === "admin") return null;
    return <>{children}</>;
  }

  if (currentUser?.role !== "admin") return null;
  if (currentUser.mustChangePassword) return <ForcedPasswordChange />;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-brand-950 text-white">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-6">
          <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><Shield size={22} className="text-brand-300" />TanymTor</p>
          <p className="truncate text-[15px] text-brand-100">{currentUser.name}</p>
        </div>
        <nav aria-label="Разделы администратора" className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2 sm:px-4">
          {sections.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={cn("flex min-h-11 shrink-0 items-center rounded-lg px-3 text-[15px]", pathname === href ? "bg-white font-medium text-brand-900" : "text-brand-100 hover:bg-white/10")}>{label}</Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-6"><LocalDataNotice />{children}</main>
    </div>
  );
}
