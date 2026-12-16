import { PasswordForm } from "@/components/auth/PasswordForm";
import { Card } from "@/components/ui/Card";

export default function AdminAccountPage() {
  return (
    <>
      <h1 className="mb-6 text-[26px] font-semibold leading-tight text-slate-900 sm:text-[32px]">Смена пароля</h1>
      <Card><PasswordForm /></Card>
    </>
  );
}
