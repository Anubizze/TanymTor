"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export function EmptyRoster({
  title = "Класс ещё пустой",
  text = "Создайте класс и добавьте учеников или загрузите журнал из CSV.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <Card variant="spotlight" className="overflow-hidden">
      <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{text}</p>
        </div>
        <Link href="/students">
          <Button>Добавить учеников</Button>
        </Link>
      </div>
    </Card>
  );
}
