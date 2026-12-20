import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { dayTime, Landscape, type DayTime } from "@/components/art/Landscape";

const GREETING: Record<DayTime, string> = { morning: "Доброе утро", day: "Добрый день", evening: "Добрый вечер" };

interface HomeHeroProps { name?: string; title: string; active: boolean; marked: number; total: number }

/** The sky follows the teacher's clock. Rendered only after sign-in, so the time is always the browser's. */
export function HomeHero({ name, title, active, marked, total }: HomeHeroProps) {
  const time = dayTime();
  return (
    <section className="relative isolate flex min-h-[476px] flex-col justify-between gap-8 overflow-hidden rounded-[28px] p-6 text-white shadow-lift sm:min-h-[380px] sm:p-9">
      <Landscape time={time} className="-z-20" artClassName="h-[74%] max-sm:bottom-[232px] max-sm:h-[160px]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(7_38_47/0.35),rgb(7_38_47/0)_40%)] sm:bg-[linear-gradient(90deg,rgb(7_38_47/0.72),rgb(7_38_47/0.35)_45%,rgb(7_38_47/0)_70%)]" />
      <h1 className="max-w-xl text-[27px] font-semibold leading-[1.15] sm:text-[40px]">{GREETING[time]}{name ? `, ${name}` : ""}</h1>
      <div className="max-w-md space-y-6">
        <div>
          <p className="text-[15px] text-white/90">{active ? "Сейчас идёт урок" : "Урок не начат"}</p>
          <p className="mt-1 text-[21px] font-semibold leading-snug wrap-break-word sm:text-2xl">{title}</p>
          {active && (
            <div className="mt-4 flex max-w-sm items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-accent-300 transition-[width] duration-700" style={{ width: `${total ? (marked / total) * 100 : 0}%` }} /></div>
              <p className="text-sm tabular-nums text-white">{marked} из {total} отмечено</p>
            </div>
          )}
        </div>
        <Link href="/lesson" className="group inline-flex min-h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-6 text-base font-semibold text-brand-900 shadow-lift transition-transform duration-200 hover:-translate-y-0.5 sm:w-auto">
          {active ? "Открыть урок" : "Начать урок"}<ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}
