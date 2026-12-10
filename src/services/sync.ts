import { File } from 'expo-file-system';
import { kvGet, kvSet } from '../data/db';
import { proofFile, settleMosqueCheckin } from '../data/proofs';
import * as repo from '../data/repo';
import { Settings } from '../state/settings';
import { registerPushToken } from './notifications';
import { ensureSession, supabase } from './supabase';

/** Sunucunun döndüğü güncel durum (puan ve seri sunucuda hesaplanır, cihaz iyimser gösterir). */
export interface ServerState {
  xp_total: number;
  level: number;
  streak: { current: number; longest: number; last_counted_day: string | null; freezes_owned: number };
  server_time: string;
  synced_at: number;
}

export const PROOF_KIND = 'proof_photo.upload';
const MAX_ATTEMPTS = 8;

let running: Promise<SyncReport> | null = null;

export interface SyncReport {
  ok: boolean;
  sent: number;
  rejected: number;
  error?: string;
}

/** Outbox'ı sunucuya gönderir. Aynı anda tek senkron çalışır; hata olursa işler kuyrukta kalır. */
export function syncNow(clientToday: string, settings?: Settings): Promise<SyncReport> {
  if (!supabase) return Promise.resolve({ ok: false, sent: 0, rejected: 0, error: 'disabled' });
  if (!running) {
    running = doSync(clientToday, settings).finally(() => {
      running = null;
    });
  }
  return running;
}

/** Saf yardımcı: sunucunun işlem sonucunu sınıflandırır (test edilir). */
export function classifyResult(res: string): 'done' | 'retry' {
  return res.startsWith('error:') ? 'retry' : 'done';
}

async function doSync(clientToday: string, settings?: Settings): Promise<SyncReport> {
  const sb = supabase!;
  try {
    await ensureSession();
  } catch (e) {
    return { ok: false, sent: 0, rejected: 0, error: String(e) };
  }
  if (settings) await pushProfileAndConsents(settings).catch(() => {});
  if ((await kvGet('server.pushDay', '')) !== clientToday) {
    await registerPushToken().then(() => kvSet('server.pushDay', clientToday)).catch(() => {});
  }

  const rows = await repo.outboxPeek(300);
  const ops = rows.filter((r) => r.kind !== PROOF_KIND);
  const proofs = rows.filter((r) => r.kind === PROOF_KIND);
  let rejected = 0;

  // Boş olsa da çağrılır: biten günler sunucuda kapanır, ortak seri güncellenir.
  const { data, error } = await sb.rpc('sync_push', {
    p_ops: ops.map((r) => ({ kind: r.kind, payload: JSON.parse(r.payload) })),
    p_client_today: clientToday,
  });
  if (error) return { ok: false, sent: 0, rejected: 0, error: error.message };

  const results: string[] = data.results ?? [];
  const done: number[] = [];
  const retry: number[] = [];
  for (let i = 0; i < ops.length; i++) {
    const r = ops[i];
    const res = results[i] ?? 'error:missing';
    if (res.startsWith('rejected:')) rejected++;
    if (r.kind === 'mosque_checkin.verify' && res.startsWith('ok:')) {
      await settleMosqueCheckin(JSON.parse(r.payload).id, res === 'ok:true');
    }
    if (classifyResult(res) === 'done' || r.attempts + 1 >= MAX_ATTEMPTS) done.push(r.id);
    else retry.push(r.id);
  }
  await repo.outboxRemove(done);
  await repo.outboxBump(retry);

  for (const r of proofs) {
    const outcome = await uploadProof(JSON.parse(r.payload)).catch(() => 'retry' as const);
    if (outcome === 'done' || r.attempts + 1 >= 3) await repo.outboxRemove([r.id]);
    else await repo.outboxBump([r.id]);
  }

  const state: ServerState = { ...data, synced_at: Date.now() };
  await kvSet('server.state', state);
  return { ok: true, sent: ops.length, rejected };
}

export function getServerState(): Promise<ServerState | null> {
  return kvGet<ServerState | null>('server.state', null);
}

/** Seccade fotoğrafı: kanıtı açık her ortak seri için sunucuda kayıt açılır, dosya yüklenir. */
async function uploadProof(p: { id: string; prayer_day: string; prayer: string }): Promise<'done' | 'retry'> {
  const sb = supabase!;
  const local = await proofFile(p.id);
  if (!local) return 'done'; // fotoğraf silinmiş
  const { data: groups, error } = await sb.rpc('my_friend_streaks', { p_client_today: p.prayer_day });
  if (error) return 'retry';
  const targets = (groups as GroupRow[]).filter((g) => g.my_status === 'active' && g.proof_active);
  if (!targets.length) return 'done';
  const bytes = await new File(local.uri).arrayBuffer();
  for (const g of targets) {
    // Her grup için ayrı kimlik: aynı fotoğraf bir grubun yolunda durur
    const id = targets.length === 1 ? p.id : await uuidFor(p.id, g.id);
    const { data: created, error: cErr } = await sb.rpc('create_proof', { p_id: id, p_streak: g.id, p_day: p.prayer_day, p_prayer: p.prayer });
    if (cErr) return 'retry';
    if (!created.ok) continue; // pencere geçti, kaza, vb.: yüklenmez
    const { error: upErr } = await sb.storage.from('proofs').upload(created.storage_path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (upErr) return 'retry';
    await sb.rpc('mark_proof_uploaded', { p_id: id });
  }
  return 'done';
}

async function uuidFor(base: string, group: string): Promise<string> {
  const { digestStringAsync, CryptoDigestAlgorithm } = await import('expo-crypto');
  const h = await digestStringAsync(CryptoDigestAlgorithm.SHA256, base + group);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

interface GroupRow {
  id: string;
  my_status: string;
  proof_active: boolean;
}

/** Profil adı ve KVKK rızaları sunucuya; yalnızca değiştiğinde gönderilir. */
async function pushProfileAndConsents(settings: Settings): Promise<void> {
  const sb = supabase!;
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return;
  const sig = JSON.stringify([settings.profile.nickname, settings.profile.username, settings.profile.gender, settings.place?.label]);
  if ((await kvGet('server.profileSig', '')) !== sig) {
    const patch: Record<string, unknown> = {
      display_name: settings.profile.nickname || 'Hayya kullanıcısı',
      gender: settings.profile.gender,
      city: settings.place?.label ?? null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Europe/Istanbul',
    };
    if (/^[a-z0-9._]{3,20}$/.test(settings.profile.username)) patch.username = settings.profile.username;
    const { error } = await sb.from('profiles').update(patch).eq('id', u.user.id);
    if (!error) await kvSet('server.profileSig', sig);
  }
  const psig = JSON.stringify([settings.privacy.statsVisibility, settings.privacy.starsOptIn]);
  if ((await kvGet('server.privacySig', '')) !== psig) {
    const { error } = await sb.from('privacy_settings')
      .update({ stats_visibility: settings.privacy.statsVisibility, stars_opt_in: settings.privacy.starsOptIn })
      .eq('user_id', u.user.id);
    if (!error) await kvSet('server.privacySig', psig);
  }
  const sent = await kvGet<number>('server.consentsSent', 0);
  const fresh = settings.consents.slice(sent);
  if (fresh.length) {
    const { error } = await sb.from('consents').insert(
      fresh.map((c) => ({ user_id: u.user!.id, consent_type: c.type, version: c.version, granted: c.granted })),
    );
    if (!error) await kvSet('server.consentsSent', settings.consents.length);
  }
}
