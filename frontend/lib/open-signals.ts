import type { InterventionItem, Signal, SignalResult, SignalsPayload } from "./signal-types";

export type OpenSignal = SignalResult & { status: "signal"; signal: Signal };

/** Fired after a decision is saved or closed, so counters outside the board stay current. */
export const DECISIONS_CHANGED = "tanymtor:decisions-changed";

/** Signals of one class and subject that still wait for the teacher's decision. */
export function findOpenSignals(
  results: SignalsPayload["results"], items: InterventionItem[], classIds: ReadonlySet<string>, subjectId: string
): OpenSignal[] {
  return results.filter((result): result is OpenSignal =>
    result.status === "signal" && Boolean(result.signal) && classIds.has(result.studentId) && result.subjectId === subjectId
    && !items.some(({ intervention }) => intervention.signalId === result.signal!.id
      || (intervention.studentId === result.studentId && intervention.subjectId === result.subjectId
        && (intervention.status === "active" || intervention.status === "under_review"))));
}
