import { QUESTIONS } from '../../content/questions';
import { attemptKey, quizById, quizQuestionIds, QUIZZES } from '../quiz';

test('konu yarışmaları yalnız kendi kategorisinden, günlük olanla aynı anahtarı paylaşmaz', () => {
  const day = '2026-12-11';
  expect(attemptKey(QUIZZES[0], day)).toBe(day);
  for (const qz of QUIZZES.filter((q) => q.kind === 'topic')) {
    const ids = quizQuestionIds(qz, day, QUESTIONS);
    expect(ids.length).toBe(qz.length);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => QUESTIONS.find((q) => q.id === id)!.category === qz.category)).toBe(true);
    expect(attemptKey(qz, day)).toBe(`${qz.id}:${day}`);
  }
  expect(quizQuestionIds(QUIZZES[0], day, QUESTIONS)).toHaveLength(7);
  expect(quizById('yok').id).toBe('gunluk');
});
