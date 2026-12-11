import { Platform } from 'react-native';
import { GMA, loadGma } from './gmaModule';

// AdMob. Kural (ürün planı): namaz takibiyle ilgili hiçbir ekranda reklam yok. Yalnızca
// marketteki isteğe bağlı ödüllü reklam ve yarışma sonuç ekranındaki tek reklam alanı.
// Kişiselleştirilmiş reklam istenmez, içerik derecesi "G" ile sınırlanır.
// Expo Go ve web'de yerel modül yoktur: reklam özellikleri sessizce kapanır (geliştirme build'i gerekir).

let mod: GMA | null | undefined;

export function gma(): GMA | null {
  if (mod === undefined) mod = loadGma();
  return mod;
}

export const adsAvailable = () => gma() !== null;

let ready: Promise<boolean> | null = null;
export function initAds(): Promise<boolean> {
  const g = gma();
  if (!g) return Promise.resolve(false);
  if (!ready) {
    ready = (async () => {
      const ads = g.default();
      await ads.setRequestConfiguration({ maxAdContentRating: g.MaxAdContentRating.G });
      await ads.initialize();
      return true;
    })().catch(() => false);
  }
  return ready;
}

function unitId(kind: 'rewarded' | 'banner'): string | null {
  const g = gma();
  if (!g) return null;
  const env = kind === 'rewarded'
    ? Platform.select({ ios: process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS, android: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID })
    : Platform.select({ ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS, android: process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID });
  // Gerçek kimlik yoksa ya da geliştirme modundaysa Google'ın test reklamı
  if (__DEV__ || !env) return kind === 'rewarded' ? g.TestIds.REWARDED : g.TestIds.ADAPTIVE_BANNER;
  return env;
}

export const bannerUnitId = () => unitId('banner');

export type RewardOutcome = 'earned' | 'closed' | 'unavailable' | 'error';

/**
 * Ödüllü reklamı yükler ve gösterir. Ödülü sunucu verir: Google, izleme bitince admob-ssv
 * fonksiyonunu userId ve customData (freeze | xp) ile imzalı olarak çağırır.
 */
export async function showRewarded(reward: 'freeze' | 'xp', userId: string | null): Promise<RewardOutcome> {
  const g = gma();
  const id = unitId('rewarded');
  if (!g || !id || !(await initAds())) return 'unavailable';
  const ad = g.RewardedAd.createForAdRequest(id, {
    requestNonPersonalizedAdsOnly: true,
    serverSideVerificationOptions: userId ? { userId, customData: reward } : undefined,
  });
  return new Promise<RewardOutcome>((resolve) => {
    let earned = false;
    let done = false;
    const finish = (r: RewardOutcome) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      unsubs.forEach((u) => u());
      resolve(r);
    };
    const timer = setTimeout(() => finish('error'), 20000);
    const unsubs = [
      ad.addAdEventListener(g.RewardedAdEventType.LOADED, () => {
        clearTimeout(timer);
        ad.show().catch(() => finish('error'));
      }),
      ad.addAdEventListener(g.RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(g.AdEventType.CLOSED, () => finish(earned ? 'earned' : 'closed')),
      ad.addAdEventListener(g.AdEventType.ERROR, () => finish('error')),
    ];
    ad.load();
  });
}
