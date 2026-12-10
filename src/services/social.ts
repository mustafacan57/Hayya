import { DEMO_FRIENDS, DEMO_GROUP_ID, demoClosedToday, demoQuizScore, demoWeeklyPct } from '../content/demoFriends';
import { kvGet, kvSet } from '../data/db';
import { getProofOptIn } from '../data/proofs';
import { weekKey } from '../domain/time';
import { ensureSession, serverEnabled, supabase } from './supabase';

// Arkadaş, ortak seri, lig ve dürtme. Sunucu yoksa ya da ulaşılamıyorsa örnek veriye düşer (demo: true).

export interface Member {
  id: string;
  name: string;
  initial: string;
  color: string;
  isMe: boolean;
  status: 'invited' | 'active';
  closedToday: boolean;
  mosqueToday: boolean;
  proofConsent: boolean;
}

export interface Group {
  id: string;
  name: string;
  current: number;
  longest: number;
  myStatus: 'invited' | 'active';
  proofActive: boolean;
  myProofConsent: boolean;
  members: Member[];
}

export interface Friend {
  id: string;
  name: string;
  username: string | null;
  color: string;
  status: 'pending' | 'accepted';
  incoming: boolean;
}

export interface LeagueRow {
  name: string;
  pct: number;
  me: boolean;
}

export interface Me {
  name: string;
  closedToday: boolean;
  doneCount: number;
}

const initial = (s: string) => (s.trim()[0] ?? '?').toLocaleUpperCase('tr-TR');

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('disabled');
  await ensureSession();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

type RawGroup = {
  id: string; name: string; current: number; longest: number; my_status: 'invited' | 'active';
  proof_active: boolean; my_proof_consent: boolean;
  members: { id: string; display_name: string; avatar_color: string; status: 'invited' | 'active'; is_me: boolean;
             proof_consent: boolean; closed_today: boolean; mosque_today: boolean }[];
};

export function mapGroup(g: RawGroup, me: Me): Group {
  return {
    id: g.id, name: g.name, current: g.current, longest: g.longest, myStatus: g.my_status,
    proofActive: g.proof_active, myProofConsent: g.my_proof_consent,
    members: (g.members ?? []).map((m) => ({
      id: m.id,
      name: m.is_me ? me.name : m.display_name,
      initial: initial(m.is_me ? me.name : m.display_name),
      color: m.avatar_color,
      isMe: m.is_me,
      status: m.status,
      // Kendi durumun cihazdan gelir (sunucuya henüz gitmemiş işaretler dahil)
      closedToday: m.is_me ? me.closedToday : m.closed_today,
      mosqueToday: m.mosque_today,
      proofConsent: m.proof_consent,
    })),
  };
}

export async function demoGroup(day: string, me: Me): Promise<Group> {
  const myOptIn = await getProofOptIn(DEMO_GROUP_ID);
  return {
    id: DEMO_GROUP_ID, name: 'Cuma ekibi', current: 9, longest: 9, myStatus: 'active',
    proofActive: myOptIn, myProofConsent: myOptIn,
    members: [
      { id: 'me', name: me.name, initial: initial(me.name), color: '#E9B949', isMe: true, status: 'active', closedToday: me.closedToday, mosqueToday: false, proofConsent: myOptIn },
      ...DEMO_FRIENDS.map((f) => ({
        id: f.id, name: f.name, initial: f.initial, color: f.color, isMe: false, status: 'active' as const,
        closedToday: demoClosedToday(f.id, day), mosqueToday: false, proofConsent: true,
      })),
    ],
  };
}

export interface FriendsTab {
  demo: boolean;
  groups: Group[];
  friends: Friend[];
  league: LeagueRow[];
  leagueOptIn: boolean;
  error?: string;
}

export async function loadFriendsTab(day: string, me: Me): Promise<FriendsTab> {
  if (serverEnabled) {
    try {
      const [groups, friends, league, optIn] = await Promise.all([
        rpc<RawGroup[]>('my_friend_streaks', { p_client_today: day }),
        rpc<{ id: string; display_name: string; username: string | null; avatar_color: string; status: 'pending' | 'accepted'; incoming: boolean }[]>('my_friends'),
        rpc<{ display_name: string; pct: number; is_me: boolean }[]>('weekly_league', { p_client_today: day }),
        getLeagueOptIn(),
      ]);
      const mapped = groups.map((g) => mapGroup(g, me));
      await kvSet('proofGroups', mapped.filter((g) => g.proofActive && g.myStatus === 'active').map((g) => g.id));
      return {
        demo: false,
        groups: mapped,
        friends: friends.map((f) => ({ id: f.id, name: f.display_name, username: f.username, color: f.avatar_color, status: f.status, incoming: f.incoming })),
        league: league.map((l) => ({ name: l.is_me ? me.name : l.display_name, pct: l.pct, me: l.is_me })),
        leagueOptIn: optIn,
      };
    } catch (e) {
      return { demo: false, groups: [], friends: [], league: [], leagueOptIn: false, error: String(e) };
    }
  }
  const group = await demoGroup(day, me);
  const wk = weekKey(day);
  const leagueOptIn = await kvGet<boolean>('leagueOptIn', false);
  const myPct = Math.min(100, Math.round(((me.doneCount + 30) / 35) * 100));
  return {
    demo: true,
    groups: [group],
    friends: DEMO_FRIENDS.map((f) => ({ id: f.id, name: f.name, username: f.username, color: f.color, status: 'accepted', incoming: false })),
    league: [
      ...DEMO_FRIENDS.map((f) => ({ name: f.name, pct: demoWeeklyPct(f.id, wk), me: false })),
      { name: me.name, pct: myPct, me: true },
    ].sort((a, b) => b.pct - a.pct),
    leagueOptIn,
  };
}

/** Bugün kanıt fotoğrafı teklif edilecek mi? (herhangi bir grupta kanıt açık) */
export async function anyProofGroup(): Promise<boolean> {
  if (serverEnabled) return (await kvGet<string[]>('proofGroups', [])).length > 0;
  return getProofOptIn(DEMO_GROUP_ID);
}

export async function getLeagueOptIn(): Promise<boolean> {
  if (!supabase) return kvGet<boolean>('leagueOptIn', false);
  await ensureSession();
  const { data } = await supabase.from('privacy_settings').select('leaderboard_opt_in').maybeSingle();
  return !!data?.leaderboard_opt_in;
}

export async function setLeagueOptIn(on: boolean): Promise<void> {
  await kvSet('leagueOptIn', on);
  if (!supabase) return;
  const uid = await ensureSession();
  await supabase.from('privacy_settings').update({ leaderboard_opt_in: on }).eq('user_id', uid);
}

export const MAX_NUDGES_PER_DAY = 2;

export async function nudge(day: string, groupId: string, memberId: string): Promise<{ ok: boolean; reason?: string }> {
  const key = `nudges:${day}`;
  const sent = await kvGet<Record<string, number>>(key, {});
  if ((sent[memberId] ?? 0) >= MAX_NUDGES_PER_DAY) return { ok: false, reason: 'limit' };
  if (serverEnabled && groupId !== DEMO_GROUP_ID) {
    const r = await rpc<{ ok: boolean; reason?: string }>('send_nudge', { p_to: memberId, p_streak: groupId, p_client_today: day });
    if (!r.ok && r.reason !== 'limit') return r;
    await kvSet(key, { ...sent, [memberId]: r.ok ? (sent[memberId] ?? 0) + 1 : MAX_NUDGES_PER_DAY });
    return r;
  }
  await kvSet(key, { ...sent, [memberId]: (sent[memberId] ?? 0) + 1 });
  return { ok: true };
}

export const nudgesSent = (day: string) => kvGet<Record<string, number>>(`nudges:${day}`, {});

export const createInvite = () => rpc<string>('create_invite');
export const acceptInvite = (code: string) => rpc<{ ok: boolean; reason?: string }>('accept_invite', { p_code: code });
export const requestFriend = (username: string) => rpc<{ ok: boolean; reason?: string }>('request_friend', { p_username: username });
export const respondFriend = (id: string, accept: boolean) => rpc<void>('respond_friend', { p_requester: id, p_accept: accept });
export const createGroup = (name: string, memberIds: string[]) => rpc<string>('create_friend_streak', { p_name: name, p_members: memberIds });
export const respondGroup = (id: string, accept: boolean) => rpc<void>('respond_friend_streak', { p_streak: id, p_accept: accept });
export const leaveGroup = (id: string) => rpc<void>('leave_friend_streak', { p_streak: id });

// ---------- Seccade fotoğrafları (grup) ----------

export interface GroupProof {
  id: string;
  name: string;
  prayer: string;
  takenAt: number;
  url: string | null;
  isMe: boolean;
}

export async function groupProofs(groupId: string, day: string): Promise<GroupProof[]> {
  if (!supabase || groupId === DEMO_GROUP_ID) return [];
  const rows = await rpc<{ id: string; display_name: string; prayer: string; taken_at: string; storage_path: string; is_me: boolean }[]>(
    'proofs_for_day', { p_streak: groupId, p_day: day },
  );
  if (!rows.length) return [];
  const { data: signed } = await supabase.storage.from('proofs').createSignedUrls(rows.map((r) => r.storage_path), 300);
  return rows.map((r, i) => ({
    id: r.id, name: r.display_name, prayer: r.prayer, takenAt: Date.parse(r.taken_at), isMe: r.is_me,
    url: signed?.[i]?.signedUrl ?? null,
  }));
}

export const reportProof = (id: string) => rpc<void>('report_proof', { p_id: id });

// ---------- Yarışma sıralaması ----------

export interface QuizBoard {
  demo: boolean;
  available: boolean;
  rows: { name: string; score: number; me: boolean }[];
  attempt: { finished: boolean; score: number; correct: number } | null;
}

export async function quizBoard(day: string, meName: string, localScore: number | null): Promise<QuizBoard> {
  if (serverEnabled) {
    try {
      const r = await rpc<{ available: boolean; attempt: QuizBoard['attempt']; leaderboard: { display_name: string; score: number; is_me: boolean }[] }>(
        'quiz_today', { p_day: day },
      );
      if (r.available) {
        return {
          demo: false, available: true, attempt: r.attempt,
          rows: r.leaderboard.map((x) => ({ name: x.is_me ? meName : x.display_name, score: x.score, me: x.is_me })),
        };
      }
    } catch {
      // aşağıda yerel sıralamaya düşer
    }
  }
  return {
    demo: true, available: false, attempt: null,
    rows: [
      ...DEMO_FRIENDS.map((f) => ({ name: f.name, score: demoQuizScore(f.id, day), me: false })),
      ...(localScore !== null ? [{ name: meName, score: localScore, me: true }] : []),
    ].sort((a, b) => b.score - a.score),
  };
}
