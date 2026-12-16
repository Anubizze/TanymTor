const assert = require("node:assert/strict");
const { test } = require("node:test");
const { addDays, addWeeks, analyzeWeeklyGrades, countConsecutiveDeclines, createIntervention,
  defaultConfig, evaluateStudentSubject, isoWeekStart, parseGradeCsv, reviewIntervention, schoolDate, seriesKey } = require("../dist");

const subject = { id: "math", name: "Математика" };
const student = { id: "a", name: "Данияр", classId: "7a" };
const base = "2026-09-07";
function grades(values, studentId = "a") {
  return values.flatMap((value, week) => (Array.isArray(value) ? value : [value, value, value]).map((value, index) => ({
    id: `${studentId}-${week}-${index}`, studentId, subjectId: "math", value, date: addDays(addWeeks(base, week), index),
  })));
}
function report(values) {
  return analyzeWeeklyGrades(grades(values), [student], [subject], defaultConfig, "2026-10-12");
}
function point(weekStart, average, gradeCount = 3) { return { weekStart, average, gradeCount }; }
function intervention(overrides = {}) {
  return { id: "i", signalId: "s", studentId: "a", subjectId: "math", teacherId: "t",
    presumedCause: "Нужна диагностика", action: "Консультация", baseline: 7.5, dropLevel: 5.8,
    startedAt: "2026-09-28T09:00:00.000Z", reviewAfterWeeks: 3, status: "active", ...overrides };
}
function review(points, options = {}, at = "2026-10-19T09:00:00.000Z", classSeries) {
  return reviewIntervention(intervention(options), { studentId: "a", subjectId: "math", points }, classSeries, defaultConfig, at);
}

test("7.5 → 7.1 remains within the minimum tolerance; 7.5 → 5.8 signals", () => {
  const stable = report([7.5, 7.5, 7.5, 7.5, 7.1]).results[0];
  assert.equal(stable.status, "stable");
  assert.equal(stable.previous, 7.5);
  assert.equal(stable.change, -0.4);
  const decline = report([7.5, 7.5, 7.5, 7.5, [7, 6, 4.4]]).results[0];
  assert.equal(decline.status, "signal");
  assert.equal(decline.signal.current, 5.8);
  assert.equal(decline.signal.level, "attention");
  assert.deepEqual(decline.recentGrades.map((grade) => grade.value), [7, 6, 4.4]);
  assert.match(decline.signal.disclaimer, /не устанавливает его причину/);
});

test("a small signal remains watch; sufficient history below passing calls for action", () => {
  assert.equal(report([7.5, 7.5, 7.5, 7.5, 6.9]).results[0].signal.level, "watch");
  const result = report([4, 4, 4, 4, 4]).results[0];
  assert.equal(result.signal.kind, "below_threshold");
  assert.equal(result.signal.level, "intervene");
});

test("missing, sparse, future and unfinished weeks never look stable or become old signals", () => {
  const input = [...grades([7.5, 7.5, 7.5, 7.5]), ...grades([1]).map((grade) => ({ ...grade, date: addDays("2026-10-12", Number(grade.id.slice(-1))) }))];
  const result = analyzeWeeklyGrades(input, [student], [subject], defaultConfig, "2026-10-14");
  assert.equal(result.weekStart, "2026-10-05");
  assert.equal(result.results[0].status, "insufficient_data");
  assert.equal(result.results[0].current, null);
  assert.ok(result.results[0].recentGrades.every((grade) => grade.date < "2026-10-12"));
  const sparse = report([7.5, 7.5, 7.5, 7.5, [4]]).results[0];
  assert.equal(sparse.status, "insufficient_data");
  assert.equal(sparse.gradeCount, 1);
  assert.equal(analyzeWeeklyGrades([], [student], [subject], defaultConfig, "2026-10-12").results[0].status, "insufficient_data");
});

test("class context is confined to the student's class and never hides a shared decline", () => {
  const students = [student, { id: "b", name: "Другой ученик", classId: "7b" }];
  const result = analyzeWeeklyGrades([...grades([8, 8, 8, 8, 6]), ...grades([9, 9, 9, 9, 9], "b")], students, [subject], defaultConfig, "2026-10-12");
  const signal = result.results[0].signal;
  assert.equal(signal.classMagnitude, -2);
  assert.equal(signal.classWide, true);
  assert.equal(result.classSeriesByPair.get(seriesKey("a", "math")).points.at(-1).average, 6);
  assert.equal(result.classSeriesByPair.get(seriesKey("b", "math")).points.at(-1).average, 9);
});

test("gaps do not count as consecutive weekly declines", () => {
  assert.equal(countConsecutiveDeclines([point("2026-09-07", 8), point("2026-09-21", 7), point("2026-09-28", 6)]), 1);
});

test("a decline beginning in the first recorded week does not suppress signals indefinitely", () => {
  const points = [8, 7.5, 7, 6.5, 6].map((average, week) => point(addWeeks(base, week), average));
  const result = evaluateStudentSubject({ studentId: "a", subjectId: "math", points }, undefined);
  assert.equal(result.status, "signal");
  assert.equal(result.signal.level, "intervene");
});

test("a teacher decision starts now rather than on the historical signal date", () => {
  const signal = report([8, 8, 8, 8, 5]).results[0].signal;
  const before = Date.now();
  const decision = createIntervention({ id: "i", signal, teacherId: "t", presumedCause: "", action: "Диагностика" });
  assert.ok(new Date(decision.startedAt).getTime() >= before);
  assert.notEqual(decision.startedAt.slice(0, 10), signal.weekStart);
});

test("reviews respect the teacher's deadline and exclude the start week and future data", () => {
  const points = [point("2026-09-28", 10), point("2026-10-05", 7.3), point("2026-10-12", 7.4), point("2026-10-19", 1)];
  const early = review(points, { reviewAfterWeeks: 4 });
  assert.equal(early.outcome, "inconclusive");
  assert.equal(early.readyForReview, false);
  assert.equal(early.dueAt, "2026-10-26");
  const ready = review(points);
  assert.equal(ready.outcome, "recovered");
  assert.equal(ready.weeksObserved, 2);
  assert.equal(ready.levelNow, 7.4);
  assert.equal(ready.changeSinceDrop, 1.6);
  assert.equal(ready.dataThrough, "2026-10-18");
});

test("recovery needs consecutive recent evidence; gaps and old observations are inconclusive", () => {
  assert.equal(review([point("2026-10-05", 7.4), point("2026-10-19", 7.5)], {}, "2026-10-26T09:00:00Z").outcome, "inconclusive");
  assert.equal(review([point("2026-10-05", 7.4), point("2026-10-12", 7.5)], {}, "2026-10-26T09:00:00Z").outcome, "inconclusive");
});

test("reviews distinguish partial improvement, worsening and normal fluctuation", () => {
  assert.equal(review([point("2026-10-05", 6.4), point("2026-10-12", 7)]).outcome, "partial");
  assert.equal(review([point("2026-10-05", 5.8), point("2026-10-12", 5.9)]).outcome, "no_change");
  assert.equal(review([point("2026-10-05", 5), point("2026-10-12", 4.5)]).outcome, "worsened");
});

test("class change does not reverse the direction of the observed personal change", () => {
  const result = review([point("2026-10-05", 7.3), point("2026-10-12", 7.4)], {}, undefined,
    { subjectId: "math", points: [point("2026-09-28", 4), point("2026-10-12", 9)] });
  assert.equal(result.outcome, "recovered");
  assert.equal(result.adjustedChange, -3.4);
  assert.match(result.caveat, /не причинно-следственную/);
  const saved = review([], { finalReview: result }, "2027-01-04T00:00:00Z");
  assert.deepEqual(saved, result);
});

test("school calendar uses Kazakhstan dates at UTC day and week boundaries", () => {
  assert.equal(schoolDate(new Date("2026-10-25T20:00:00Z")), "2026-10-26");
  assert.equal(isoWeekStart("2026-10-25T20:00:00Z"), "2026-10-26");
});

test("CSV does not turn missing marks, absence codes, fractions or invalid dates into grades", () => {
  const parsed = parseGradeCsv("ученик;предмет;дата;оценка\nДанияр;Математика;05.10.2026;\nДанияр;Математика;05.10.2026;Н\nДанияр;Математика;05.10.2026;8/20\nДанияр;Математика;31.02.2026;8\nДанияр;Математика;05.10.2026;7,5\nДанияр;Математика;06.10.2026;0");
  assert.deepEqual(parsed.map((row) => row.value), [7.5, 0]);
});
