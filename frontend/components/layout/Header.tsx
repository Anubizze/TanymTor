import { ContextSwitcher } from "@/components/layout/ContextSwitcher";

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  showContext?: boolean;
}

export function Header({ title, subtitle, actions, showContext = true }: HeaderProps) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-1 sm:mb-6 sm:pt-2">
      <div className="min-w-0">
        <h1 className="text-[23px] font-semibold leading-[1.2] text-slate-900 wrap-break-word sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-slate-600">{subtitle}</p>}
      </div>
      <div className="flex w-full flex-col gap-2.5 empty:hidden sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
        {showContext && <ContextSwitcher />}
        {actions}
      </div>
    </header>
  );
}
