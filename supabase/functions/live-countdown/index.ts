// Uygulama kapalıyken canlı sayacı (iPhone Live Activity) APNs push-to-start ile başlatır.
// Supabase Cron dakikada bir çağırır (README > Zamanlanmış işler). x-cron-secret ile korunur.
// Gerekli gizli değerler: APNS_KEY_P8 (Apple .p8 içeriği), APNS_KEY_ID, APNS_TEAM_ID,
// APNS_BUNDLE_ID (app.hayya.mobile), APNS_ENV (production | sandbox).
import { createClient } from 'npm:@supabase/supabase-js@2';

const NAMES: Record<string, string> = { fajr: 'Sabah', dhuhr: 'Öğle', asr: 'İkindi', maghrib: 'Akşam', isha: 'Yatsı' };
const LEAD_MS = 30 * 60 * 1000;

const b64url = (buf: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof buf === 'string' ? new TextEncoder().encode(buf) : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function apnsJwt(p8: string, keyId: string, teamId: string): Promise<string> {
  const pem = p8.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const body = b64url(JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) }));
  // WebCrypto ECDSA imzası zaten JWT'nin istediği ham r||s biçimindedir.
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(sig)}`;
}

/** Saf yardımcı: push-to-start gövdesi. expo-widgets'ın LiveActivityAttributes yapısıyla aynı olmalı. */
export function startPayload(row: { prayer: string; ends_at: string; logo: string | null }, nowMs: number) {
  const end = new Date(row.ends_at).getTime();
  const name = NAMES[row.prayer] ?? 'Vakit';
  const props = { prayerName: name, start: end - LEAD_MS, end, logo: row.logo };
  return {
    aps: {
      timestamp: Math.floor(nowMs / 1000),
      event: 'start',
      'attributes-type': 'LiveActivityAttributes',
      attributes: { url: 'hayya://' },
      'content-state': { name: 'VakitSayaci', props: JSON.stringify(props) },
      'stale-date': Math.floor(end / 1000),
      'dismissal-date': Math.floor(end / 1000) + 15 * 60,
      alert: { title: `${name} vakti çıkıyor`, body: 'Kıldıysan işaretle, serin büyüsün.' },
    },
  };
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });
  const p8 = Deno.env.get('APNS_KEY_P8');
  const keyId = Deno.env.get('APNS_KEY_ID');
  const teamId = Deno.env.get('APNS_TEAM_ID');
  const bundle = Deno.env.get('APNS_BUNDLE_ID') ?? 'app.hayya.mobile';
  if (!p8 || !keyId || !teamId) return Response.json({ skipped: 'apns not configured' });
  const host = Deno.env.get('APNS_ENV') === 'sandbox' ? 'api.sandbox.push.apple.com' : 'api.push.apple.com';

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await admin.rpc('due_live_countdowns', { p_limit: 500 });
  if (error) return new Response(error.message, { status: 500 });
  const rows = (data ?? []) as { user_id: string; prayer_day: string; prayer: string; ends_at: string; token: string; logo: string | null }[];
  if (!rows.length) return Response.json({ sent: 0 });

  const jwt = await apnsJwt(p8, keyId, teamId);
  const sent: { user_id: string; prayer_day: string; prayer: string }[] = [];
  const bad: string[] = [];
  const now = Date.now();
  await Promise.all(
    rows.map(async (r) => {
      const res = await fetch(`https://${host}/3/device/${r.token}`, {
        method: 'POST',
        headers: {
          authorization: `bearer ${jwt}`,
          'apns-push-type': 'liveactivity',
          'apns-topic': `${bundle}.push-type.liveactivity`,
          'apns-priority': '10',
          'apns-expiration': String(Math.floor(new Date(r.ends_at).getTime() / 1000)),
        },
        body: JSON.stringify(startPayload(r, now)),
      }).catch(() => null);
      if (res?.ok) sent.push({ user_id: r.user_id, prayer_day: r.prayer_day, prayer: r.prayer });
      else if (res && (res.status === 410 || res.status === 400)) {
        const reason = (await res.json().catch(() => ({})))?.reason;
        if (res.status === 410 || reason === 'BadDeviceToken') bad.push(r.token);
        // Bozuk jetonda aynı satırı her dakika tekrar denememek için gönderildi say.
        sent.push({ user_id: r.user_id, prayer_day: r.prayer_day, prayer: r.prayer });
      }
    }),
  );
  const { error: markError } = await admin.rpc('mark_live_countdowns_sent', { p_rows: sent, p_bad_tokens: bad });
  if (markError) return new Response(markError.message, { status: 500 });
  return Response.json({ due: rows.length, sent: sent.length, badTokens: bad.length });
});
