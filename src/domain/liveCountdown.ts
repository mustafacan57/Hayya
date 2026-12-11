import { inQuietHours, NotificationPrefs } from './notificationPlan';
import { Window } from './prayerDay';
import { DayTimes, PRAYERS, PrayerKey } from './types';

/** Vakit çıkmadan bu kadar önce canlı sayaç başlar. */
export const COUNTDOWN_LEAD_MS = 30 * 60 * 1000;

export type CountdownPlan = { show: false } | { show: true; prayer: PrayerKey; prayerDay: string; start: number; end: number };

function wanted(prefs: NotificationPrefs, prayer: PrayerKey, startAt: number): boolean {
  return prefs.liveCountdown && prefs.perPrayer[prayer] && !inQuietHours(startAt, prefs.quietHours);
}

/**
 * Şu an gösterilmesi gereken canlı sayaç: içinde bulunulan vaktin son 30 dakikası ve vakit henüz işaretlenmemişse.
 * Mazeret günü, kapalı ayar, sessiz saat ya da kapalı vakit için gösterilmez.
 */
export function planCountdown(input: {
  prayerDay: string;
  windows: Record<PrayerKey, Window>;
  marked: ReadonlySet<PrayerKey>;
  excused: boolean;
  prefs: NotificationPrefs;
  now: number;
}): CountdownPlan {
  const { windows, marked, excused, prefs, now, prayerDay } = input;
  if (excused) return { show: false };
  for (const p of PRAYERS) {
    const w = windows[p];
    const start = Math.max(w.start, w.end - COUNTDOWN_LEAD_MS);
    if (now >= start && now < w.end && !marked.has(p) && wanted(prefs, p, start)) {
      return { show: true, prayer: p, prayerDay, start, end: w.end };
    }
  }
  return { show: false };
}

export interface Deadline {
  prayer_day: string;
  prayer: PrayerKey;
  ends_at: string;
}

/**
 * Sunucuya gönderilecek yaklaşan vakit bitişleri (uygulama kapalıyken sayacı başlatmak için).
 * Konum gönderilmez, yalnızca bitiş saatleri. Geçmiş ve kullanıcının kapattığı vakitler atlanır.
 */
export function upcomingDeadlines(days: DayTimes[], prefs: NotificationPrefs, now: number, horizonMs = 36 * 3600 * 1000): Deadline[] {
  const out: Deadline[] = [];
  if (!prefs.liveCountdown) return out;
  for (let i = 0; i < days.length - 1; i++) {
    const d = days[i];
    const ends: Record<PrayerKey, number> = { fajr: d.sunrise, dhuhr: d.asr, asr: d.maghrib, maghrib: d.isha, isha: days[i + 1].imsak };
    for (const p of PRAYERS) {
      const end = ends[p];
      const start = end - COUNTDOWN_LEAD_MS;
      if (end <= now || end > now + horizonMs) continue;
      if (!wanted(prefs, p, start)) continue;
      out.push({ prayer_day: d.date, prayer: p, ends_at: new Date(end).toISOString() });
    }
  }
  return out;
}
