import { completionStats, computeStats, maxConsecutive } from '../stats';
import { PrayerLog, PRAYERS } from '../types';
import { addDays } from '../time';

const mk = (day: string, status: 'on_time' | 'qada' = 'on_time'): PrayerLog[] =>
  PRAYERS.map((p, i) => ({ id: day + p, prayerDay: day, prayer: p, status, congregation: i === 1, friday: false, markedAt: 0 }));

test('mazeret günü ardışıklığı bozmaz', () => {
  const days = ['a', 'b', 'c', 'd'];
  expect(maxConsecutive(days, (d) => d !== 'c', new Set(['c']))).toBe(3);
  expect(maxConsecutive(days, (d) => d !== 'c', new Set())).toBe(2);
});

test('rozet istatistikleri', () => {
  const start = '2026-12-01';
  const logs = Array.from({ length: 7 }, (_, i) => mk(addDays(start, i))).flat();
  const s = computeStats({
    logs, summaries: {}, excused: new Set(), hijri: {}, today: addDays(start, 7), longestStreak: 7, currentStreak: 7,
    brokenOnce: false, freezesUsed: 0, onboardingDone: true, notificationsConfigured: true, quizzes: [], questionCategory: {},
    quizSeconds: 20, mascotTaps: 0, earlyFajrCount: 0,
  });
  expect(s.maxConsecutiveFajrOnTime).toBe(7);
  expect(s.maxConsecutivePerfectDays).toBe(7);
  expect(s.congregationCount).toBe(7);
  expect(s.completeDays).toBe(7);
  const c = completionStats(logs, new Set(), addDays(start, 7), 7);
  expect(c.rate).toBe(1);
});
