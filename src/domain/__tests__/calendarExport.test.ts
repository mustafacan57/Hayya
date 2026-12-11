import { buildIcs, eventUid, googleCalendarUrl, icsFileName } from '../calendarExport';
import { ReligiousDay } from '../religiousDays';

const days: ReligiousDay[] = [
  { date: '2027-01-14', name: 'Regaip Kandili', type: 'kandil', night: true },
  { date: '2027-03-10', name: 'Ramazan Bayramı (1. gün)', type: 'bayram' },
  { date: '2027-12-31', name: 'Hicri Yılbaşı', type: 'hicri' },
];

test('iCal: tüm gün etkinlik, CRLF, kaçış, satır katlama, hatırlatma', () => {
  const ics = buildIcs(days, Date.UTC(2026, 11, 11, 16, 0, 0));
  expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  expect(ics).toContain('DTSTART;VALUE=DATE:20270114\r\nDTEND;VALUE=DATE:20270115');
  expect(ics).toContain('DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101');
  expect(ics).toContain('DTSTAMP:20261211T160000Z');
  expect(ics).toContain('TRIGGER:PT17H');
  expect(ics).toContain('TRIGGER:PT9H');
  // her fiziksel satır en fazla 75 bayt
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  // katlanmış satırlar açılınca açıklama bozulmaz
  const unfolded = ics.replace(/\r\n /g, '');
  expect(unfolded).toContain('Gecesi bu akşam\\, akşam namazıyla başlar.\\nTarih');
  expect(eventUid(days[1])).toBe('20270310-ramazan-bayrami-1-gun@hayya.app');
});

test('Google Takvim bağlantısı ve dosya adı', () => {
  const u = new URL(googleCalendarUrl(days[0]));
  expect(u.hostname).toBe('calendar.google.com');
  expect(u.searchParams.get('dates')).toBe('20270114/20270115');
  expect(u.searchParams.get('text')).toBe('Regaip Kandili');
  expect(icsFileName([days[0]])).toBe('hayya-regaip-kandili-2027-01-14.ics');
  expect(icsFileName(days)).toBe('hayya-dini-gunler.ics');
});
