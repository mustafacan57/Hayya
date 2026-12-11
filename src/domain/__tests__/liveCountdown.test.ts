import { planCountdown, upcomingDeadlines } from '../liveCountdown';
import { NotificationPrefs } from '../notificationPlan';
import { prayerWindows } from '../prayerDay';
import { PrayerKey } from '../types';
import { at, mkDay } from './helpers';

const d1 = mkDay('2026-12-11');
const d2 = mkDay('2026-12-12');
const w = prayerWindows(d1, d2);
const prefs: NotificationPrefs = {
  enabled: true, intensity: 'normal', humor: true, quietHours: null,
  perPrayer: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, quizReminder: true, liveCountdown: true,
};
const base = { prayerDay: d1.date, windows: w, marked: new Set<PrayerKey>(), excused: false, prefs };

test('son 30 dakikada işaretlenmemiş vakit için sayaç gösterilir', () => {
  expect(planCountdown({ ...base, now: at('2026-12-11', 14, 52) })).toEqual({ show: false });
  const p = planCountdown({ ...base, now: at('2026-12-11', 15, 0) });
  expect(p).toEqual({ show: true, prayer: 'dhuhr', prayerDay: '2026-12-11', start: d1.asr - 30 * 60000, end: d1.asr });
  expect(planCountdown({ ...base, now: d1.asr })).toEqual({ show: false });
});

test('kıldım işaretlenince, mazerette ya da ayar kapalıyken gösterilmez', () => {
  const now = at('2026-12-11', 15, 0);
  expect(planCountdown({ ...base, now, marked: new Set<PrayerKey>(['dhuhr']) }).show).toBe(false);
  expect(planCountdown({ ...base, now, excused: true }).show).toBe(false);
  expect(planCountdown({ ...base, now, prefs: { ...prefs, liveCountdown: false } }).show).toBe(false);
  expect(planCountdown({ ...base, now, prefs: { ...prefs, perPrayer: { ...prefs.perPrayer, dhuhr: false } } }).show).toBe(false);
});

test('sabah sayacı sessiz saatte başlamaz', () => {
  const quiet = { ...prefs, quietHours: { start: '23:00', end: '06:00' } };
  const fajrNow = at('2026-12-11', 7, 50);
  expect(planCountdown({ ...base, now: fajrNow }).show).toBe(true);
  expect(planCountdown({ ...base, now: fajrNow, prefs: { ...quiet, quietHours: { start: '07:00', end: '09:00' } } }).show).toBe(false);
});

test('sunucuya yalnızca yaklaşan bitiş saatleri gider', () => {
  const d3 = mkDay('2026-12-13');
  const list = upcomingDeadlines([d1, d2, d3], prefs, at('2026-12-11', 15, 30), 24 * 3600 * 1000);
  expect(list[0]).toEqual({ prayer_day: '2026-12-11', prayer: 'asr', ends_at: new Date(d1.maghrib).toISOString() });
  expect(list.map((x) => x.prayer)).toEqual(['asr', 'maghrib', 'isha', 'fajr', 'dhuhr']);
  expect(upcomingDeadlines([d1, d2], { ...prefs, liveCountdown: false }, at('2026-12-11', 15, 30))).toEqual([]);
});
