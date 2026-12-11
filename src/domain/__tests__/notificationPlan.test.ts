import { PRAYER_TEXTS } from '../../content/notificationTexts';
import { inQuietHours, NotificationPrefs, planNotifications } from '../notificationPlan';
import { at, mkDay } from './helpers';

const prefs: NotificationPrefs = {
  enabled: true,
  intensity: 'normal',
  humor: true,
  quietHours: null,
  perPrayer: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  quizReminder: false, liveCountdown: true,
};
const days = [mkDay('2026-12-11'), mkDay('2026-12-12'), mkDay('2026-12-13')];
const base = { now: at('2026-12-11', 5, 0), days, prefs, excusedMode: false, marked: new Set<string>(), streak: 12, humorHistory: {}, humorAssignments: {} };

test('normal yoğunluk: günde en fazla 1 komik bildirim', () => {
  const { items } = planNotifications(base);
  const humorDay1 = items.filter((i) => i.kind === 'humor' && i.day === '2026-12-11');
  expect(humorDay1).toHaveLength(1);
  expect(items.filter((i) => i.kind === 'entry' && i.day === '2026-12-11')).toHaveLength(5);
});

test('sakin yoğunluk ve espri kapalıyken komik yok', () => {
  expect(planNotifications({ ...base, prefs: { ...prefs, intensity: 'calm' } }).items.some((i) => i.kind === 'humor')).toBe(false);
  expect(planNotifications({ ...base, prefs: { ...prefs, humor: false } }).items.some((i) => i.kind === 'humor')).toBe(false);
});

test('mazeret modunda namaz bildirimi yok', () => {
  const { items } = planNotifications({ ...base, excusedMode: true });
  expect(items.filter((i) => i.prayer)).toHaveLength(0);
});

test('işaretlenen vakit için son 30 dk ve komik gitmez', () => {
  const { items } = planNotifications({ ...base, marked: new Set(['2026-12-11:isha']) });
  expect(items.find((i) => i.id === 'last30:2026-12-11:isha')).toBeUndefined();
  expect(items.find((i) => i.id === 'humor:2026-12-11:isha')).toBeUndefined();
  expect(items.find((i) => i.id === 'entry:2026-12-11:isha')).toBeDefined();
});

test('Miraç Kandili’ne denk gelen günde komik bildirim yok', () => {
  const kandil = [mkDay('2026-12-11', { day: 26, month: 7, year: 1448 }), mkDay('2026-12-12'), mkDay('2026-12-13')];
  const { items } = planNotifications({ ...base, days: kandil, prefs: { ...prefs, intensity: 'insistent' } });
  expect(items.filter((i) => i.kind === 'humor' && i.day === '2026-12-11')).toHaveLength(0);
});

test('sessiz saatlerde bildirim yok; yatsı son çağrısı sessiz saatten 30 dk önce', () => {
  const quiet = { start: '23:00', end: '07:00' };
  expect(inQuietHours(at('2026-12-11', 23, 30), quiet)).toBe(true);
  expect(inQuietHours(at('2026-12-11', 6, 59), quiet)).toBe(true);
  expect(inQuietHours(at('2026-12-11', 7, 0), quiet)).toBe(false);
  const { items } = planNotifications({ ...base, prefs: { ...prefs, quietHours: quiet } });
  expect(items.every((i) => !inQuietHours(i.at, quiet))).toBe(true);
  expect(items.find((i) => i.id === 'last30:2026-12-11:isha')?.at).toBe(at('2026-12-11', 22, 30));
});

test('komik metin 14 gün içinde tekrar etmez ve {seri} doldurulur', () => {
  const history: Record<string, string> = {};
  for (let k = 0; k < 9; k++) history[`isha:${k}`] = '2026-12-01';
  const { items } = planNotifications({ ...base, humorHistory: history });
  const h = items.find((i) => i.kind === 'humor' && i.day === '2026-12-11')!;
  expect(h.textKey).toBe('isha:9');
  expect(h.title).not.toContain('{seri');
  expect(h.body).not.toContain('{seri');
  expect(PRAYER_TEXTS.isha.humor).toHaveLength(10);
});

test('metin uzunluk sınırları: başlık 40, metin 110', () => {
  for (const p of Object.values(PRAYER_TEXTS)) {
    for (const t of [...p.entry, ...p.last30, ...p.humor]) {
      expect(t.title.length).toBeLessThanOrEqual(40);
      expect(t.body.length).toBeLessThanOrEqual(110);
    }
  }
});
