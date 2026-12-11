import { toMinutes } from './time';
import { DayTimes } from './types';

/**
 * Sabah alarmı. Kullanıcı bir saat seçer (örn. 07:30). "Vakitle kaydır" açıksa seçtiği an ile o günün
 * imsakı arasındaki fark saklanır ve her gün imsaka göre uygulanır: imsak 1 dk ilerleyince alarm da 1 dk ilerler.
 */
export interface FajrAlarmPrefs {
  enabled: boolean;
  /** Kullanıcının seçtiği saat, "HH:MM". */
  time: string;
  /** Seçildiği gün imsaktan kaç dakika sonra (eksi = önce). Vakitle kaydırma bununla yapılır. */
  offsetMin: number;
  follow: boolean;
}

export const DEFAULT_FAJR_ALARM: FajrAlarmPrefs = { enabled: false, time: '06:30', offsetMin: 30, follow: true };

const MIN = 60_000;

function atClock(day: DayTimes, hm: string): number {
  const [y, m, d] = day.date.split('-').map(Number);
  const mins = toMinutes(hm);
  return new Date(y, m - 1, d, Math.floor(mins / 60), mins % 60).getTime();
}

/** Seçilen saat için o günün imsakına göre fark (dakika). */
export function offsetFor(day: DayTimes, hm: string): number {
  return Math.round((atClock(day, hm) - day.imsak) / MIN);
}

/** Bir gün için alarm anı. */
export function alarmAt(day: DayTimes, p: FajrAlarmPrefs): number {
  return p.follow ? day.imsak + p.offsetMin * MIN : atClock(day, p.time);
}

export interface PlannedAlarm {
  id: string;
  at: number;
  day: string;
  /** Alarm güneş doğduktan sonraya düşüyorsa sabah namazı vakti çıkmış olur. */
  afterSunrise: boolean;
}

/** Önümüzdeki günlerin alarmları (en fazla `max`). Mazeret modunda alarm kurulmaz. */
export function planFajrAlarms(days: DayTimes[], p: FajrAlarmPrefs, now: number, excusedMode: boolean, max = 7): PlannedAlarm[] {
  if (!p.enabled || excusedMode) return [];
  const out: PlannedAlarm[] = [];
  for (const d of days) {
    const at = alarmAt(d, p);
    if (at <= now) continue;
    out.push({ id: `alarm:${d.date}`, at, day: d.date, afterSunrise: at >= d.sunrise });
    if (out.length >= max) break;
  }
  return out;
}
