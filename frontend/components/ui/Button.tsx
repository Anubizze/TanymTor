import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

const variants = {
  primary:
    "border border-brand-600 bg-brand-600 text-white shadow-glow hover:-translate-y-0.5 hover:border-brand-700 hover:bg-brand-700",
  secondary:
    "bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger:
    "bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 hover:border-rose-300",
  success:
    "border border-emerald-600 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
};

const sizes = {
  sm: "min-h-9 px-3.5 py-1.5 text-sm gap-1.5",
  md: "min-h-11 px-4 py-2 text-[15px] gap-2",
  lg: "min-h-12 px-6 py-3 text-base gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "ring-focus inline-flex shrink-0 items-center justify-center rounded-xl font-medium transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none disabled:active:scale-100",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
