import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/** Russian plural: plural(3, "сигнал", "сигнала", "сигналов") → "сигнала". */
export function plural(count: number, one: string, few: string, many: string): string {
  const tens = Math.abs(count) % 100;
  const units = tens % 10;
  if (tens > 10 && tens < 20) return many;
  if (units === 1) return one;
  return units >= 2 && units <= 4 ? few : many;
}

/** One decimal with a Russian comma: 7.4 → "7,4". */
export function formatScore(value: number | null | undefined): string {
  return value == null ? "—" : value.toFixed(1).replace(".", ",");
}
