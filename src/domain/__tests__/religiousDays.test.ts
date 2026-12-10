import { religiousDaysFrom } from '../religiousDays';
import { addDays, parseDateKey } from '../time';

test('hicri tarihten kandil ve bayramlar türetilir', () => {
  // 1 Recep'in Salı (2027-01-12 gibi varsayımsal) olduğu bir ay kur
  const start = '2027-01-12';
  const days = Array.from({ length: 30 }, (_, i) => ({ date: addDays(start, i), hijri: { day: i + 1, month: 7, year: 1448 } }));
  const r = religiousDaysFrom(days);
  const names = r.map((d) => d.name);
  expect(names).toContain('Üç Ayların Başlangıcı');
  expect(names).toContain('Miraç Kandili');
  const regaip = r.filter((d) => d.name === 'Regaip Kandili');
  expect(regaip).toHaveLength(1);
  expect(parseDateKey(regaip[0].date).getDay()).toBe(4);
});
