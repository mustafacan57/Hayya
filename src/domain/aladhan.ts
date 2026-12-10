import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';
import { dateKey, parseDateKey } from './time';
import { DayTimes, Hijri } from './types';

/** Aladhan'da Diyanet İşleri Başkanlığı yöntemi. Aladhan bu yöntemi listesinde "experimental" olarak işaretliyor. */
export const DIYANET_METHOD = 13;

export function aladhanCalendarUrl(year: number, month: number, lat: number, lng: number): string {
  return `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${lat}&longitude=${lng}&method=${DIYANET_METHOD}`;
}

interface AladhanDay {
  timings: Record<string, string>;
  date: {
    gregorian: { date: string }; // "DD-MM-YYYY"
    hijri?: { day: string; month: { number: number }; year: string };
  };
}

/** "06:39 (+03)" -> o günün yerel saatinde epoch ms. */
function timeOn(date: Date, raw: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(raw.trim());
  if (!m) throw new Error('Geçersiz vakit: ' + raw);
  const d = new Date(date);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.getTime();
}

/**
 * Aladhan aylık takvim cevabını DayTimes listesine çevirir.
 * Diyanet yönteminde Aladhan'ın "Fajr" alanı Diyanet'in İmsak vaktidir; "Imsak" alanı (Fajr − 10 dk) kullanılmaz.
 * Saatler cihazın saat dilimine göre yorumlanır (kullanıcı seçtiği şehirle aynı saat dilimindeyse doğrudur).
 */
export function parseAladhanCalendar(json: { code: number; data: AladhanDay[] }): DayTimes[] {
  if (json.code !== 200 || !Array.isArray(json.data)) throw new Error('Aladhan cevabı beklenmedik');
  return json.data.map((d) => {
    const [dd, mm, yyyy] = d.date.gregorian.date.split('-').map(Number);
    const base = new Date(yyyy, mm - 1, dd);
    const h = d.date.hijri;
    const hijri: Hijri | null = h ? { day: Number(h.day), month: Number(h.month.number), year: Number(h.year) } : null;
    return {
      date: dateKey(base),
      imsak: timeOn(base, d.timings.Fajr),
      sunrise: timeOn(base, d.timings.Sunrise),
      dhuhr: timeOn(base, d.timings.Dhuhr),
      asr: timeOn(base, d.timings.Asr),
      maghrib: timeOn(base, d.timings.Maghrib),
      isha: timeOn(base, d.timings.Isha),
      hijri,
      source: 'aladhan' as const,
    };
  });
}

/**
 * İnternet yokken yerel hesap (adhan-js "Turkey" yöntemi: sabah 18°, yatsı 17° ve Diyanet'e yakın düzeltmeler).
 * Hicri tarih bu yolla üretilmez.
 */
export function computeLocal(day: string, lat: number, lng: number): DayTimes {
  const params = CalculationMethod.Turkey();
  const t = new PrayerTimes(new Coordinates(lat, lng), parseDateKey(day), params);
  return {
    date: day,
    imsak: t.fajr.getTime(),
    sunrise: t.sunrise.getTime(),
    dhuhr: t.dhuhr.getTime(),
    asr: t.asr.getTime(),
    maghrib: t.maghrib.getTime(),
    isha: t.isha.getTime(),
    hijri: null,
    source: 'adhan-js',
  };
}
