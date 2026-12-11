/**
 * En yakın camiye yol tarifi için harita bağlantıları. Koordinat yoksa (konum izni verilmediyse)
 * harita uygulaması "cami" aramasını kendi bildiği konumla açar.
 */
export type MapPlatform = 'ios' | 'android' | 'web';

export interface Coords {
  lat: number;
  lng: number;
}

const fix = (n: number) => n.toFixed(5);

export function mosqueSearchUrl(platform: MapPlatform, at: Coords | null): string {
  if (platform === 'ios') {
    // Apple Haritalar: sll arama merkezini verir, en yakın sonuçlar üstte listelenir
    return at ? `https://maps.apple.com/?q=cami&sll=${fix(at.lat)},${fix(at.lng)}&z=16` : 'https://maps.apple.com/?q=cami';
  }
  if (platform === 'android') {
    // geo: niyeti Google Haritalar dahil yüklü harita uygulamasında açılır
    return at ? `geo:${fix(at.lat)},${fix(at.lng)}?q=cami` : 'geo:0,0?q=cami';
  }
  return at
    ? `https://www.google.com/maps/search/cami/@${fix(at.lat)},${fix(at.lng)},16z`
    : 'https://www.google.com/maps/search/cami';
}

/** Android'de geo: açılamazsa kullanılacak web bağlantısı. */
export function mosqueFallbackUrl(at: Coords | null): string {
  return mosqueSearchUrl('web', at);
}
