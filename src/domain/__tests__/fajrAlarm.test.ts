import { alarmAt, offsetFor, planFajrAlarms, FajrAlarmPrefs } from '../fajrAlarm';
import { DayTimes } from '../types';
import { at, mkDay } from './helpers';

const shift = (d: DayTimes, min: number): DayTimes => ({ ...d, imsak: d.imsak + min * 60000 });

test('seçilen saat imsaka göre fark olarak saklanır', () => {
  const d = mkDay('2026-12-11'); // imsak 06:39
  expect(offsetFor(d, '07:30')).toBe(51);
  expect(offsetFor(d, '06:30')).toBe(-9);
});

test('vakitle kaydırma açıkken imsak 2 dk ilerleyince alarm da 2 dk ilerler', () => {
  const d1 = mkDay('2026-12-11');
  const d2 = shift(mkDay('2026-12-12'), 2);
  const p: FajrAlarmPrefs = { enabled: true, time: '07:30', offsetMin: offsetFor(d1, '07:30'), follow: true };
  expect(alarmAt(d1, p)).toBe(at('2026-12-11', 7, 30));
  expect(alarmAt(d2, p)).toBe(at('2026-12-12', 7, 32));
  expect(alarmAt(d2, { ...p, follow: false })).toBe(at('2026-12-12', 7, 30));
});

test('geçmiş alarm atlanır, mazeret modunda alarm kurulmaz, güneş sonrası işaretlenir', () => {
  const days = ['2026-12-11', '2026-12-12', '2026-12-13'].map((x) => mkDay(x));
  const p: FajrAlarmPrefs = { enabled: true, time: '07:30', offsetMin: 51, follow: true };
  const list = planFajrAlarms(days, p, at('2026-12-11', 8, 0), false);
  expect(list.map((a) => a.day)).toEqual(['2026-12-12', '2026-12-13']);
  expect(list[0].afterSunrise).toBe(false);
  expect(planFajrAlarms(days, p, at('2026-12-11', 8, 0), true)).toEqual([]);
  expect(planFajrAlarms(days, { ...p, offsetMin: 120 }, at('2026-12-11', 5, 0), false)[0].afterSunrise).toBe(true);
});
