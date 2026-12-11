import { mosqueSearchUrl } from '../mosqueMaps';

test('harita bağlantıları konumla ve konumsuz', () => {
  const at = { lat: 41.0082, lng: 28.97839 };
  expect(mosqueSearchUrl('ios', at)).toBe('https://maps.apple.com/?q=cami&sll=41.00820,28.97839&z=16');
  expect(mosqueSearchUrl('android', at)).toBe('geo:41.00820,28.97839?q=cami');
  expect(mosqueSearchUrl('web', at)).toBe('https://www.google.com/maps/search/cami/@41.00820,28.97839,16z');
  expect(mosqueSearchUrl('ios', null)).toBe('https://maps.apple.com/?q=cami');
  expect(mosqueSearchUrl('web', null)).toBe('https://www.google.com/maps/search/cami');
});
