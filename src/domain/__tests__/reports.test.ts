import { buildReport, dayMark, periodBounds, reportReminders, reportsDue, shiftPeriod } from '../reports';
import { PrayerKey, PrayerLog, PRAYERS } from '../types';

const log = (day: string, prayer: PrayerKey, status: 'on_time' | 'qada' = 'on_time', congregation = false): PrayerLog =>
  ({ id: `${day}-${prayer}`, prayerDay: day, prayer, status, congregation, markedAt: 0 }) as PrayerLog;
const full = (day: string) => PRAYERS.map((p) => log(day, p));

test('dönem sınırları: hafta Pazartesi–Pazar, ay 1–son gün', () => {
  expect(periodBounds('week', '2026-12-11')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
  expect(periodBounds('month', '2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  expect(shiftPeriod('month', '2026-01-15', -1)).toBe('2025-12-01');
  expect(shiftPeriod('week', '2026-12-11', 1)).toBe('2026-12-14');
  expect(reportsDue('2026-12-13')).toEqual({ week: true, month: false });
  expect(reportsDue('2026-12-31')).toEqual({ week: false, month: true });
  expect(reportsDue('2027-01-31')).toEqual({ week: true, month: true });
});

test('haftalık rapor: eksiksiz, kaçırılan, kaza, donmuş, mazeretli', () => {
  const logs = [
    ...full('2026-12-07'),
    ...full('2026-12-08').slice(0, 4), // 1 eksik (yatsı)
    log('2026-12-09', 'fajr', 'qada'), log('2026-12-09', 'dhuhr'), log('2026-12-09', 'asr'), // 2 eksik
    log('2026-12-10', 'dhuhr', 'on_time', true), // 4 eksik, dondurulmuş
    ...full('2026-12-12'), // bugün tamam
  ];
  const r = buildReport('week', '2026-12-12', {
    summaries: { '2026-12-07': 'perfect', '2026-12-08': 'broken', '2026-12-09': 'broken', '2026-12-10': 'frozen', '2026-12-05': 'perfect' },
    logs, excused: new Set(['2026-12-11']), today: '2026-12-12',
  });
  expect(r.label).toBe('7–13 Aralık');
  expect([r.closedDays, r.completeDays, r.perfectDays]).toEqual([5, 2, 2]);
  expect([r.prayed, r.onTime, r.qada, r.congregation]).toEqual([18, 17, 1, 1]);
  expect([r.missed, r.frozenDays, r.excusedDays]).toEqual([7, 1, 1]);
  expect(r.missedByPrayer.isha).toBe(3);
  expect(r.mostMissed).toBe('isha');
  expect(r.completeRate).toBeCloseTo(0.4);
  expect(r.prevCompleteRate).toBe(1);
});

test('takvim rengi: tamam yeşil, 1 eksik turuncu, fazlası sarı', () => {
  expect(dayMark('perfect', 5, false)).toBe('perfect');
  expect(dayMark('complete', 5, false)).toBe('complete');
  expect(dayMark('broken', 4, false)).toBe('missed1');
  expect(dayMark('broken', 2, false)).toBe('missedMany');
  expect(dayMark('frozen', 4, false)).toBe('missed1');
  expect(dayMark(undefined, 0, false)).toBe('none');
  expect(dayMark('broken', 0, true)).toBe('excused');
});

test('rapor bildirimi: Pazar 21:00 haftalık, ay sonu aylık', () => {
  const now = new Date(2026, 11, 11, 12).getTime();
  const r = reportReminders('2026-12-11', 21, now);
  expect(r.map((x) => `${x.kind}:${x.day}`)).toEqual(['week:2026-12-13', 'week:2026-12-20', 'week:2026-12-27', 'month:2026-12-31']);
  expect(new Date(r[0].at).getHours()).toBe(21);
});
