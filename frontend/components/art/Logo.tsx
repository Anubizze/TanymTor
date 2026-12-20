import { cn } from "@/lib/utils";

/** Two peaks and the sun between them. */
export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-[19px] font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className={cn("h-9 w-9 shrink-0", markClassName)} aria-hidden="true">
        <rect width="32" height="32" rx="10" fill="#0b86a0" />
        <circle cx="21.500" cy="10.500" r="4.200" fill="#ffb489" />
        <path d="M3 25 12.500 10 19 20l3-4.500L29 25Z" fill="#fff" />
        <path d="M12.500 10 19 20l-3.300 5H11l3-6Z" fill="#a8dde7" />
      </svg>
      TanymTor
    </span>
  );
}
