import { Platform } from 'react-native';
import { kvGet, kvSet } from '../data/db';
import { ensureSession, supabase } from './supabase';

// Premium abonelik (RevenueCat). Reklamsız kullanım + ayda 2 dondurucu.
// Mağaza ödemesi yalnızca abonelik içindir; bağış ASLA uygulama içinde alınmaz.
// Expo Go ve web'de yerel modül yoktur: premium ekranı "geliştirme build'inde" uyarısı gösterir.

type RC = typeof import('react-native-purchases');
let mod: RC | null | undefined;
export const ENTITLEMENT = 'premium';

function rc(): RC | null {
  if (mod !== undefined) return mod;
  if (Platform.OS === 'web') return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- yerel modül yoksa uygulama çökmesin
    mod = require('react-native-purchases') as RC;
  } catch {
    mod = null;
  }
  return mod;
}

const apiKey = () =>
  Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY }) ?? null;

export const purchasesAvailable = () => rc() !== null && !!apiKey();

let configured: Promise<boolean> | null = null;
async function ensureConfigured(): Promise<boolean> {
  const r = rc();
  const key = apiKey();
  if (!r || !key) return false;
  if (!configured) {
    configured = (async () => {
      r.default.configure({ apiKey: key });
      // RevenueCat kullanıcısı = Supabase kullanıcısı; webhook premium'u bu kimliğe yazar
      const uid = await ensureSession().catch(() => null);
      if (uid) await r.default.logIn(uid);
      return true;
    })().catch(() => false);
  }
  return configured;
}

export interface PremiumOffer {
  id: string;
  title: string;
  price: string;
  period: 'monthly' | 'annual' | 'other';
}

export async function premiumOffers(): Promise<PremiumOffer[]> {
  if (!(await ensureConfigured())) return [];
  const offerings = await rc()!.default.getOfferings();
  return (offerings.current?.availablePackages ?? []).map((p) => ({
    id: p.identifier,
    title: p.product.title,
    price: p.product.priceString,
    period: p.packageType === 'MONTHLY' ? 'monthly' : p.packageType === 'ANNUAL' ? 'annual' : 'other',
  }));
}

export async function buyPremium(offerId: string): Promise<boolean> {
  if (!(await ensureConfigured())) return false;
  const r = rc()!.default;
  const offerings = await r.getOfferings();
  const pkg = offerings.current?.availablePackages.find((p) => p.identifier === offerId);
  if (!pkg) return false;
  const { customerInfo } = await r.purchasePackage(pkg);
  const on = !!customerInfo.entitlements.active[ENTITLEMENT];
  await kvSet('premium', on);
  return on;
}

export async function restorePremium(): Promise<boolean> {
  if (!(await ensureConfigured())) return false;
  const info = await rc()!.default.restorePurchases();
  const on = !!info.entitlements.active[ENTITLEMENT];
  await kvSet('premium', on);
  return on;
}

/** Premium mu? Önce mağaza (RevenueCat), yoksa sunucu kaydı, en son cihazdaki son bilinen değer. */
export async function refreshPremium(): Promise<boolean> {
  try {
    if (await ensureConfigured()) {
      const info = await rc()!.default.getCustomerInfo();
      const on = !!info.entitlements.active[ENTITLEMENT];
      await kvSet('premium', on);
      return on;
    }
    if (supabase) {
      await ensureSession();
      const { data } = await supabase.rpc('my_entitlements');
      if (data) {
        await kvSet('premium', !!data.premium);
        return !!data.premium;
      }
    }
  } catch {
    // çevrimdışı: son bilinen değer
  }
  return kvGet<boolean>('premium', false);
}

export const isPremiumCached = () => kvGet<boolean>('premium', false);
