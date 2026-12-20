import { NextResponse } from "next/server";
import { serializeAiMetrics, type AiMetricsInput } from "../../../../shared/src/ai-metrics";
import { generateGradeAnalysis } from "../../../../shared/src/openai-analysis";
import { LOCAL_DATA_MODE } from "@/lib/data-mode";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BODY_LENGTH = 100_000;
const MAX_GROUPS = 40;
const HOUR_MS = 60 * 60_000;
const PER_ADDRESS = 15;
const PER_INSTANCE = 100;

// Per-instance memory only slows abuse down; the hard cap is the spending limit of the OpenAI project.
let windowStart = 0;
let total = 0;
const byAddress = new Map<string, number>();

function limited(address: string): boolean {
  if (Date.now() - windowStart > HOUR_MS) {
    windowStart = Date.now();
    total = 0;
    byAddress.clear();
  }
  const used = byAddress.get(address) ?? 0;
  if (used >= PER_ADDRESS || total >= PER_INSTANCE) return true;
  byAddress.set(address, used + 1);
  total++;
  return false;
}

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** The demo has no accounts, so this route accepts nothing but validated numeric class aggregates. */
export async function POST(request: Request) {
  if (!LOCAL_DATA_MODE) return fail(404, "Маршрут не найден");
  const origin = request.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== request.headers.get("host")) return fail(403, "Запрос отклонён");

  let input: AiMetricsInput;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_LENGTH) return fail(413, "Слишком много данных для ИИ-анализа");
    input = JSON.parse(serializeAiMetrics(JSON.parse(raw))) as AiMetricsInput;
  } catch {
    return fail(400, "Некорректные данные для ИИ-анализа");
  }
  if (input.groups.length > MAX_GROUPS) return fail(413, "Слишком много классов и предметов для ИИ-анализа");

  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (limited(address)) return fail(429, "Слишком много запросов к ИИ. Попробуйте через час.");

  try {
    return NextResponse.json(await generateGradeAnalysis(input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { status, message } = error as Error & { status?: number };
    if (!status) console.error("Demo AI analysis failed");
    return fail(status ?? 500, status ? message : "Ошибка сервера. Повторите запрос позже");
  }
}
