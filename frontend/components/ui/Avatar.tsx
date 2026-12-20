import { cn } from "@/lib/utils";

const TONES = [
  "bg-[#cfeaf0] text-[#0a5164]", "bg-[#ffe0cc] text-[#8a3514]", "bg-[#dcefd2] text-[#2f5a1f]",
  "bg-[#fbe6ab] text-[#6d4a03]", "bg-[#f9d5dc] text-[#8c1f3f]", "bg-[#dcdcf7] text-[#3a3486]",
];
const sizes = { sm: "h-9 w-9 text-[13px]", md: "h-11 w-11 text-[15px]", lg: "h-20 w-20 text-[26px] sm:h-24 sm:w-24 sm:text-[30px]" };

/** Initials on a tone that always stays the same for the same name. */
export function Avatar({ name, size = "md", className }: { name: string; size?: keyof typeof sizes; className?: string }) {
  const code = Array.from(name).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <span aria-hidden="true" className={cn("flex shrink-0 select-none items-center justify-center rounded-full font-semibold", TONES[code % TONES.length], sizes[size], className)}>{initials}</span>;
}
