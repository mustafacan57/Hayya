import { normalizeZikirState, ZikirState } from '../domain/zikir';
import { kvGet, kvSet } from './db';

// Zikirmatik kaydı yalnızca cihazda (kv tablosu). Sunucuya gönderilmez.
const KEY = 'zikir.state';

export async function loadZikir(now: number): Promise<ZikirState> {
  return normalizeZikirState(await kvGet<unknown>(KEY, null), now);
}

export async function saveZikir(s: ZikirState): Promise<void> {
  await kvSet(KEY, s);
}

/**
 * Sık dokunuşta her seferinde diske yazmamak için: en geç `delayMs` sonra son durumu yazar.
 * flush() ekrandan çıkarken ve uygulama arka plana geçerken çağrılır; böylece sayı kaybolmaz.
 */
export function createZikirSaver(delayMs = 400) {
  let pending: ZikirState | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();
  const write = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const s = pending;
    pending = null;
    if (!s) return chain;
    chain = chain.then(() => saveZikir(s)).catch(() => {});
    return chain;
  };
  return {
    schedule(s: ZikirState) {
      pending = s;
      if (!timer) timer = setTimeout(write, delayMs);
    },
    flush: write,
  };
}
