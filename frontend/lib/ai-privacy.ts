import type { AIAnalysis, ClassGroup, Lesson } from './types';

/** Private references and their mapping live only for this local analysis call. */
export function prepareLessonAnalysis(classGroup: ClassGroup, lessons: Lesson[]) {
  const replacements = new Map<string, string>();
  const studentIds = new Map<string, string>();
  const stages = new Map<string, string>();
  const originalIds = new Map<string, string>();
  const token = () => `REF_${crypto.randomUUID().replaceAll('-', '')}`;
  const number = (value: number, max: number) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) throw new Error('Некорректные учебные показатели');
    return value;
  };
  const safeClass: ClassGroup = { id: token(), name: 'Class', students: classGroup.students.map(student => {
    const ref = token(); studentIds.set(student.id, ref); replacements.set(ref, student.name); originalIds.set(ref, student.id);
    return { id: ref, name: ref };
  }) };
  // Construct every field explicitly. Arbitrary imported fields must never reach the analyser.
  const dates = [...new Set(lessons.filter(l => l.classId === classGroup.id).map(l => l.date))].sort();
  const safeLessons: Lesson[] = lessons.filter(l => l.classId === classGroup.id).map(lesson => {
    const safeStages = lesson.stages.map((stage, index) => {
      let ref = stages.get(stage.id);
      if (!ref) { ref = token(); stages.set(stage.id, ref); }
      replacements.set(ref, stage.title);
      return { id: ref, title: ref, order: index };
    });
    const safeDate = new Date(Date.UTC(2000, 0, dates.indexOf(lesson.date) + 1)).toISOString().slice(0, 10);
    return {
      id: token(), title: 'Lesson', date: safeDate, classId: safeClass.id, subjectId: 'Subject',
      stages: safeStages, isActive: lesson.isActive === true,
      classPercentage: number(lesson.classPercentage, 100), classStageResults: [],
      studentResults: lesson.studentResults.flatMap(result => {
        const ref = studentIds.get(result.studentId);
        if (!ref) return [];
        return [{ studentId: ref, plusCount: number(result.plusCount, 1000000), minusCount: number(result.minusCount, 1000000),
          percentage: number(result.percentage, 100), stages: result.stages.flatMap(stage => {
            const stageRef = stages.get(stage.stageId);
            if (!stageRef || !safeStages.some(s => s.id === stageRef)) return [];
            return [{ stageId: stageRef, mark: stage.mark === '+' || stage.mark === '-' ? stage.mark : null }];
          }) }];
      }),
    };
  });
  const restoreText = (text: string) => text.replace(/REF_[a-f0-9]{32}/g, ref => replacements.get(ref) ?? ref);
  return {
    input: { classGroup: safeClass, lessons: safeLessons },
    restore(result: AIAnalysis): AIAnalysis {
      return { ...result,
        studentDifficulties: result.studentDifficulties.map(student => ({ ...student,
          studentId: originalIds.get(student.studentId) ?? student.studentId,
          studentName: replacements.get(student.studentId) ?? student.studentName,
          recurringStages: student.recurringStages.map(stage => ({ ...stage, stageTitle: restoreText(stage.stageTitle) })),
        })),
        commonDifficulties: result.commonDifficulties.map(stage => ({ ...stage,
          stageTitle: restoreText(stage.stageTitle), affectedStudents: stage.affectedStudents.map(restoreText),
        })), recommendations: result.recommendations.map(restoreText),
      };
    },
  };
}
