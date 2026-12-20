"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatShortDate } from "@/lib/calculations";
import type { Lesson } from "@/lib/types";

const tooltipStyle = {
  borderRadius: "14px",
  border: "1px solid rgb(226 232 240)",
  boxShadow: "0 14px 30px -10px rgb(15 23 42 / 0.2)",
  padding: "10px 14px",
  fontSize: "13px",
} as const;

interface ClassTrendChartProps {
  lessons: Lesson[];
}

export function ClassTrendChart({ lessons }: ClassTrendChartProps) {
  const data = lessons
    .filter((l) => !l.isActive && l.classPercentage > 0)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((l) => ({
      name: formatShortDate(l.date),
      result: l.classPercentage,
      title: l.title,
    }));

  const average =
    data.length > 0
      ? Math.round(data.reduce((sum, d) => sum + d.result, 0) / data.length)
      : 0;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Динамика класса</CardTitle>
        {data.length > 0 && <p className="text-[15px] text-slate-500">в среднем <span className="font-semibold tabular-nums text-slate-800">{average}%</span></p>}
      </CardHeader>

      {data.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
          <p className="text-sm font-medium text-slate-500">
            Недостаточно данных для графика
          </p>
          <p className="mt-1 text-[13px] text-slate-500">
            Проведите хотя бы один урок
          </p>
        </div>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 12, bottom: 4, left: 0 }}>
              <defs>
                <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2fa5bb" stopOpacity={0.42} />
                  <stop offset="60%" stopColor="#2fa5bb" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#2fa5bb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e1e9eb" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 13, fill: "#546970" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                padding={{ left: 22, right: 22 }}
                dy={6}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 13, fill: "#546970" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                width={46}
              />
              <Tooltip
                cursor={{ stroke: "#a8dde7", strokeWidth: 2 }}
                contentStyle={tooltipStyle}
                formatter={(value: number) => [`${value}%`, "Результат"]}
                labelFormatter={(label, payload) => {
                  const item = payload?.[0]?.payload;
                  return item?.title ? `${label} — ${item.title}` : label;
                }}
              />
              <Area
                type="monotone"
                dataKey="result"
                stroke="#076e86"
                strokeWidth={3.5}
                fill="url(#areaFill)"
                dot={{ r: 3, fill: "#ffffff", stroke: "#0b86a0", strokeWidth: 2 }}
                activeDot={{
                  r: 6,
                  fill: "#ffffff",
                  stroke: "#076e86",
                  strokeWidth: 3,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

interface StudentTrendChartProps {
  data: { name: string; result: number }[];
  studentName: string;
}

export function StudentTrendChart({ data, studentName }: StudentTrendChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
        <p className="text-sm text-slate-500">Недостаточно данных</p>
      </div>
    );
  }

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="#e1e9eb" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 13, fill: "#546970" }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            padding={{ left: 22, right: 22 }}
            dy={4}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 13, fill: "#546970" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
            width={46}
          />
          <Tooltip
            cursor={{ stroke: "#a8dde7", strokeWidth: 2 }}
            contentStyle={tooltipStyle}
            formatter={(value: number) => [`${value}%`, studentName]}
          />
          <Line
            type="monotone"
            dataKey="result"
            stroke="#076e86"
            strokeWidth={3.5}
            dot={{ r: 3.5, fill: "#ffffff", stroke: "#0b86a0", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "#ffffff", stroke: "#076e86", strokeWidth: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
