import { QUESTIONS } from '../../content/questions';
import { answerPoints, dailyQuestionIds, quizTotal } from '../quiz';

test('günün soruları deterministik ve tekrarsız', () => {
  const ids = QUESTIONS.map((q) => q.id);
  const a = dailyQuestionIds('2026-12-11', ids);
  expect(a).toHaveLength(7);
  expect(new Set(a).size).toBe(7);
  expect(dailyQuestionIds('2026-12-11', ids)).toEqual(a);
  expect(dailyQuestionIds('2026-12-12', ids)).not.toEqual(a);
});

test('puanlama: doğru 10 + hız bonusu, hepsi doğruysa +20 (en fazla 125)', () => {
  expect(answerPoints(true, 20)).toBe(15);
  expect(answerPoints(true, 3)).toBe(10);
  expect(answerPoints(false, 20)).toBe(0);
  const perfect = Array.from({ length: 7 }, () => ({ correct: true, secondsLeft: 20 }));
  expect(quizTotal(perfect)).toBe(125);
});

test('soru havuzu: 50 soru, 4 şık, geçerli cevap', () => {
  expect(QUESTIONS).toHaveLength(50);
  for (const q of QUESTIONS) {
    expect(q.choices).toHaveLength(4);
    expect(q.correct).toBeGreaterThanOrEqual(0);
    expect(q.correct).toBeLessThan(4);
  }
});
