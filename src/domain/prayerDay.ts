import { DayTimes, PrayerKey, PRAYERS } from './types';

export interface Window {
  start: number;
  end: number;
}

/**
 * Namaz günü = İmsak'tan ertesi İmsak'a kadar.
 * Sabah: İmsak → Güneş, Öğle: Öğle → İkindi, İkindi: İkindi → Akşam,
 * Akşam: Akşam → Yatsı, Yatsı: Yatsı → ertesi İmsak.
 */
export function prayerWindows(day: DayTimes, next: DayTimes): Record<PrayerKey, Window> {
  return {
    fajr: { start: day.imsak, end: day.sunrise },
    dhuhr: { start: day.dhuhr, end: day.asr },
    asr: { start: day.asr, end: day.maghrib },
    maghrib: { start: day.maghrib, end: day.isha },
    isha: { start: day.isha, end: next.imsak },
  };
}

/** now anının hangi namaz gününe ait olduğu: İmsak'tan önceyse bir önceki gün. */
export function currentPrayerDay(now: number, today: DayTimes, yesterday: DayTimes): DayTimes {
  return now < today.imsak ? yesterday : today;
}

export type SlotState = 'upcoming' | 'current' | 'missed';

export function slotState(w: Window, now: number): SlotState {
  if (now < w.start) return 'upcoming';
  if (now < w.end) return 'current';
  return 'missed';
}

/** Vaktinde işaret yalnızca vakit içindeyken; kaza vakit çıktıktan sonra, namaz günü bitene kadar. */
export function allowedMark(w: Window, dayEnd: number, now: number): 'on_time' | 'qada' | null {
  if (now >= dayEnd) return null;
  const s = slotState(w, now);
  if (s === 'current') return 'on_time';
  if (s === 'missed') return 'qada';
  return null;
}

/** Sıradaki vakit (Güneş dahil değil). Hepsi girdiyse null. */
export function nextPrayer(
  windows: Record<PrayerKey, Window>,
  now: number,
): { prayer: PrayerKey; at: number } | null {
  for (const p of PRAYERS) {
    if (windows[p].start > now) return { prayer: p, at: windows[p].start };
  }
  return null;
}

/** Şu an içinde olunan vakit (Güneş–Öğle arası gibi boşluklarda null). */
export function activePrayer(windows: Record<PrayerKey, Window>, now: number): PrayerKey | null {
  for (const p of PRAYERS) {
    if (slotState(windows[p], now) === 'current') return p;
  }
  return null;
}
