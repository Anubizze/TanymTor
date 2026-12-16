"use client";

import { PasswordForm } from "@/components/auth/PasswordForm";
import { Header } from "@/components/layout/Header";
import { Card } from "@/components/ui/Card";
import { useAuthStore } from "@/store/useAuthStore";

export default function AccountPage() {
  const user = useAuthStore((s) => s.currentUser);
  return (
    <>
      <Header title="Аккаунт" subtitle={user?.email} showContext={false} />
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-slate-900">Смена пароля</h2>
        <PasswordForm />
      </Card>
    </>
  );
}
