import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type CardVariant = "default" | "glass" | "spotlight";

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  variant?: CardVariant;
  padded?: boolean;
}

const variants: Record<CardVariant, string> = {
  default:
    "border border-white bg-white shadow-soft",
  glass:
    "border border-slate-200/70 bg-white/95 shadow-soft",
  spotlight:
    "border border-brand-200/60 bg-brand-50/60 shadow-soft",
};

export function Card({
  children,
  className,
  hover,
  variant = "default",
  padded = true,
}: CardProps) {
  return (
    <div
      className={cn(
        "relative rounded-3xl",
        variants[variant],
        padded && "p-5 sm:p-6",
        hover && "lift",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-center justify-between gap-4", className)}>
      {children}
    </div>
  );
}

export function CardTitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3 className={cn("text-[17px] font-semibold text-slate-900", className)}>
      {children}
    </h3>
  );
}

export function CardSubtitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("mt-1 text-sm text-slate-500", className)}>{children}</p>
  );
}
