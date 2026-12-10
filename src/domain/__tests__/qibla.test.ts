import { Coordinates, Qibla } from 'adhan';
import { distanceToKaabaKm, qiblaBearing } from '../qibla';

test('kıble açısı adhan kütüphanesiyle uyumlu', () => {
  for (const [lat, lng] of [[41.0082, 28.9784], [39.93, 32.86], [38.42, 27.14], [51.5, -0.12]]) {
    expect(qiblaBearing(lat, lng)).toBeCloseTo(Qibla(new Coordinates(lat, lng)), 1);
  }
  const km = distanceToKaabaKm(41.0082, 28.9784);
  expect(km).toBeGreaterThan(2350);
  expect(km).toBeLessThan(2450);
});
