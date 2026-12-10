import { parseDateKey } from './time';
import { Hijri } from './types';

export interface ReligiousDay {
  date: string;
  name: string;
  type: 'kandil' | 'bayram' | 'ramazan' | 'hicri' | 'gun';
  /** Kandiller için: gece bu tarihin akşamından itibaren. */
  night?: boolean;
}

export const HIJRI_MONTHS = [
  'Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir',
  'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce',
];

export function hijriLabel(h: Hijri): string {
  return `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`;
}

/**
 * Hicri tarihlerden dini günleri türetir. Kaynak Aladhan'ın Hicri takvimi olduğu için
 * Diyanet'in resmi takviminden 1 gün sapabilir: yayın öncesi Diyanet takvimiyle kontrol edilmeli.
 * Kandiller, gecesinin başladığı gün (akşam) olarak listelenir.
 */
export function religiousDaysFrom(days: { date: string; hijri: Hijri | null }[]): ReligiousDay[] {
  const out: ReligiousDay[] = [];
  const sorted = days.filter((d) => d.hijri).sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 0; i < sorted.length; i++) {
    const { date, hijri } = sorted[i];
    const h = hijri!;
    const add = (name: string, type: ReligiousDay['type'], night = false) => out.push({ date, name, type, night });
    if (h.month === 1 && h.day === 1) add('Hicri Yılbaşı', 'hicri');
    if (h.month === 1 && h.day === 10) add('Aşure Günü', 'gun');
    if (h.month === 3 && h.day === 11) add('Mevlid Kandili', 'kandil', true);
    if (h.month === 7 && h.day === 1) add('Üç Ayların Başlangıcı', 'gun');
    // Regaip: Recep'in ilk Cuma'sından önceki gece (Perşembe akşamı)
    const next = sorted[i + 1];
    if (parseDateKey(date).getDay() === 4 && next?.hijri && next.hijri.month === 7 && next.hijri.day <= 7) {
      add('Regaip Kandili', 'kandil', true);
    }
    if (h.month === 7 && h.day === 26) add('Miraç Kandili', 'kandil', true);
    if (h.month === 8 && h.day === 14) add('Berat Kandili', 'kandil', true);
    if (h.month === 9 && h.day === 1) add('Ramazan Başlangıcı', 'ramazan');
    if (h.month === 9 && h.day === 26) add('Kadir Gecesi', 'kandil', true);
    if (h.month === 10 && h.day === 1) add('Ramazan Bayramı (1. gün)', 'bayram');
    if (h.month === 12 && h.day === 9) add('Kurban Bayramı Arifesi', 'gun');
    if (h.month === 12 && h.day === 10) add('Kurban Bayramı (1. gün)', 'bayram');
  }
  return out;
}

/**
 * Miraç Kandili'ne denk gelen namaz günlerinde (26 ve 27 Recep) komik bildirim gönderilmez.
 * Hicri takvim kaynağındaki 1 günlük sapma ihtimaline karşı iki gün birden korunur.
 */
export function isNoHumorDay(h: Hijri | null): boolean {
  if (!h) return false;
  return h.month === 7 && (h.day === 25 || h.day === 26 || h.day === 27);
}
