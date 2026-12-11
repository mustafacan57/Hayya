// AdMob ödüllü reklam sunucu doğrulaması (Server-Side Verification).
// Google, reklam izlenince bu adrese imzalı bir GET isteği atar; imza Google'ın açık anahtarlarıyla doğrulanır,
// ödülü sunucu verir (grant_ad_reward). İstemci kendine ödül veremez.
// AdMob konsolunda ödüllü reklam biriminin "Server-side verification" adresi bu fonksiyonun URL'si olmalı.
import { createClient } from 'npm:@supabase/supabase-js@2';

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
let keyCache: { at: number; keys: Map<string, CryptoKey> } | null = null;

function b64ToBytes(s: string): Uint8Array {
  const norm = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}

async function keys(): Promise<Map<string, CryptoKey>> {
  if (keyCache && Date.now() - keyCache.at < 24 * 3600 * 1000) return keyCache.keys;
  const res = await fetch(KEYS_URL);
  const json = (await res.json()) as { keys: { keyId: number; base64: string }[] };
  const map = new Map<string, CryptoKey>();
  for (const k of json.keys) {
    const key = await crypto.subtle.importKey('spki', b64ToBytes(k.base64), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    map.set(String(k.keyId), key);
  }
  keyCache = { at: Date.now(), keys: map };
  return map;
}

/** DER kodlu ECDSA imzasını WebCrypto'nun beklediği r||s (64 bayt) biçimine çevirir. */
function derToRaw(der: Uint8Array): Uint8Array {
  let i = 2;
  if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
  const readInt = () => {
    if (der[i] !== 0x02) throw new Error('bad der');
    const len = der[i + 1];
    let v = der.slice(i + 2, i + 2 + len);
    i += 2 + len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  };
  const r = readInt();
  const s = readInt();
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const query = url.search.slice(1);
  const sigAt = query.indexOf('&signature=');
  if (sigAt < 0) return new Response('missing signature', { status: 400 });
  const message = query.slice(0, sigAt);
  const p = url.searchParams;
  const signature = p.get('signature') ?? '';
  const keyId = p.get('key_id') ?? '';
  const userId = p.get('user_id') ?? '';
  const txn = p.get('transaction_id') ?? '';
  const reward = p.get('custom_data') ?? '';

  const key = (await keys()).get(keyId);
  if (!key) return new Response('unknown key', { status: 400 });
  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(b64ToBytes(signature)), new TextEncoder().encode(message),
  );
  if (!ok) return new Response('bad signature', { status: 403 });
  // Google doğrulama testi kullanıcı/işlem olmadan gelebilir: 200 dönmek yeterli
  if (!userId || !txn) return new Response('ok');
  if (reward !== 'freeze' && reward !== 'xp') return new Response('unknown reward', { status: 200 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await admin.rpc('grant_ad_reward', { p_user: userId, p_reward: reward, p_txn: `admob:${txn}` });
  if (error) return new Response(error.message, { status: 500 });
  return Response.json(data);
});
