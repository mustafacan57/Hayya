import { ReligiousDay } from './religiousDays';

// Dini günleri takvime aktarma: iCalendar (RFC 5545) ve Google Takvim bağlantısı.
// Etkinlikler tüm gün; kandiller için hatırlatma akşamüstü, diğerleri için sabah.

const NOTE = "Tarih Aladhan'ın Hicri takviminden hesaplandı; Diyanet takviminden 1 gün sapabilir.";

const compact = (date: string) => date.replace(/-/g, '');

function nextDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, '0')}${String(t.getUTCDate()).padStart(2, '0')}`;
}

function slug(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâî]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[c] ?? c)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function dayDescription(d: ReligiousDay): string {
  const what = d.night ? 'Gecesi bu akşam, akşam namazıyla başlar.' : d.type === 'bayram' ? 'Bayramınız mübarek olsun.' : '';
  return [what, NOTE, 'Hayya'].filter(Boolean).join('\n');
}

/** RFC 5545 metin kaçışı. */
function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** RFC 5545: satırlar 75 baytı geçmez, devam satırı boşlukla başlar (UTF-8 karakterler bölünmez). */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + n > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function stamp(now: number): string {
  return new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function eventUid(d: ReligiousDay): string {
  return `${compact(d.date)}-${slug(d.name)}@hayya.app`;
}

/** Bir veya daha fazla dini gün için .ics içeriği. Aynı UID'ler tekrar içe aktarılınca takvimde çoğalmaz. */
export function buildIcs(days: ReligiousDay[], now: number, calName = 'Hayya · Dini Günler'): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hayya//Dini Gunler//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(calName)}`,
    'X-WR-TIMEZONE:Europe/Istanbul',
  ];
  for (const d of days) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${eventUid(d)}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compact(d.date)}`,
      `DTEND;VALUE=DATE:${nextDay(d.date)}`,
      `SUMMARY:${esc(d.name)}`,
      `DESCRIPTION:${esc(dayDescription(d))}`,
      `CATEGORIES:${d.type === 'kandil' ? 'Kandil' : d.type === 'bayram' ? 'Bayram' : 'Dini gün'}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(d.name)}`,
      // Tüm gün etkinlikte başlangıç gece yarısı: kandil için 17:00, diğerleri için 09:00
      `TRIGGER:${d.night ? 'PT17H' : 'PT9H'}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Google Takvim'de tek etkinlik ekleme sayfası. */
export function googleCalendarUrl(d: ReligiousDay): string {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: d.name,
    dates: `${compact(d.date)}/${nextDay(d.date)}`,
    details: dayDescription(d),
    ctz: 'Europe/Istanbul',
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function icsFileName(days: ReligiousDay[]): string {
  return days.length === 1 ? `hayya-${slug(days[0].name)}-${days[0].date}.ics` : 'hayya-dini-gunler.ics';
}
