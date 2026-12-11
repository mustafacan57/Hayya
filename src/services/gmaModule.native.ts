// iOS/Android: AdMob yerel modülü. Expo Go'da modül yoksa null döner.
export type GMA = typeof import('react-native-google-mobile-ads');
export function loadGma(): GMA | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- yerel modül yoksa uygulama çökmesin
    return require('react-native-google-mobile-ads') as GMA;
  } catch {
    return null;
  }
}
