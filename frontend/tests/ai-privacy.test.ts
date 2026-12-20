import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareLessonAnalysis } from '../lib/ai-privacy';
import { generateAIAnalysis } from '../lib/ai-analysis';
import type { ClassGroup, Lesson } from '../lib/types';

const group: ClassGroup = { id: 'PRIVATE-class-id', name: 'PRIVATE-school', students: [
  { id: 'PRIVATE-id-1', name: 'PRIVATE-Алия' }, { id: 'PRIVATE-id-2', name: 'PRIVATE-Данияр' },
] };
const lessons: Lesson[] = [1, 2].map((day) => ({
  id: `PRIVATE-lesson-${day}`, title: 'PRIVATE-lesson-name', date: `2026-10-0${day}`,
  classId: group.id, subjectId: 'PRIVATE-subject',
  stages: [{ id: 'PRIVATE-stage', title: 'PRIVATE-stage-title', order: 1 }],
  studentResults: group.students.map(student => ({ studentId: student.id, plusCount: day === 1 ? 1 : 0, minusCount: 1,
    percentage: day === 1 ? 50 : 0, stages: [{ stageId: 'PRIVATE-stage', mark: '-' as const }],
  })), classStageResults: [], classPercentage: day === 1 ? 50 : 0, isActive: false,
}));

test('lesson analyser input strips identifiers, dates, free text and unknown fields', () => {
  const contaminated = lessons.map(l => ({ ...l, note: 'PRIVATE-health-comment', email: 'PRIVATE-email' }));
  const context = prepareLessonAnalysis(group, contaminated);
  assert.doesNotMatch(JSON.stringify(context.input), /PRIVATE|2026|email|note/);
  assert.equal(context.input.lessons[0].studentResults[0].percentage, 50);
  assert.notEqual(context.input.classGroup.students[0].id, prepareLessonAnalysis(group, lessons).input.classGroup.students[0].id);
  assert.equal(group.students[0].name, 'PRIVATE-Алия');
  assert.equal(lessons[0].date, '2026-10-01');
});
test('teacher sees restored names and stage labels; analysis makes no network requests', () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('Unexpected network request'); };
  try {
    const result = generateAIAnalysis(group, lessons);
    assert.equal(result.studentDifficulties[0].studentName, 'PRIVATE-Алия');
    assert.equal(result.studentDifficulties[0].studentId, 'PRIVATE-id-1');
    assert.equal(result.studentDifficulties[0].recurringStages[0].stageTitle, 'PRIVATE-stage-title');
    assert.equal(result.studentDifficulties[0].currentPercentage, 0);
    assert.equal(result.studentDifficulties[0].trend, 'down');
    assert.equal(result.commonDifficulties[0].affectedStudents[1], 'PRIVATE-Данияр');
    assert.match(result.recommendations.join(' '), /PRIVATE-Алия/);
    assert.doesNotMatch(JSON.stringify(result), /REF_[a-f0-9]{32}/);
  } finally { globalThis.fetch = original; }
});
test('a lesson in progress does not affect the analysis', () => {
  const active = { ...lessons[1], id: 'active', date: '2026-10-03', isActive: true };
  const strip = (value: ReturnType<typeof generateAIAnalysis>) => ({ ...value, generatedAt: '' });
  assert.deepEqual(strip(generateAIAnalysis(group, [...lessons, active])), strip(generateAIAnalysis(group, lessons)));
});
test('lesson analyser rejects invalid metrics and excludes another class', () => {
  assert.throws(() => prepareLessonAnalysis(group, [{ ...lessons[0], classPercentage: NaN }]), /Некорректные/);
  assert.equal(prepareLessonAnalysis(group, [{ ...lessons[0], classId: 'OTHER' }]).input.lessons.length, 0);
});
