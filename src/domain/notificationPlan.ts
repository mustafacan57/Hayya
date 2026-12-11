import { NotificationText, PRAYER_TEXTS } from '../content/notificationTexts';
import { prayerWindows } from './prayerDay';
import { isNoHumorDay } from './religiousDays';
import { toMinutes } from './time';
import { DayTimes, PRAYERS, PrayerKey } from './types';

export type Intensity = 'calm' | 'normal' | 'insistent';

export interface NotificationPrefs {
  enabled: boolean;
  intensity: Intensity;
  humor: boolean;
  quietHours: { start: string; end: string } | null; // "23:00" - "06:30"
  perPrayer: Record<PrayerKey, boolean>;
  quizReminder: boolean;
  /** iPhone'da vakit çıkmadan son 30 dakikada canlı sayaç (Dynamic Island / kilit ekranı). */
  liveCountdown: boolean;
}

export interface PlannedNotification {
  id: string;
  at: number;
  title: string;
  body: string;
  kind: 'entry' | 'last30' | 'humor' | 'quiz' | 'report';
  day: string;
  prayer?: PrayerKey;
  textKey?: string;
}

export interface PlanInput {
  now: number;
  /** Ardışık namaz günleri ve bir sonraki gün (pencere sonu için). En az 2 eleman. */
  days: DayTimes[];
  prefs: NotificationPrefs;
  excusedMode: boolean;
  /** Bu günler için işaretlenmiş vakitler: `${day}:${prayer}` */
  marked: Set<string>;
  streak: number;
  /** Son 14 günde kullanılan komik metinler: textKey -> gün. Aynı (gün, vakit) için önceki seçim korunur. */
  humorHistory: Record<string, string>;
  /** Önceden seçilmiş komik metin atamaları: `${day}:${prayer}` -> textKey */
  humorAssignments: Record<string, string>;
  quizHour?: number;
  maxCount?: number;
}

const HUMOR_PRIORITY: Record<Intensity, PrayerKey[]> = {
  calm: [],
  normal: ['isha'],
  insistent: ['fajr', 'asr', 'isha'],
};

export function inQuietHours(at: number, quiet: { start: string; end: string } | null): boolean {
  if (!quiet) return false;
  const d = new Date(at);
  const m = d.getHours() * 60 + d.getMinutes();
  const s = toMinutes(quiet.start);
  const e = toMinutes(quiet.end);
  if (s === e) return false;
  return s < e ? m >= s && m < e : m >= s || m < e;
}

function fill(t: NotificationText, streak: number): NotificationText {
  const r = (x: string) => x.replace('{seri+1}', String(streak + 1)).replace('{seri}', String(streak));
  return { title: r(t.title), body: r(t.body) };
}

function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Önümüzdeki namaz günleri için yerel bildirim planı.
 * - Giriş: vakit girince, her zaman nazik.
 * - Son 30 dk: vakit çıkmadan 30 dk önce, işaretlenmemişse. Yatsı için sessiz saat başlangıcından 30 dk önce
 *   (sessiz saat yoksa İmsak'tan 30 dk önce).
 * - Komik (seri): yoğunluğa göre günde 0/1/3, vakit penceresinin ortasında, işaretlenmemişse.
 * - Mazeret modunda namaz bildirimi yok. Miraç Kandili'ne denk gelen günlerde komik bildirim yok.
 * - iOS'un bekleyen bildirim sınırı yüzünden en fazla maxCount (varsayılan 48) bildirim.
 */
export function planNotifications(input: PlanInput): { items: PlannedNotification[]; assignments: Record<string, string> } {
  const { days, prefs } = input;
  const items: PlannedNotification[] = [];
  const assignments: Record<string, string> = {};
  if (!prefs.enabled) return { items, assignments };

  const usedRecently = new Set(Object.keys(input.humorHistory));

  for (let i = 0; i < days.length - 1; i++) {
    const day = days[i];
    const w = prayerWindows(day, days[i + 1]);

    if (prefs.quizReminder) {
      const d = new Date(day.imsak);
      d.setHours(input.quizHour ?? 10, 0, 0, 0);
      items.push({ id: `quiz:${day.date}`, at: d.getTime(), title: 'Günün yarışması başladı', body: 'Bugünün 7 sorusu hazır. Arkadaşların seni geçmeden oyna!', kind: 'quiz', day: day.date });
    }

    if (input.excusedMode) continue;

    const humorAllowed = prefs.humor && !isNoHumorDay(day.hijri);
    const humorPrayers = humorAllowed ? HUMOR_PRIORITY[prefs.intensity] : [];

    PRAYERS.forEach((p, pi) => {
      if (!prefs.perPrayer[p]) return;
      const key = `${day.date}:${p}`;
      const done = input.marked.has(key);
      const texts = PRAYER_TEXTS[p];
      const n = dayNumber(day.date);

      const entry = texts.entry[n % texts.entry.length];
      items.push({ id: `entry:${key}`, at: w[p].start, ...entry, kind: 'entry', day: day.date, prayer: p });

      if (done) return;

      let lastAt = w[p].end - 30 * 60000;
      if (p === 'isha' && prefs.quietHours) {
        const q = new Date(w[p].start);
        const [h, m] = prefs.quietHours.start.split(':').map(Number);
        q.setHours(h, m, 0, 0);
        if (q.getTime() < w[p].start) q.setDate(q.getDate() + 1);
        lastAt = Math.min(lastAt, q.getTime() - 30 * 60000);
      }
      if (lastAt > w[p].start) {
        const t = texts.last30[(n + pi) % texts.last30.length];
        items.push({ id: `last30:${key}`, at: lastAt, ...t, kind: 'last30', day: day.date, prayer: p });
      }

      if (humorPrayers.includes(p)) {
        let textKey = input.humorAssignments[key];
        if (!textKey) {
          const start = (n * 3 + pi) % texts.humor.length;
          for (let k = 0; k < texts.humor.length; k++) {
            const idx = (start + k) % texts.humor.length;
            const cand = `${p}:${idx}`;
            if (!usedRecently.has(cand)) {
              textKey = cand;
              break;
            }
          }
          textKey = textKey ?? `${p}:${start}`;
        }
        usedRecently.add(textKey);
        assignments[key] = textKey;
        const idx = Number(textKey.split(':')[1]);
        const at = w[p].start + (w[p].end - w[p].start) * 0.5;
        items.push({ id: `humor:${key}`, at, ...fill(texts.humor[idx], input.streak), kind: 'humor', day: day.date, prayer: p, textKey });
      }
    });
  }

  const filtered = items
    .filter((x) => x.at > input.now && !inQuietHours(x.at, prefs.quietHours))
    .sort((a, b) => a.at - b.at)
    .slice(0, input.maxCount ?? 48);
  return { items: filtered, assignments };
}
