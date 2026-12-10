export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerKey = (typeof PRAYERS)[number];

export const PRAYER_NAMES: Record<PrayerKey, string> = {
  fajr: 'Sabah',
  dhuhr: 'Öğle',
  asr: 'İkindi',
  maghrib: 'Akşam',
  isha: 'Yatsı',
};

/** on_time = vaktinde, qada = kaza. Cemaat ayrı bayrak. */
export type MarkStatus = 'on_time' | 'qada';

export interface PrayerLog {
  id: string;
  prayerDay: string; // YYYY-MM-DD (İmsak'ın düştüğü takvim günü)
  prayer: PrayerKey;
  status: MarkStatus;
  congregation: boolean;
  friday: boolean; // Cuma namazı olarak işaretlendi mi
  markedAt: number; // epoch ms
}

export interface Hijri {
  day: number;
  month: number; // 1 = Muharrem ... 9 = Ramazan ... 12 = Zilhicce
  year: number;
}

/** Bir takvim gününün vakitleri (epoch ms). İmsak = Diyanet'in imsak vakti (Aladhan'da Fajr). */
export interface DayTimes {
  date: string; // YYYY-MM-DD
  imsak: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  hijri: Hijri | null;
  source: 'aladhan' | 'adhan-js';
}

export type DayState = 'in_progress' | 'complete' | 'perfect' | 'frozen' | 'excused' | 'broken';
