import { kvGet, kvSet } from '../data/db';
import * as repo from '../data/repo';
import { StreakState } from '../domain/streak';
import { ensureSession, supabase } from './supabase';

// Hesap: uygulama misafir (anonim) hesapla başlar. E-posta bağlanınca aynı hesap kalıcı olur,
// veriler kaybolmaz; başka telefonda aynı e-postayla girilince sunucudaki kayıtlar geri yüklenir.
// Apple/Google ile giriş sonraki sürümde (Apple 4.8: başka sosyal giriş eklenirse Apple ile giriş de zorunlu).

export interface AccountInfo {
  enabled: boolean;
  email: string | null;
  anonymous: boolean;
}

export async function accountInfo(): Promise<AccountInfo> {
  if (!supabase) return { enabled: false, email: null, anonymous: true };
  await ensureSession().catch(() => null);
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  return { enabled: true, email: u?.email ?? null, anonymous: !u?.email };
}

const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/** Misafir hesaba e-posta bağlar: e-postaya 6 haneli kod gider. */
export async function startLink(email: string): Promise<{ ok: boolean; reason?: string }> {
  if (!supabase) return { ok: false, reason: 'disabled' };
  if (!okEmail(email)) return { ok: false, reason: 'email' };
  await ensureSession();
  const { error } = await supabase.auth.updateUser({ email: email.trim().toLowerCase() });
  if (error) return { ok: false, reason: error.message.includes('already') ? 'taken' : 'error' };
  return { ok: true };
}

export async function confirmLink(email: string, code: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email_change' });
  return !error;
}

/** Var olan hesaba giriş (yeni telefon): kod gönder. Yeni hesap açmaz. */
export async function startSignIn(email: string): Promise<{ ok: boolean; reason?: string }> {
  if (!supabase) return { ok: false, reason: 'disabled' };
  if (!okEmail(email)) return { ok: false, reason: 'email' };
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false } });
  if (error) return { ok: false, reason: 'not_found' };
  return { ok: true };
}

/**
 * Kodu doğrular ve hesaba geçer. Bu telefonda misafirken yapılan ve henüz gönderilmemiş işaretler
 * outbox'ta kalır ve giriş yapılan hesaba eklenir; sonra sunucudaki kayıtlar geri yüklenir.
 */
export async function confirmSignIn(email: string, code: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
  if (error) return false;
  await kvSet('server.profileSig', '');
  await kvSet('server.privacySig', '');
  await kvSet('server.consentsSent', 0);
  await restoreFromServer();
  return true;
}

/** Sunucudaki namaz kayıtlarını, mazeretli günleri, seriyi ve XP'yi bu telefona indirir. */
export async function restoreFromServer(): Promise<{ logs: number }> {
  if (!supabase) return { logs: 0 };
  const sb = supabase;
  const pageSize = 1000;
  let logs = 0;
  for (let from = 0; from < 20000; from += pageSize) {
    const { data, error } = await sb.from('prayer_logs')
      .select('id, prayer_day, prayer, status, congregation, friday, marked_at')
      .eq('deleted', false).order('prayer_day').range(from, from + pageSize - 1);
    if (error || !data?.length) break;
    logs += await repo.importLogs(data);
    if (data.length < pageSize) break;
  }
  const { data: ex } = await sb.from('excused_days').select('prayer_day');
  if (ex?.length) await repo.importExcused(ex.map((e) => e.prayer_day));

  const { data: st } = await sb.from('streaks').select('*').maybeSingle();
  if (st) {
    const local = await kvGet<StreakState | null>('streak', null);
    const merged: StreakState = {
      current: st.current, longest: Math.max(st.longest, local?.longest ?? 0), lastClosedDay: st.last_counted_day,
      freezesOwned: st.freezes_owned, lastFreezeWeek: st.last_freeze_week, brokenOnce: st.broken_once || !!local?.brokenOnce,
    };
    if (!local || (local.lastClosedDay ?? '') <= (st.last_counted_day ?? '')) await kvSet('streak', merged);
  }
  const { data: prof } = await sb.from('profiles').select('xp_total').maybeSingle();
  if (prof) {
    const local = await repo.totalXp();
    if (prof.xp_total > local) await repo.spend(-(prof.xp_total - local), 'restore', `restore:${Date.now()}`, Date.now());
  }
  return { logs };
}

export async function signOutToGuest(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
  await ensureSession().catch(() => null);
}
