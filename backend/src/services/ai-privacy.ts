import type { AssessmentType } from '@tanymtor/shared';
import type { AnalysisSnapshot } from './analysis';

/** Weeks with fewer students are dropped: a tiny group would expose individual results. */
export const MIN_GROUP_SIZE = 5;
const NOTICEABLE_CHANGE = 0.5;
const WEEK_MS = 7 * 86400000;

export const AI_PRIVACY_POLICY = Object.freeze({
  mode: 'openai_responses', externalTransferAllowed: true, granularity: 'class_subject_aggregate',
  minGroupSize: MIN_GROUP_SIZE, includesIndividualResults: false,
  includesNames: false, includesFreeText: false, includesExactDates: false,
});

export interface AiGroupWeek { offset: number; average: number; studentCount: number; gradeCount: number }
export interface AiGroup {
  ref: string;
  weeks: AiGroupWeek[];
  /** Students whose average moved by 0.5+ since the previous week; null when the group is too small. */
  lastWeekChange: { improved: number; declined: number; compared: number } | null;
}
export interface AiMetricsInput { version: 2; assessmentType: AssessmentType; groups: AiGroup[] }
export interface AiGroupKey { ref: string; classId: string; subjectId: string }

const round = (value: number) => Math.round(value * 100) / 100;

/** `keys` stays on the server and is only used to put class/subject names back into the answer. */
export function prepareAiMetrics(
  snapshot: Pick<AnalysisSnapshot, 'students' | 'series'> & { weekly: { weekStart: string } },
  assessmentType: AssessmentType
): { input: AiMetricsInput; keys: AiGroupKey[] } {
  const classByStudent = new Map(snapshot.students.map(s => [s.id, s.classId]));
  const reportTime = Date.parse(snapshot.weekly.weekStart + 'T00:00:00Z');
  const buckets = new Map<string, { classId: string; subjectId: string; students: Map<number, { average: number; gradeCount: number }>[] }>();
  for (const series of snapshot.series) {
    const classId = classByStudent.get(series.studentId);
    if (!classId) continue;
    const key = JSON.stringify([classId, series.subjectId]);
    const bucket = buckets.get(key) ?? { classId, subjectId: series.subjectId, students: [] };
    bucket.students.push(new Map(series.points.map(point => [
      (Date.parse(point.weekStart + 'T00:00:00Z') - reportTime) / WEEK_MS,
      { average: point.average, gradeCount: point.gradeCount },
    ])));
    buckets.set(key, bucket);
  }

  const groups: AiGroup[] = [];
  const keys: AiGroupKey[] = [];
  for (const { classId, subjectId, students } of buckets.values()) {
    const weeks: AiGroupWeek[] = [];
    for (let offset = -11; offset <= 0; offset++) {
      const points = students.flatMap(weeksOfStudent => weeksOfStudent.get(offset) ?? []);
      if (points.length < MIN_GROUP_SIZE) continue;
      weeks.push({
        offset, studentCount: points.length,
        average: round(points.reduce((sum, p) => sum + p.average, 0) / points.length),
        gradeCount: points.reduce((sum, p) => sum + p.gradeCount, 0),
      });
    }
    if (!weeks.length) continue;
    const changes = students.flatMap(weeksOfStudent => {
      const now = weeksOfStudent.get(0), before = weeksOfStudent.get(-1);
      return now && before ? [round(now.average - before.average)] : [];
    });
    const ref = `G${groups.length + 1}`;
    groups.push({ ref, weeks, lastWeekChange: changes.length < MIN_GROUP_SIZE ? null : {
      improved: changes.filter(c => c >= NOTICEABLE_CHANGE).length,
      declined: changes.filter(c => c <= -NOTICEABLE_CHANGE).length,
      compared: changes.length,
    } });
    keys.push({ ref, classId, subjectId });
  }
  const input: AiMetricsInput = { version: 2, assessmentType, groups };
  // Runtime validation, not just TypeScript: never serialize an arbitrary snapshot.
  serializeAiMetrics(input);
  return { input, keys };
}

function exact(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.getPrototypeOf(value) !== Object.prototype
    || Object.keys(value).length !== keys.length
    || !keys.every(key => Object.hasOwn(value, key))
    || Object.values(Object.getOwnPropertyDescriptors(value)).some(d => !('value' in d))) {
    throw new Error('AI_INPUT_REJECTED');
  }
}
function number(value: unknown, min: number, max: number, integer = true): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max
    || (integer && !Number.isInteger(value))) throw new Error('AI_INPUT_REJECTED');
  return value;
}

/** Allow-list serializer: rebuilds the payload from known numeric fields only. */
export function serializeAiMetrics(input: unknown): string {
  exact(input, ['version', 'assessmentType', 'groups']);
  if (input.version !== 2 || typeof input.assessmentType !== 'string'
    || !['FO', 'SOR', 'SOCH', 'LESSON'].includes(input.assessmentType)
    || !Array.isArray(input.groups)) throw new Error('AI_INPUT_REJECTED');
  const groups = input.groups.map(group => {
    exact(group, ['ref', 'weeks', 'lastWeekChange']);
    if (typeof group.ref !== 'string' || !/^G[1-9]\d{0,4}$/.test(group.ref)
      || !Array.isArray(group.weeks) || group.weeks.length > 12) throw new Error('AI_INPUT_REJECTED');
    const weeks = group.weeks.map(week => {
      exact(week, ['offset', 'average', 'studentCount', 'gradeCount']);
      return {
        offset: number(week.offset, -11, 0), average: number(week.average, 0, 10, false),
        studentCount: number(week.studentCount, MIN_GROUP_SIZE, 100000), gradeCount: number(week.gradeCount, 1, 1000000),
      };
    });
    let lastWeekChange = null;
    if (group.lastWeekChange !== null) {
      const change = group.lastWeekChange;
      exact(change, ['improved', 'declined', 'compared']);
      const compared = number(change.compared, MIN_GROUP_SIZE, 100000);
      lastWeekChange = { improved: number(change.improved, 0, compared), declined: number(change.declined, 0, compared), compared };
    }
    return { ref: group.ref, weeks, lastWeekChange };
  });
  return JSON.stringify({ version: 2, assessmentType: input.assessmentType, groups });
}

/** Replaces G1, [G2]… in the model's answer with readable names. */
export function restoreGroupNames(text: string, labels: ReadonlyMap<string, string>): string {
  return text.replace(/\[(G\d+)\]|\b(G\d+)\b/g, (match, bracketed?: string, plain?: string) =>
    labels.get((bracketed ?? plain)!) ?? match);
}
