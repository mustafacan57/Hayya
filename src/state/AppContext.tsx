import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { serverEnabled } from '../services/supabase';
import { syncNow } from '../services/sync';
import { QUESTIONS } from '../content/questions';
import { BADGES, newlyEarned } from '../domain/badges';
import { inQuietHours, planNotifications, PlannedNotification } from '../domain/notificationPlan';
import { reportReminders } from '../domain/reports';
import { allowedMark, currentPrayerDay, prayerWindows, Window } from '../domain/prayerDay';
import { dailyQuests, Quest } from '../domain/quests';
import { QUIZ_SECONDS } from '../domain/quiz';
import { computeStats } from '../domain/stats';
import { closeDay, displayStreak, initialStreak, MAX_FREEZES, StreakEvent, StreakState } from '../domain/streak';
import { addDays, dateKey, diffDays, hhmm } from '../domain/time';
import { DayTimes, PRAYERS, PrayerKey, PrayerLog } from '../domain/types';
import { prayerXp, STREAK_MILESTONES, XP } from '../domain/xp';
import { kvGet, kvSet, getDb } from '../data/db';
import { ensureTimes } from '../data/prayerTimes';
import * as repo from '../data/repo';
import { deleteAllProofs, purgeExpired } from '../data/proofs';
import { AlarmNotification, scheduleAll } from '../services/notifications';
import { planFajrAlarms } from '../domain/fajrAlarm';
import { applyCountdown, liveCountdownSupported, pushCountdownSchedule } from '../services/liveCountdown';
import { planCountdown, upcomingDeadlines } from '../domain/liveCountdown';
import { mergeSettings, Settings } from './settings';

export const UNDO_WINDOW_MS = 10 * 60 * 1000;

export type MarkKind = 'on_time' | 'congregation' | 'mosque' | 'friday' | 'qada';

export interface Celebration {
  day: string;
  streak: number;
  xp: number;
  perfect: boolean;
}

export interface Snapshot {
  now: number;
  day: DayTimes;
  nextDay: DayTimes;
  windows: Record<PrayerKey, Window>;
  logs: Partial<Record<PrayerKey, PrayerLog>>;
  doneCount: number;
  excused: boolean;
  streak: number;
  streakState: StreakState;
  xp: number;
  quests: Quest[];
  quizPlayedToday: boolean;
  times: DayTimes[];
}

interface Ctx {
  loading: boolean;
  settings: Settings;
  snapshot: Snapshot | null;
  error: string | null;
  events: StreakEvent[];
  celebration: Celebration | null;
  newBadges: string[];
  dismissCelebration: () => void;
  dismissEvents: () => void;
  dismissBadges: () => void;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  refresh: () => Promise<void>;
  mark: (prayer: PrayerKey, kind: MarkKind) => Promise<void>;
  undo: (prayer: PrayerKey) => Promise<void>;
  setExcuseMode: (on: boolean, reason?: string) => Promise<void>;
  buyFreeze: () => Promise<{ ok: boolean; reason?: string }>;
  /** Ödüllü reklam izlendikten sonra (cihazdaki gösterim; sunucuda ödülü SSV verir). */
  adReward: (kind: 'freeze' | 'xp') => Promise<{ ok: boolean; reason?: string }>;
  tapMascot: () => Promise<void>;
  resetAll: () => Promise<void>;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp, AppProvider içinde kullanılmalı');
  return c;
}

const categoryOf = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.category]));

/** Ödüllü reklam günlük sınırları (sunucudaki grant_ad_reward ile aynı). */
export const AD_DAILY_LIMIT = { freeze: 1, xp: 3 } as const;

// Sunucu senkronu arka planda ve gecikmeli çalışır; ekranı bekletmez. Sunucu ayarlı değilse hiçbir şey yapmaz.
let syncTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSync(day: string, s: Settings) {
  if (!serverEnabled) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncNow(day, s).catch(() => {});
  }, 1500);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<Settings>(mergeSettings(null));
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  // Bildirim eylemi ya da toast'taki "Geri al" gibi gecikmeli çağrılar eski kapanıştaki veriyi görmesin
  const snapRef = useRef(snapshot);
  useEffect(() => {
    snapRef.current = snapshot;
  }, [snapshot]);
  const marking = useRef(new Set<PrayerKey>());
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<StreakEvent[]>([]);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const settingsRef = useRef(settings);
  const busy = useRef<Promise<void> | null>(null);

  const saveSettings = useCallback(async (s: Settings) => {
    settingsRef.current = s;
    setSettings(s);
    await kvSet('settings', s);
  }, []);

  /** Bitmiş namaz günlerini seriye işler (uygulama birkaç gün açılmadıysa hepsini sırayla). */
  const closePastDays = useCallback(async (currentDay: string, s: Settings): Promise<{ state: StreakState; events: StreakEvent[] }> => {
    let state = await kvGet<StreakState | null>('streak', null);
    if (!state) {
      state = initialStreak(s.installDay ?? currentDay);
      await repo.addFreezeEvent('acquire', 'gift', null, Date.now());
    }
    const out: StreakEvent[] = [];
    const start = state.lastClosedDay ?? addDays(currentDay, -1);
    const gap = diffDays(start, currentDay);
    if (gap > 1) {
      const excused = await repo.excusedDays();
      const logs = await repo.logsBetween(addDays(start, 1), addDays(currentDay, -1));
      for (let i = 1; i < gap; i++) {
        const d = addDays(start, i);
        if (s.excuseMode.on && s.excuseMode.since && d >= s.excuseMode.since && !excused.has(d)) {
          await repo.setExcused(d, true);
          excused.add(d);
        }
        const dayLogs = logs.filter((l) => l.prayerDay === d);
        const input = {
          day: d,
          doneCount: dayLogs.length,
          onTimeCount: dayLogs.filter((l) => l.status === 'on_time').length,
          excused: excused.has(d),
        };
        const r = closeDay(state, input);
        state = r.state;
        await repo.saveSummary(d, input.doneCount, input.onTimeCount, r.result);
        for (const e of r.events) {
          if (e.type === 'freeze_used') await repo.addFreezeEvent('use', 'auto', d, Date.now());
        }
        out.push(...r.events);
      }
    }
    await kvSet('streak', state);
    return { state, events: out };
  }, []);

  const evaluateBadges = useCallback(async (s: Settings, streak: StreakState, today: string, times: DayTimes[]) => {
    const [logs, sums, excused, attempts, earned, freezeEv, taps, early] = await Promise.all([
      repo.allLogs(),
      repo.summaries(),
      repo.excusedDays(),
      repo.allAttempts(),
      repo.earnedBadges(),
      repo.freezeEvents(),
      kvGet<number>('mascotTaps', 0),
      kvGet<number>('earlyFajr', 0),
    ]);
    const hijri: Record<string, NonNullable<DayTimes['hijri']>> = {};
    const first = logs[0]?.prayerDay;
    if (first && s.place) {
      const span = Math.min(400, diffDays(first, today) + 1);
      const all = await (await getDb()).getAllAsync<{ day: string; hijri_day: number | null; hijri_month: number | null; hijri_year: number | null }>(
        'SELECT day, hijri_day, hijri_month, hijri_year FROM prayer_times_cache WHERE day >= ? AND hijri_day IS NOT NULL LIMIT ?',
        first,
        span + 10,
      );
      for (const r of all) hijri[r.day] = { day: r.hijri_day!, month: r.hijri_month!, year: r.hijri_year! };
    }
    for (const t of times) if (t.hijri) hijri[t.date] = t.hijri;
    const stats = computeStats({
      logs,
      summaries: sums,
      excused,
      hijri,
      today,
      longestStreak: Math.max(streak.longest, displayStreak(streak, logs.filter((l) => l.prayerDay === today).length, excused.has(today))),
      currentStreak: displayStreak(streak, logs.filter((l) => l.prayerDay === today).length, excused.has(today)),
      brokenOnce: streak.brokenOnce,
      freezesUsed: freezeEv.filter((e) => e.kind === 'use').length,
      onboardingDone: s.onboarded,
      notificationsConfigured: s.notificationsConfigured,
      quizzes: attempts.map((a) => ({ day: a.day, correctCount: a.correctCount, total: a.answers.length, answers: a.answers })),
      questionCategory: categoryOf,
      quizSeconds: QUIZ_SECONDS,
      mascotTaps: taps,
      earlyFajrCount: early,
    });
    const fresh = newlyEarned(stats, new Set(Object.keys(earned)));
    const now = Date.now();
    for (const b of fresh) {
      await repo.addBadge(b.code, now);
      await repo.awardOnce(`badge:${b.code}`, b.xp, 'badge', now);
    }
    if (fresh.length) setNewBadges((x) => [...x, ...fresh.map((b) => b.code)]);
  }, []);

  const reschedule = useCallback(async (s: Settings, times: DayTimes[], currentIdx: number, streakNow: number, marked: Set<string>) => {
    const alarms = fajrAlarmNotifications(s, times, marked);
    if (!s.notifications.enabled) {
      await scheduleAll([], alarms);
      return;
    }
    const history = await kvGet<Record<string, string>>('humorHistory', {});
    const assignments = await kvGet<Record<string, string>>('humorAssignments', {});
    const days = times.slice(currentIdx);
    const plan = planNotifications({
      now: Date.now(),
      days,
      prefs: s.notifications,
      excusedMode: s.excuseMode.on,
      marked,
      streak: streakNow,
      humorHistory: history,
      humorAssignments: assignments,
    });
    // 14 günden eski kayıtları temizle, yeni atamaları geçmişe yaz
    const cutoff = addDays(dateKey(Date.now()), -14);
    const nextHistory: Record<string, string> = {};
    for (const [k, d] of Object.entries(history)) if (d >= cutoff) nextHistory[k] = d;
    const nextAssign: Record<string, string> = {};
    for (const [k, v] of Object.entries({ ...assignments, ...plan.assignments })) {
      const day = k.split(':')[0];
      if (day >= cutoff) nextAssign[k] = v;
      nextHistory[v] = nextHistory[v] && nextHistory[v] > day ? nextHistory[v] : day;
    }
    await kvSet('humorHistory', nextHistory);
    await kvSet('humorAssignments', nextAssign);
    // Haftalık (Pazar) ve ay sonu raporu hatırlatmaları, 21:00; sessiz saatlere denk gelirse atlanır
    const now = Date.now();
    const reports: PlannedNotification[] = reportReminders(dateKey(now), 8, now)
      .filter((r) => !inQuietHours(r.at, s.notifications.quietHours ?? null))
      .map((r) => ({
        id: r.id,
        at: r.at,
        kind: 'report' as const,
        day: r.day,
        title: r.kind === 'month' ? `${monthName(r.day)} raporun hazır` : 'Haftalık raporun hazır',
        body: r.kind === 'month' ? 'Bu ay kaç gün eksiksiz kıldın, kaç vakit kaçtı? Miraç özetledi.' : 'Bu haftanın namaz özeti seni bekliyor.',
      }));
    await scheduleAll([...plan.items, ...reports], alarms);
  }, []);

  const doRefresh = useCallback(async () => {
    const s = mergeSettings(await kvGet<Partial<Settings> | null>('settings', null));
    settingsRef.current = s;
    setSettings(s);
    if (!s.onboarded || !s.place) {
      setSnapshot(null);
      return;
    }
    const now = Date.now();
    await purgeExpired(now).catch(() => 0);
    const calToday = dateKey(now);
    const times = await ensureTimes(addDays(calToday, -1), 9, s.place, now);
    const day = currentPrayerDay(now, times[1], times[0]);
    const idx = times.findIndex((t) => t.date === day.date);
    const nextDay = times[idx + 1];

    const closed = await closePastDays(day.date, s);
    if (closed.events.length) setEvents((e) => [...e, ...closed.events]);

    if (s.excuseMode.on) {
      const ex = await repo.excusedDays();
      if (!ex.has(day.date)) await repo.setExcused(day.date, true);
    }

    const [dayLogs, excusedSet, xp, attempt] = await Promise.all([
      repo.logsBetween(day.date, day.date),
      repo.excusedDays(),
      repo.totalXp(),
      repo.getAttempt(day.date),
    ]);
    const logs: Partial<Record<PrayerKey, PrayerLog>> = {};
    for (const l of dayLogs) logs[l.prayer] = l;
    const excused = excusedSet.has(day.date);
    const doneCount = dayLogs.length;

    const quests = dailyQuests(diffDays('2026-01-01', day.date), {
      marks: dayLogs.map((l) => ({ prayer: l.prayer, status: l.status, congregation: l.congregation })),
      quizPlayed: !!attempt?.finishedAt,
      excused,
    });
    let xpNow = xp;
    for (const q of quests) {
      if (q.done && (await repo.awardOnce(`quest:${day.date}:${q.code}`, q.xp, 'quest', now))) xpNow += q.xp;
    }

    const streakNow = displayStreak(closed.state, doneCount, excused);
    setSnapshot({
      now,
      day,
      nextDay,
      windows: prayerWindows(day, nextDay),
      logs,
      doneCount,
      excused,
      streak: streakNow,
      streakState: closed.state,
      xp: xpNow,
      quests,
      quizPlayedToday: !!attempt?.finishedAt,
      times,
    });

    await evaluateBadges(s, closed.state, day.date, times);
    const finalXp = await repo.totalXp();
    if (finalXp !== xpNow) setSnapshot((snap) => (snap ? { ...snap, xp: finalXp } : snap));

    const marked = new Set(dayLogs.map((l) => `${l.prayerDay}:${l.prayer}`));
    try {
      await reschedule(s, times, idx, streakNow, marked);
    } catch {
      // bildirim kurulamadıysa uygulama yine çalışsın
    }
    if (liveCountdownSupported) {
      // Uygulama kapalıyken sunucunun sayacı başlatabilmesi için: bugünün işaretlenmiş vakitleri hariç yaklaşan bitişler.
      const deadlines = excused ? [] : upcomingDeadlines(times.slice(idx), s.notifications, now).filter((d) => !(d.prayer_day === day.date && marked.has(`${day.date}:${d.prayer}`)));
      if (serverEnabled) pushCountdownSchedule(deadlines, s.notifications.liveCountdown).catch(() => {});
    }
    scheduleSync(day.date, s);
  }, [closePastDays, evaluateBadges, reschedule]);

  const refresh = useCallback(async () => {
    if (busy.current) return busy.current;
    const p = (async () => {
      try {
        setError(null);
        await doRefresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        busy.current = null;
      }
    })();
    busy.current = p;
    return p;
  }, [doRefresh]);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') refresh();
    });
    const t = setInterval(() => {
      const nowMs = Date.now();
      const cur = snapRef.current;
      // Uygulama açıkken İmsak geçerse yeni namaz gününe geç (eski güne işaret düşmesin)
      if (cur && nowMs >= cur.nextDay.imsak) {
        refresh();
        return;
      }
      setSnapshot((snap) => (snap ? { ...snap, now: nowMs } : snap));
    }, 15000);
    return () => {
      sub.remove();
      clearInterval(t);
    };
  }, [refresh]);

  // Uygulama açıkken son 30 dakikaya girilince ya da vakit çıkınca canlı sayacı güncelle (15 sn'lik saat tıkı ile).
  const countdownKey = useRef('');
  useEffect(() => {
    if (!liveCountdownSupported || !snapshot) return;
    const plan = planCountdown({
      prayerDay: snapshot.day.date,
      windows: snapshot.windows,
      marked: new Set(Object.keys(snapshot.logs) as PrayerKey[]),
      excused: snapshot.excused,
      prefs: settings.notifications,
      now: snapshot.now,
    });
    const key = plan.show ? `${plan.prayerDay}:${plan.prayer}` : '-';
    if (key === countdownKey.current) return;
    countdownKey.current = key;
    applyCountdown(plan).catch(() => {});
  }, [snapshot, settings.notifications]);

  // Namaz günü (İmsak) değiştiyse yeniden hesapla
  useEffect(() => {
    if (snapshot && snapshot.now >= snapshot.nextDay.imsak) refresh();
  }, [snapshot, refresh]);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const next = mergeSettings({ ...settingsRef.current, ...patch });
      await saveSettings(next);
      await refresh();
    },
    [saveSettings, refresh],
  );

  const mark = useCallback(
    async (prayer: PrayerKey, kind: MarkKind) => {
      const snap = snapRef.current;
      if (!snap || snap.excused) return;
      // Çift dokunma / yarış durumu: aynı vakit aynı anda iki kez kaydedilmesin
      if (snap.logs[prayer] || marking.current.has(prayer)) return;
      marking.current.add(prayer);
      try {
        const now = Date.now();
        const allowed = allowedMark(snap.windows[prayer], snap.nextDay.imsak, now);
        const status = kind === 'qada' ? 'qada' : 'on_time';
        if (allowed !== status) throw new Error(status === 'qada' ? 'Bu vakit için kaza işareti yapılamaz.' : 'Vakit girmeden ya da çıktıktan sonra "vaktinde" işaretlenemez.');
        const congregation = kind === 'congregation' || kind === 'mosque' || kind === 'friday';
        const log = await repo.insertLog({ prayerDay: snap.day.date, prayer, status, congregation, friday: kind === 'friday' }, now);
        await repo.awardOnce(`prayer:${snap.day.date}:${prayer}`, prayerXp(status, congregation), 'prayer', now);
        if (prayer === 'fajr' && status === 'on_time' && now - snap.windows.fajr.start <= 15 * 60000) {
          await kvSet('earlyFajr', (await kvGet<number>('earlyFajr', 0)) + 1);
        }
        const logs = { ...snap.logs, [prayer]: log };
        const done = PRAYERS.filter((p) => logs[p]).length;
        if (done === 5) {
          const perfect = PRAYERS.every((p) => logs[p]!.status === 'on_time');
          let gained = 0;
          if (await repo.awardOnce(`day:${snap.day.date}`, XP.dayComplete, 'prayer', now)) gained += XP.dayComplete;
          if (perfect && (await repo.awardOnce(`perfect:${snap.day.date}`, XP.perfectBonus, 'prayer', now))) gained += XP.perfectBonus;
          const streakNow = displayStreak(snap.streakState, 5, false);
          const bonus = STREAK_MILESTONES[streakNow];
          if (bonus && (await repo.awardOnce(`milestone:${streakNow}`, bonus, 'streak', now))) gained += bonus;
          setCelebration({ day: snap.day.date, streak: streakNow, xp: gained + prayerXp(status, congregation), perfect });
        }
        await refresh();
      } finally {
        marking.current.delete(prayer);
      }
    },
    [refresh],
  );

  const undo = useCallback(
    async (prayer: PrayerKey) => {
      const snap = snapRef.current;
      const log = snap?.logs[prayer];
      if (!snap || !log) return;
      const now = Date.now();
      if (now - log.markedAt > UNDO_WINDOW_MS) throw new Error('Geri alma süresi (10 dk) doldu.');
      await repo.deleteLog(log, now);
      await repo.revertRef(`prayer:${snap.day.date}:${prayer}`, now);
      await repo.revertRef(`day:${snap.day.date}`, now);
      await repo.revertRef(`perfect:${snap.day.date}`, now);
      await refresh();
    },
    [refresh],
  );

  const setExcuseMode = useCallback(
    async (on: boolean, reason?: string) => {
      const snap = snapshot;
      const day = snap?.day.date ?? dateKey(Date.now());
      if (on) await repo.setExcused(day, true, reason);
      else await repo.setExcused(day, false);
      const next = mergeSettings({ ...settingsRef.current, excuseMode: { on, since: on ? day : null } });
      await saveSettings(next);
      await refresh();
    },
    [snapshot, saveSettings, refresh],
  );

  const buyFreeze = useCallback(async () => {
    const st = await kvGet<StreakState | null>('streak', null);
    const xp = await repo.totalXp();
    if (!st) return { ok: false, reason: 'Önce bir gün tamamla.' };
    if (st.freezesOwned >= MAX_FREEZES) return { ok: false, reason: 'Envanterde en fazla 2 dondurucu durabilir.' };
    if (xp < XP.freezeCost) return { ok: false, reason: `${XP.freezeCost} XP gerekli.` };
    const now = Date.now();
    await repo.spend(XP.freezeCost, 'freeze', `freeze:${now}`, now);
    await kvSet('streak', { ...st, freezesOwned: st.freezesOwned + 1 });
    await repo.addFreezeEvent('acquire', 'xp', null, now);
    await repo.enqueue('freeze.buy', { at: new Date(now).toISOString() });
    await refresh();
    return { ok: true };
  }, [refresh]);

  const adReward = useCallback(async (kind: 'freeze' | 'xp') => {
    const now = Date.now();
    const today = dateKey(now);
    const key = `adCount:${today}:${kind}`;
    const n = await kvGet<number>(key, 0);
    if (n >= AD_DAILY_LIMIT[kind]) return { ok: false, reason: 'Bugünlük reklam hakkın doldu.' };
    if (kind === 'freeze') {
      const st = await kvGet<StreakState | null>('streak', null);
      if (!st) return { ok: false, reason: 'Önce bir gün tamamla.' };
      if (st.freezesOwned >= MAX_FREEZES) return { ok: false, reason: 'Envanterde en fazla 2 dondurucu durabilir.' };
      await kvSet('streak', { ...st, freezesOwned: st.freezesOwned + 1 });
      await repo.addFreezeEvent('acquire', 'ad', null, now);
    } else {
      await repo.awardOnce(`ad:${today}:${n + 1}`, XP.adReward, 'ad', now);
    }
    await kvSet(key, n + 1);
    await refresh();
    return { ok: true };
  }, [refresh]);

  const tapMascot = useCallback(async () => {
    const n = (await kvGet<number>('mascotTaps', 0)) + 1;
    await kvSet('mascotTaps', n);
    if (n === 50) await refresh();
  }, [refresh]);

  const resetAll = useCallback(async () => {
    const { wipeAll } = await import('../data/db');
    const { cancelAll } = await import('../services/notifications');
    await cancelAll();
    await deleteAllProofs().catch(() => {});
    await wipeAll();
    setEvents([]);
    setCelebration(null);
    await refresh();
  }, [refresh]);

  const value = useMemo<Ctx>(
    () => ({
      loading,
      settings,
      snapshot,
      error,
      events,
      celebration,
      newBadges,
      dismissCelebration: () => setCelebration(null),
      dismissEvents: () => setEvents([]),
      dismissBadges: () => setNewBadges([]),
      updateSettings,
      refresh,
      mark,
      undo,
      setExcuseMode,
      buyFreeze,
      adReward,
      tapMascot,
      resetAll,
    }),
    [loading, settings, snapshot, error, events, celebration, newBadges, updateSettings, refresh, mark, undo, setExcuseMode, buyFreeze, adReward, tapMascot, resetAll],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const badgeByCode = Object.fromEntries(BADGES.map((b) => [b.code, b]));

/** Sabah alarmı bildirimleri: her gün için alarm, sabah kılınmadıysa 5 ve 10 dk sonra birer tekrar. */
function fajrAlarmNotifications(s: Settings, times: DayTimes[], marked: Set<string>): AlarmNotification[] {
  const now = Date.now();
  const out: AlarmNotification[] = [];
  for (const a of planFajrAlarms(times, s.fajrAlarm, now, s.excuseMode.on, 7)) {
    const d = times.find((x) => x.date === a.day)!;
    const body = a.afterSunrise
      ? `Güneş doğdu (${hhmm(d.sunrise)}). Sabah namazını kaza olarak kılabilirsin.`
      : `Haydi namaza. Ezan okundu (${hhmm(d.imsak)}), güneşin doğuşu ${hhmm(d.sunrise)}.`;
    out.push({ id: a.id, at: a.at, day: a.day, title: 'Sabah namazı vakti', body });
    // iOS 64 bekleyen bildirim sınırı yüzünden tekrarlar yalnızca sıradaki alarm için kurulur.
    if (out.length > 1 || marked.has(`${a.day}:fajr`)) continue;
    for (const m of [5, 10]) {
      const at = a.at + m * 60_000;
      if (at > now && (a.afterSunrise || at < d.sunrise)) out.push({ id: `${a.id}:+${m}`, at, day: a.day, title: 'Sabah namazı', body: 'Hâlâ uyuyor musun? Vakit daralıyor.' });
    }
  }
  return out;
}

const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
function monthName(day: string): string {
  return MONTHS_TR[Number(day.slice(5, 7)) - 1] ?? '';
}
