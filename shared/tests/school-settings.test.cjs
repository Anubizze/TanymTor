const assert = require("node:assert/strict");
const { test } = require("node:test");
const { addDays, addWeeks, analyzeWeeklyGrades, areAdjacentSchoolWeeks, configForType, isVacationWeek,
  parseSchoolSettings, passwordProblem, reviewIntervention, schoolWeekAtOrBefore } = require("../dist");

const student = { id: "a", name: "Данияр", classId: "7a" };
const subject = { id: "math", name: "Математика" };
const vacations = [{ name: "Осенние", start: "2026-10-26", end: "2026-11-01" }];
const weekGrades = (week, value, count = 3) => Array.from({ length: count }, (_, i) => ({ id: `${week}-${i}`, studentId: "a", subjectId: "math", value, date: addDays(week, i) }));
const analyze = (grades, config, asOf) => analyzeWeeklyGrades(grades, [student], [subject], config, asOf);

test("only a week without school days is a vacation week", () => {
  assert.equal(isVacationWeek("2026-10-26", vacations), true);
  assert.equal(isVacationWeek("2026-10-26", [{ name: "x", start: "2026-10-27", end: "2026-11-01" }]), false);
  assert.equal(isVacationWeek("2026-10-26", [{ name: "x", start: "2026-10-26", end: "2026-10-28" }, { name: "y", start: "2026-10-29", end: "2026-10-30" }]), true);
  assert.equal(schoolWeekAtOrBefore("2026-10-26", vacations), "2026-10-19");
  assert.equal(areAdjacentSchoolWeeks("2026-10-19", "2026-11-02", vacations), true);
  assert.equal(areAdjacentSchoolWeeks("2026-10-19", "2026-11-02"), false);
});

test("a report after a vacation keeps the last school week and compares across the break", () => {
  const config = configForType("FO", { vacations, criteria: {} });
  const before = ["2026-09-28", "2026-10-05", "2026-10-12"].flatMap(week => weekGrades(week, 8));
  const during = analyze([...before, ...weekGrades("2026-10-19", 7)], config, "2026-11-02");
  assert.equal(during.weekStart, "2026-10-19");
  assert.equal(during.results[0].status, "signal");
  const after = analyze([...before, ...weekGrades("2026-10-19", 7), ...weekGrades("2026-11-02", 6)], config, "2026-11-09");
  assert.equal(after.results[0].previous, 7);
  assert.equal(after.results[0].change, -1);
  assert.equal(after.results[0].signal.consecutiveDeclines, 2);
  assert.equal(analyze([...before, ...weekGrades("2026-10-19", 7), ...weekGrades("2026-11-02", 6)], configForType("FO"), "2026-11-09").results[0].previous, null);
});

test("a review counts school weeks on both sides of a vacation as consecutive", () => {
  const points = [["2026-10-19", 7.6], ["2026-11-02", 7.7]].map(([weekStart, average]) => ({ weekStart, average, gradeCount: 3 }));
  const intervention = { id: "i", signalId: "s", studentId: "a", subjectId: "math", teacherId: "t", presumedCause: "", action: "", baseline: 7.5, dropLevel: 5.8,
    startedAt: "2026-10-12T09:00:00Z", reviewAfterWeeks: 3, status: "active" };
  const review = config => reviewIntervention(intervention, { studentId: "a", subjectId: "math", points }, undefined, config, "2026-11-09T09:00:00Z").outcome;
  assert.equal(review(configForType("FO", { vacations, criteria: {} })), "recovered");
  assert.equal(review(configForType("FO")), "inconclusive");
});

test("rare SOR works are compared with each other and stay current for several weeks", () => {
  const config = configForType("SOR");
  const works = values => values.flatMap((value, i) => weekGrades(addWeeks("2026-09-07", i * 3), value, 1));
  const declined = works([8, 8, 6]); // the last work is in the week of 2026-10-19
  const fresh = analyze(declined, config, "2026-10-26").results[0];
  assert.equal(fresh.status, "signal");
  assert.equal(fresh.signal.level, "attention");
  assert.equal(fresh.previous, 8);
  const later = analyze(declined, config, "2026-11-16").results[0];
  assert.equal(later.signal.id, fresh.signal.id, "the same work keeps the same signal");
  assert.equal(analyze(declined, config, "2026-12-14").results[0].status, "insufficient_data");
  assert.equal(analyze(works([8, 8, 7.5]), config, "2026-10-26").results[0].status, "stable");
  assert.equal(analyze(works([8, 6]), config, "2026-10-05").results[0].status, "insufficient_data");
});

test("one failed work asks for attention, a repeated decline asks for action", () => {
  const config = configForType("SOR");
  const works = values => values.flatMap((value, i) => weekGrades(addWeeks("2026-09-07", i * 2), value, 1));
  assert.equal(analyze(works([8, 8, 4]), config, "2026-10-12").results[0].signal.level, "attention");
  assert.equal(analyze(works([8, 8, 6, 4]), config, "2026-10-26").results[0].signal.level, "intervene");
});

test("school criteria apply to their own assessment type only", () => {
  const settings = parseSchoolSettings({ vacations: [], criteria: { FO: { minGradesPerWeek: 2, passingThreshold: 4 } } });
  assert.equal(configForType("FO", settings).minGradesPerWeek, 2);
  assert.deepEqual(configForType("FO", settings).scale, { min: 0, max: 10, passingThreshold: 4 });
  assert.equal(configForType("LESSON", settings).scale.passingThreshold, 5);
});

test("settings reject broken dates, ranges and unknown values", () => {
  const vacation = (start, end) => ({ vacations: [{ name: "Зимние", start, end }], criteria: {} });
  for (const input of [null, {}, vacation("2026-02-31", "2026-03-05"), vacation("2026-03-05", "2026-03-01"), vacation("2026-01-01", "2026-12-31"),
    { vacations: [], criteria: { FO: { minGradesPerWeek: 0 } } }, { vacations: [], criteria: { FO: { minGradesPerWeek: 2.5 } } }, { vacations: [], criteria: { FO: { minAbsoluteDrop: "1" } } }]) {
    assert.throws(() => parseSchoolSettings(input));
  }
  assert.deepEqual(parseSchoolSettings({ vacations: [], criteria: { FO: { scale: 1 }, OTHER: {} } }), { vacations: [], criteria: { FO: {} } });
});

test("password rules", () => {
  assert.match(passwordProblem("short"), /минимум 10/);
  assert.ok(passwordProblem("teacher1234"));
  assert.ok(passwordProblem("aaaaaaaaaaaa"));
  assert.ok(passwordProblem("ш".repeat(30) + "колаучительница"));
  assert.ok(passwordProblem("Teacher.Name", "teacher.name@school.kz"));
  assert.equal(passwordProblem("синяя-лампа-42", "a@school.kz"), null);
});
