import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { addPushToStartTokenListener, widgetsDirectory } from 'expo-widgets';
import { kvGet, kvSet } from '../data/db';
import { CountdownPlan, Deadline } from '../domain/liveCountdown';
import { PRAYER_NAMES } from '../domain/types';
import { VakitSayaci, VakitSayaciProps } from '../widgets/VakitSayaci';

/**
 * iPhone canlı sayacı (Live Activity): vakit çıkmadan önceki son 30 dakika, işaretlenmemişse.
 * Uygulama açıkken burada başlatılır/kapatılır. Uygulama kapalıyken sunucu push-to-start ile başlatır
 * (supabase/functions/live-countdown); uygulama açılınca durum burada düzeltilir.
 */
export const liveCountdownSupported = true;
const LINK = 'hayya://';

let logoUri: string | null | undefined;
async function logo(): Promise<string | null> {
  if (logoUri !== undefined) return logoUri;
  try {
    if (!widgetsDirectory) return (logoUri = null);
    const dest = new File(new Directory(widgetsDirectory), 'amblem-yuvarlak.png');
    if (!dest.exists) {
      const [asset] = await Asset.loadAsync(require('../../assets/amblem-yuvarlak.png'));
      if (!asset.localUri) return (logoUri = null);
      new File(asset.localUri).copy(dest);
    }
    logoUri = dest.uri;
  } catch {
    logoUri = null;
  }
  return logoUri;
}

export async function applyCountdown(plan: CountdownPlan): Promise<void> {
  try {
    const running = VakitSayaci.getInstances();
    if (!plan.show) {
      await Promise.all(running.map((a) => a.end('immediate')));
      return;
    }
    const props: VakitSayaciProps = { prayerName: PRAYER_NAMES[plan.prayer], start: plan.start, end: plan.end, logo: await logo() };
    const key = `${plan.prayerDay}:${plan.prayer}`;
    const shownKey = await kvGet<string>('live.key', '');
    // Aynı vakit için açık bir sayaç varsa güncelle, yoksa (ya da başka vakte aitse) yenisini başlat.
    if (running.length && shownKey === key) {
      await running[0].update(props, new Date(plan.end));
      await Promise.all(running.slice(1).map((a) => a.end('immediate')));
      return;
    }
    await Promise.all(running.map((a) => a.end('immediate')));
    VakitSayaci.start(props, LINK, new Date(plan.end));
    await kvSet('live.key', key);
  } catch {
    // Kullanıcı canlı etkinlikleri kapattıysa ya da iOS 16.1 altıysa sessizce geç.
  }
}

let tokenSub: { remove(): void } | null = null;

export async function pushCountdownSchedule(deadlines: Deadline[], enabled: boolean): Promise<void> {
  const { supabase, ensureSession } = await import('./supabase');
  if (!supabase) return;
  if (!tokenSub) {
    tokenSub = addPushToStartTokenListener((e) => {
      kvSet('live.pushToStart', e.activityPushToStartToken).catch(() => {});
    });
  }
  const token = enabled ? await kvGet<string>('live.pushToStart', '') : '';
  const sig = JSON.stringify([token, deadlines]);
  if ((await kvGet<string>('live.sentSig', '')) === sig) return;
  await ensureSession();
  const { error } = await supabase.rpc('set_live_countdown', { p_token: token || null, p_deadlines: enabled && token ? deadlines : [], p_logo: await logo() });
  if (!error) await kvSet('live.sentSig', sig);
}
