import type { Signal } from "@/lib/signal-types";

const COLOR: Record<Signal["level"], string> = { watch: "#0b86a0", attention: "#e0871b", intervene: "#d92d4f" };

/** Personal norm, previous and current result on one scale, so the size of the drop is visible at a glance. */
export function DropChart({ signal, className }: { signal: Signal; className?: string }) {
  const values = [signal.baseline, signal.previous, signal.current];
  const top = Math.max(...values) + 0.6;
  const range = Math.max(top - Math.min(...values) + 0.6, 3);
  const y = (value: number) => 8 + ((top - value) / range) * 56;
  const [a, b, c] = values.map(y);
  const color = COLOR[signal.level];
  const curve = `M6 ${a} C40 ${a} 46 ${b} 78 ${b} S118 ${c} 150 ${c}`;
  return (
    <svg viewBox="0 0 160 72" className={className} aria-hidden="true">
      <path d={`${curve} V${a} H6Z`} fill={color} opacity="0.12" />
      <line x1="6" x2="154" y1={a} y2={a} stroke="#8fa3a8" strokeWidth="1.5" strokeDasharray="3 5" />
      <path d={curve} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" pathLength="1" className="line-draw" />
      <circle cx="150" cy={c} r="6" fill={color} stroke="#fff" strokeWidth="2.5" />
    </svg>
  );
}
