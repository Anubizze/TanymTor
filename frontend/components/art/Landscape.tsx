import { cn } from "@/lib/utils";

export type DayTime = "morning" | "day" | "evening";

interface Palette { sky: string; sun: string; far: string; lit: string; mid: string; near: string; front: string; glow: string }

const PALETTES: Record<DayTime, Palette> = {
  morning: { sky: "linear-gradient(180deg,#0b4459 0%,#1f7486 42%,#7fb3b0 68%,#ffc79c 100%)", sun: "#fff0d2", far: "#5b98a6", lit: "#ffdcc2", mid: "#2a6f81", near: "#134e5e", front: "#093140", glow: "#ffd7a8" },
  day: { sky: "linear-gradient(180deg,#085577 0%,#1c83a6 45%,#6fc0d3 75%,#cdebec 100%)", sun: "#fffbe6", far: "#65aabd", lit: "#f3fbfc", mid: "#2c7c90", near: "#155b68", front: "#0a3a45", glow: "#fff6cf" },
  evening: { sky: "linear-gradient(180deg,#18214a 0%,#4d3d72 45%,#b3617c 72%,#ff9f78 100%)", sun: "#ffdca6", far: "#7a5a86", lit: "#ffc4a6", mid: "#493f73", near: "#292b58", front: "#131839", glow: "#ffb98a" },
};

export function dayTime(hour = new Date().getHours()): DayTime {
  if (hour >= 5 && hour < 12) return "morning";
  return hour >= 12 && hour < 18 ? "day" : "evening";
}

// Main peaks: [summit x, summit y, half width, foot y]. The sun is on the right, so right faces are lit.
const PEAKS = [[110, 262, 130, 400], [262, 188, 150, 400], [420, 138, 170, 400], [590, 196, 140, 400], [742, 120, 170, 400], [905, 72, 190, 400], [1120, 176, 160, 400]];
const TREES = [[36, 418, 1], [66, 426, 1.35], [98, 424, 0.9], [300, 436, 1.1], [328, 442, 1.5], [360, 440, 1], [612, 440, 1.2], [640, 446, 1.6], [676, 444, 1.05], [842, 434, 1.2], [868, 438, 0.85], [1108, 424, 1.2], [1138, 428, 1.7], [1174, 424, 1.1]];

function Tree({ x, y, k, fill }: { x: number; y: number; k: number; fill: string }) {
  return <path transform={`translate(${x} ${y}) scale(${k})`} fill={fill} d="M0-46 8-27H4L12-12H6L15 4H2v7h-4V4h-13L-6-12h-6L-4-27h-4Z" />;
}

/** Mountains above Almaty. The sky is a CSS background, so the same drawing fits a wide banner and a tall panel. */
export function Landscape({ time = "morning", className, artClassName = "h-full", align = "xMaxYMax" }: { time?: DayTime; className?: string; artClassName?: string; align?: "xMaxYMax" | "xMidYMax" }) {
  const c = PALETTES[time];
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} style={{ background: c.sky }}>
      <svg viewBox="0 0 1200 500" preserveAspectRatio={`${align} slice`} className={cn("absolute bottom-0 right-0 w-full overflow-visible", artClassName)}>
        <g className="sunrise">
          <circle cx="1030" cy="136" r="118" fill={c.glow} opacity="0.16" />
          <circle cx="1030" cy="136" r="78" fill={c.glow} opacity="0.24" />
          <circle cx="1030" cy="136" r="43" fill={c.sun} />
        </g>
        <g className="drift" fill={c.sun}>
          <path opacity="0.3" d="M520 92c16-17 43-17 55-3 12-9 33-5 38 9 15-2 25 5 27 12H498c1-10 10-17 22-18Z" />
          <path opacity="0.22" d="M1100 58c10-11 28-11 36-2 8-6 21-3 25 6 9-1 16 3 17 8h-92c0-7 6-11 14-12Z" />
        </g>
        <g fill="none" stroke={c.sun} strokeWidth="2.4" strokeLinecap="round" className="glide">
          <path d="M792 70q9-9 15 1 7-10 16-2" /><path d="M838 92q6-6 10 1 5-7 11-2" />
        </g>
        {PEAKS.map(([x, y, w, foot]) => (
          <g key={x}>
            <path fill={c.far} d={`M${x - w} ${foot} L${x - w * 0.52} ${y + (foot - y) * 0.46} L${x - w * 0.34} ${y + (foot - y) * 0.4} L${x} ${y} L${x + w * 0.3} ${y + (foot - y) * 0.31} L${x + w * 0.46} ${y + (foot - y) * 0.38} L${x + w} ${foot}Z`} />
            <path fill={c.lit} opacity="0.82" d={`M${x} ${y} L${x + w * 0.3} ${y + (foot - y) * 0.31} L${x + w * 0.2} ${y + (foot - y) * 0.29} L${x + w * 0.15} ${y + (foot - y) * 0.45} L${x + w * 0.07} ${y + (foot - y) * 0.27} L${x - w * 0.02} ${y + (foot - y) * 0.42} L${x - w * 0.06} ${y + (foot - y) * 0.22} L${x - w * 0.15} ${y + (foot - y) * 0.26}Z`} />
          </g>
        ))}
        <path fill={c.mid} d="M0 352c70-38 120-30 190-6s122-44 206-38 106 48 188 34 118-62 208-50 108 52 190 40 132-42 218-22v190H0Z" />
        <path fill={c.lit} opacity="0.16" d="M792 292c90 12 108 52 190 40s132-42 218-22v12c-92-18-140 12-220 22s-104-42-188-52Z" />
        <path fill={c.near} d="M0 408c96-30 176-8 264 12s170 12 266-8 190-34 292-12 222 26 378-14v114H0Z" />
        {TREES.map(([x, y, k]) => <Tree key={x} x={x} y={y} k={k} fill={c.front} />)}
        <path fill={c.front} d="M0 446c130-26 250 2 380 10s240-20 372-18 236 24 448-14v76H0Z" />
        {/* Ground below the drawing, for layouts that lift it off the bottom edge. */}
        <rect x="-1200" y="498" width="3600" height="3000" fill={c.front} />
        <g transform="translate(972 440)">
          <path fill={c.lit} d="M-44 0v-23C-36-42-14-50 0-51c14 1 36 9 44 28V0Z" />
          <path fill={c.mid} opacity="0.55" d="M-44 0v-23C-36-42-14-50 0-51c-9 9-15 25-15 51Z" />
          <path fill="none" stroke="#e8663c" strokeWidth="4" d="M-44-22q44 9 88 0" />
          <path fill="#e8663c" d="M1 0v-19q8-5 16 0V0Z" /><path fill="#ffd27d" d="M5 0v-15q4-2 8 0V0Z" />
          <path fill={c.front} d="M-7-51q7-6 14 0Z" />
        </g>
      </svg>
    </div>
  );
}
