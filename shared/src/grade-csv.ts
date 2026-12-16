import type { AssessmentType } from "./types";

export interface ParsedGradeRow {
  name: string; subject: string; date: string; value: number;
  assessmentType: AssessmentType; rawValue: number; maxValue: number; externalId?: string;
}
export interface GradeImportIssue { row: number; message: string }

function cells(line: string, delimiter: string): string[] {
  const result: string[] = []; let value = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\"') {
      if (quoted && line[i + 1] === '\"') { value += '\"'; i++; }
      else quoted = !quoted;
    } else if (line[i] === delimiter && !quoted) { result.push(value.trim()); value = ""; }
    else value += line[i];
  }
  if (quoted) throw new Error("Незакрытые кавычки");
  return [...result, value.trim()];
}
function number(value: string): number {
  return /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(",", ".")) : NaN;
}
export function parseGradeCsvReport(text: string): { rows: ParsedGradeRow[]; errors: GradeImportIssue[] } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const delimiter = [";", "\t", ","].sort((a, b) => cells(lines[0], b).length - cells(lines[0], a).length)[0];
  const headers = cells(lines[0], delimiter).map(v => v.toLowerCase().replace(/[\s_]+/g, ""));
  const index = (...aliases: string[]) => headers.findIndex(v => aliases.includes(v));
  const ni = index("ученик", "фио", "имя", "name", "student", "учащийся");
  const si = index("предмет", "subject", "дисциплина");
  const di = index("дата", "date", "день");
  const vi = index("оценка", "балл", "grade", "value", "отметка");
  const ti = index("тип", "type", "assessmenttype", "типоценивания");
  const mi = index("максимум", "max", "maxvalue", "максимальныйбалл");
  const ei = index("id", "externalid", "идентификатор");
  if ([ni, si, di, vi].some(v => v < 0)) throw new Error("В первой строке нужны колонки: ученик, предмет, дата, оценка");
  const rows: ParsedGradeRow[] = []; const errors: GradeImportIssue[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    try {
      const c = cells(lines[i], delimiter);
      if (c.length !== headers.length) throw new Error("Число ячеек не совпадает с заголовком");
      const name = c[ni], subject = c[si];
      let date = c[di];
      const match = date.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
      if (match) date = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
      const parsed = new Date(`${date}T00:00:00Z`);
      if (!name || !subject) throw new Error("Не заполнен ученик или предмет");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error("Некорректная дата");
      const type = ti < 0 ? "FO" : c[ti].toUpperCase();
      const assessmentType = ({ "ФО": "FO", "СОР": "SOR", "СОЧ": "SOCH", "УРОК": "LESSON", FO: "FO", SOR: "SOR", SOCH: "SOCH", LESSON: "LESSON" } as Record<string, AssessmentType>)[type];
      if (!assessmentType) throw new Error("Тип должен быть ФО, СОР, СОЧ или УРОК");
      const rawValue = number(c[vi]);
      const maxValue = mi < 0 ? 10 : number(c[mi]);
      if (!Number.isFinite(rawValue) || !Number.isFinite(maxValue) || maxValue <= 0 || rawValue > maxValue) throw new Error("Нужен числовой балл от 0 до максимума; пропуск не считается нулём");
      const externalId = ei < 0 ? undefined : c[ei] || undefined;
      const key = JSON.stringify(externalId ? ["id", externalId] : [name.toLowerCase(), subject.toLowerCase(), date, assessmentType]);
      if (seen.has(key)) throw new Error("Повтор оценки. Для нескольких оцениваний за день укажите разные id");
      seen.add(key);
      rows.push({ name, subject, date, value: rawValue / maxValue * 10, rawValue, maxValue, assessmentType, externalId });
    } catch (error) { errors.push({ row: i + 1, message: (error as Error).message }); }
  }
  return { rows, errors };
}

/** Compatibility helper; use the report API for transactional imports. */
export function parseGradeCsv(text: string): ParsedGradeRow[] { return parseGradeCsvReport(text).rows; }
