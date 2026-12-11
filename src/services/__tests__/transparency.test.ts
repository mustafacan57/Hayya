import { formatMoney, monthLabel } from '../transparency';

jest.mock('../supabase', () => ({ supabase: null }));

describe('şeffaflık biçimleri', () => {
  it('ay adı Türkçe', () => {
    expect(monthLabel('2027-01-01')).toBe('Ocak 2027');
    expect(monthLabel('2027-12-01')).toBe('Aralık 2027');
  });
  it('para biçimi', () => {
    expect(formatMoney(9600, 'TRY')).toMatch(/9[.,]600/);
  });
});
