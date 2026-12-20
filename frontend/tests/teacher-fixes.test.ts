import assert from "node:assert/strict";
import { test } from "node:test";
import { findOpenSignals } from "../lib/open-signals";
import { decodeCsv } from "../lib/read-csv";
import type { InterventionItem, SignalResult } from "../lib/signal-types";

test("CSV is read in UTF-8 and in the Windows-1251 encoding of Excel", () => {
  assert.equal(decodeCsv(new TextEncoder().encode("ученик;Ё")), "ученик;Ё");
  assert.equal(decodeCsv(Uint8Array.from([0xf3, 0xf7, 0xe5, 0xed, 0xe8, 0xea, 0x3b, 0xa8])), "ученик;Ё");
});

test("a signal with a decision no longer counts as open", () => {
  const results = ["a", "b", "c"].map((id) => ({ status: "signal", studentId: id, subjectId: "m", signal: { id: `s-${id}` } })) as unknown as SignalResult[];
  const items = [
    { intervention: { signalId: "older", studentId: "a", subjectId: "m", status: "active" } },
    { intervention: { signalId: "s-b", studentId: "b", subjectId: "m", status: "cancelled" } },
  ] as InterventionItem[];
  assert.deepEqual(findOpenSignals(results, items, new Set(["a", "b", "c"]), "m").map((item) => item.studentId), ["c"]);
});
