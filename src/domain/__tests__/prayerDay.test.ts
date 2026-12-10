import { activePrayer, allowedMark, currentPrayerDay, nextPrayer, prayerWindows } from '../prayerDay';
import { at, mkDay } from './helpers';

const d1 = mkDay('2026-12-11');
const d2 = mkDay('2026-12-12');
const d0 = mkDay('2026-12-10');

test('İmsak öncesi bir önceki namaz gününe aittir', () => {
  expect(currentPrayerDay(at('2026-12-11', 2, 0), d1, d0).date).toBe('2026-12-10');
  expect(currentPrayerDay(at('2026-12-11', 6, 40), d1, d0).date).toBe('2026-12-11');
});

test('yatsı penceresi ertesi İmsak’a kadar sürer', () => {
  const w = prayerWindows(d1, d2);
  expect(w.isha.end).toBe(d2.imsak);
  expect(w.fajr.end).toBe(d1.sunrise);
});

test('vaktinde yalnızca vakit içindeyken, kaza vakit çıkınca ve gün bitmeden', () => {
  const w = prayerWindows(d1, d2);
  expect(allowedMark(w.dhuhr, d2.imsak, at('2026-12-11', 12, 0))).toBeNull();
  expect(allowedMark(w.dhuhr, d2.imsak, at('2026-12-11', 14, 0))).toBe('on_time');
  expect(allowedMark(w.fajr, d2.imsak, at('2026-12-11', 14, 0))).toBe('qada');
  expect(allowedMark(w.fajr, d2.imsak, at('2026-12-12', 7, 0))).toBeNull();
});

test('sıradaki ve içinde olunan vakit', () => {
  const w = prayerWindows(d1, d2);
  expect(nextPrayer(w, at('2026-12-11', 14, 10))).toEqual({ prayer: 'asr', at: d1.asr });
  expect(activePrayer(w, at('2026-12-11', 9, 0))).toBeNull(); // Güneş–Öğle arası
  expect(activePrayer(w, at('2026-12-11', 23, 0))).toBe('isha');
  expect(nextPrayer(w, at('2026-12-11', 23, 0))).toBeNull();
});
