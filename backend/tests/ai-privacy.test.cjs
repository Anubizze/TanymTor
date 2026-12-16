const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepareAiMetrics, serializeAiMetrics, restoreGroupNames } = require('../dist/services/ai-privacy');
const { generateGradeAnalysis } = require('../dist/services/openai-analysis');

function fixture(size = 5, classId = 'PRIVATE-class') {
  const ids = Array.from({ length: size }, (_, i) => `PRIVATE-${classId}-${i}`);
  return {
    students: ids.map(id => ({ id, name: 'PRIVATE-ФИО', classId })),
    subjects: [{ id: 'PRIVATE-subject', name: 'PRIVATE-title' }],
    teacher: { name: 'PRIVATE-teacher' }, presumedCause: 'PRIVATE-health-note',
    series: ids.map((studentId, i) => ({ studentId, subjectId: 'PRIVATE-subject', points: [
      { weekStart: '2026-10-12', average: 7, gradeCount: 3 },
      { weekStart: '2026-10-19', average: i === 0 ? 4 : i === 1 ? 8 : 7, gradeCount: 4 },
    ] })), weekly: { weekStart: '2026-10-19', results: [{ studentName: 'PRIVATE-ФИО' }] },
  };
}
async function withOpenAi(fetchStub, run, key = 'test-key') {
  const originalFetch = global.fetch, originalKey = process.env.OPENAI_API_KEY;
  global.fetch = fetchStub; process.env.OPENAI_API_KEY = key;
  try { await run(); } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = originalKey;
  }
}

test('AI input contains only class aggregates', () => {
  const { input } = prepareAiMetrics(fixture(), 'FO');
  assert.doesNotMatch(serializeAiMetrics(input), /PRIVATE|ФИО|2026|studentName|presumedCause|teacher|classId/);
  assert.deepEqual(input.groups, [{ ref: 'G1', weeks: [
    { offset: -1, average: 7, studentCount: 5, gradeCount: 15 },
    { offset: 0, average: 6.6, studentCount: 5, gradeCount: 20 },
  ], lastWeekChange: { improved: 1, declined: 1, compared: 5 } }]);
});
test('small groups are withheld and classes are never mixed', () => {
  assert.equal(prepareAiMetrics(fixture(4), 'FO').input.groups.length, 0);
  const a = fixture(5, 'A'), b = fixture(6, 'B'), small = fixture(4, 'C');
  const merged = { ...a, students: [...a.students, ...b.students, ...small.students], series: [...a.series, ...b.series, ...small.series] };
  const { input, keys } = prepareAiMetrics(merged, 'FO');
  assert.deepEqual(input.groups.map(g => g.weeks[0].studentCount), [5, 6]);
  assert.deepEqual(keys.map(k => k.classId), ['A', 'B']);
  a.series.push({ studentId: 'OTHER-SCHOOL', subjectId: 'PRIVATE-subject', points: [{ weekStart: '2026-10-19', average: 1, gradeCount: 3 }] });
  assert.equal(prepareAiMetrics(a, 'FO').input.groups[0].weeks[1].studentCount, 5);
});
test('serializer rejects unexpected fields, small groups and non-numerical metrics', () => {
  const valid = prepareAiMetrics(fixture(), 'FO').input;
  assert.throws(() => serializeAiMetrics({ ...valid, names: ['PRIVATE'] }), /AI_INPUT_REJECTED/);
  for (const [field, value] of [['average', 'PRIVATE'], ['average', NaN], ['average', 11], ['studentCount', 4], ['comment', 'PRIVATE']]) {
    const input = structuredClone(valid); input.groups[0].weeks[0][field] = value;
    assert.throws(() => serializeAiMetrics(input), /AI_INPUT_REJECTED/);
  }
  assert.throws(() => serializeAiMetrics({ ...valid, toJSON: () => fixture() }), /AI_INPUT_REJECTED/);
});
test('class names are restored after the answer arrives', () => {
  const labels = new Map([['G1', '7А · Алгебра'], ['G10', '8Б · Физика']]);
  assert.equal(restoreGroupNames('G1 растёт, [G10] нет, G2?', labels), '7А · Алгебра растёт, 8Б · Физика нет, G2?');
});
test('OpenAI request carries only the validated payload and its answer is parsed', async () => {
  let sent;
  await withOpenAi(async (_url, init) => { sent = init; return Response.json({ output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: ' Готово ' }] }] }); }, async () => {
    const result = await generateGradeAnalysis(prepareAiMetrics(fixture(), 'FO').input);
    assert.equal(result.text, 'Готово');
    assert.equal(JSON.parse(sent.body).store, false);
    assert.doesNotMatch(sent.body, /PRIVATE|ФИО|2026/);
  });
});
test('missing key and missing data never reach the network; provider errors are explained', async () => {
  const { input } = prepareAiMetrics(fixture(), 'FO');
  const forbidden = () => assert.fail('Unexpected network request');
  await withOpenAi(forbidden, () => assert.rejects(generateGradeAnalysis(input), { status: 503 }), 'replace-with-a-new-secret-key');
  await withOpenAi(forbidden, () => assert.rejects(generateGradeAnalysis({ ...input, groups: [] }), { status: 422 }));
  for (const [upstream, status] of [[401, 503], [404, 503], [429, 503], [500, 502]]) {
    await withOpenAi(async () => new Response('', { status: upstream }), () => assert.rejects(generateGradeAnalysis(input), { status }));
  }
  await withOpenAi(async () => { throw new TypeError('offline'); }, () => assert.rejects(generateGradeAnalysis(input), { status: 502 }));
});
