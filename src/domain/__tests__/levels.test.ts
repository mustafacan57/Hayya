import { levelFromXp, levelTitle, xpForLevel } from '../levels';

test('seviye eşikleri planla aynı', () => {
  expect([1, 2, 3, 4, 5, 10, 15, 20].map(xpForLevel)).toEqual([0, 150, 450, 900, 1500, 6750, 15750, 28500]);
  expect(levelFromXp(0)).toBe(1);
  expect(levelFromXp(149)).toBe(1);
  expect(levelFromXp(150)).toBe(2);
  expect(levelFromXp(1840)).toBe(5);
  expect(levelTitle(8)).toBe('Mum');
  expect(levelTitle(20)).toBe('Yıldız');
});
