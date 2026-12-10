import { computeLocal, parseAladhanCalendar } from '../aladhan';
import { hhmm } from '../time';

const sample = {
  code: 200,
  status: 'OK',
  data: [
    {
      timings: { Fajr: '06:39 (+03)', Sunrise: '08:11 (+03)', Dhuhr: '13:02 (+03)', Asr: '15:23 (+03)', Sunset: '17:42 (+03)', Maghrib: '17:42 (+03)', Isha: '19:09 (+03)', Imsak: '06:29 (+03)' },
      date: { readable: '11 Dec 2026', gregorian: { date: '11-12-2026' }, hijri: { date: '01-07-1448', day: '1', month: { number: 7, en: 'Rajab' }, year: '1448' } },
      meta: { method: { id: 13 } },
    },
  ],
};

test('Aladhan cevabı: Fajr İmsak olarak alınır, hicri tarih okunur', () => {
  const [d] = parseAladhanCalendar(sample);
  expect(d.date).toBe('2026-12-11');
  expect(hhmm(d.imsak)).toBe('06:39');
  expect(hhmm(d.isha)).toBe('19:09');
  expect(d.hijri).toEqual({ day: 1, month: 7, year: 1448 });
});

test('yerel hesap sıralı ve makul vakitler üretir', () => {
  const d = computeLocal('2026-12-11', 41.01, 28.98);
  expect(d.imsak).toBeLessThan(d.sunrise);
  expect(d.sunrise).toBeLessThan(d.dhuhr);
  expect(d.dhuhr).toBeLessThan(d.asr);
  expect(d.asr).toBeLessThan(d.maghrib);
  expect(d.maghrib).toBeLessThan(d.isha);
});
