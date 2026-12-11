import { randomUUID } from 'expo-crypto';
import { DayState, DayTimes, MarkStatus, PrayerKey, PrayerLog } from '../domain/types';
import { getDb } from './db';

type LogRow = {
  id: string;
  prayer_day: string;
  prayer: PrayerKey;
  status: MarkStatus;
  congregation: number;
  friday: number;
  marked_at: number;
};

const toLog = (r: LogRow): PrayerLog => ({
  id: r.id,
  prayerDay: r.prayer_day,
  prayer: r.prayer,
  status: r.status,
  congregation: !!r.congregation,
  friday: !!r.friday,
  markedAt: r.marked_at,
});

// ---------- Namaz kayıtları ----------

export async function logsBetween(from: string, to: string): Promise<PrayerLog[]> {
  const d = await getDb();
  const rows = await d.getAllAsync<LogRow>(
    'SELECT * FROM local_prayer_logs WHERE deleted = 0 AND prayer_day >= ? AND prayer_day <= ? ORDER BY prayer_day, marked_at',
    from,
    to,
  );
  return rows.map(toLog);
}

export async function allLogs(): Promise<PrayerLog[]> {
  const d = await getDb();
  const rows = await d.getAllAsync<LogRow>('SELECT * FROM local_prayer_logs WHERE deleted = 0 ORDER BY prayer_day, marked_at');
  return rows.map(toLog);
}

export async function insertLog(input: Omit<PrayerLog, 'id' | 'markedAt'>, now: number): Promise<PrayerLog> {
  const d = await getDb();
  const log: PrayerLog = { ...input, id: randomUUID(), markedAt: now };
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  await d.withTransactionAsync(async () => {
    await d.runAsync('DELETE FROM local_prayer_logs WHERE prayer_day = ? AND prayer = ?', log.prayerDay, log.prayer);
    await d.runAsync(
      `INSERT INTO local_prayer_logs (id, prayer_day, prayer, status, congregation, friday, marked_at, client_tz, deleted, updated_at, synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0)`,
      log.id, log.prayerDay, log.prayer, log.status, log.congregation ? 1 : 0, log.friday ? 1 : 0, now, tz, now,
    );
    await enqueue('prayer_log.upsert', {
      id: log.id, prayer_day: log.prayerDay, prayer: log.prayer, status: log.status,
      congregation: log.congregation, marked_at: new Date(now).toISOString(), client_tz: tz,
    });
  });
  return log;
}

/** Sunucudan geri yükleme: kayıtları outbox'a koymadan yazar (zaten sunucuda). Var olan vakit üzerine yazmaz. */
export async function importLogs(rows: { id: string; prayer_day: string; prayer: string; status: string; congregation: boolean; friday: boolean; marked_at: string }[]): Promise<number> {
  const d = await getDb();
  let n = 0;
  await d.withTransactionAsync(async () => {
    for (const r of rows) {
      const at = Date.parse(r.marked_at);
      const res = await d.runAsync(
        `INSERT OR IGNORE INTO local_prayer_logs (id, prayer_day, prayer, status, congregation, friday, marked_at, client_tz, deleted, updated_at, synced)
         SELECT ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, 1 WHERE NOT EXISTS (SELECT 1 FROM local_prayer_logs WHERE prayer_day = ? AND prayer = ?)`,
        r.id, r.prayer_day, r.prayer, r.status, r.congregation ? 1 : 0, r.friday ? 1 : 0, at, at, r.prayer_day, r.prayer,
      );
      n += res.changes;
    }
  });
  return n;
}

export async function importExcused(days: string[]): Promise<void> {
  const d = await getDb();
  for (const day of days) await d.runAsync('INSERT OR IGNORE INTO excused_days (day) VALUES (?)', day);
}

export async function deleteLog(log: PrayerLog, now: number): Promise<void> {
  const d = await getDb();
  await d.withTransactionAsync(async () => {
    await d.runAsync('DELETE FROM local_prayer_logs WHERE id = ?', log.id);
    await enqueue('prayer_log.delete', { id: log.id, deleted_at: new Date(now).toISOString() });
  });
}

// ---------- Mazeret ----------

export async function excusedDays(): Promise<Set<string>> {
  const d = await getDb();
  const rows = await d.getAllAsync<{ day: string }>('SELECT day FROM excused_days');
  return new Set(rows.map((r) => r.day));
}

/** Sebep yalnızca cihazda kalır; outbox'a sebepsiz "mazeretli gün" bilgisi gider. */
export async function setExcused(day: string, on: boolean, reason?: string): Promise<void> {
  const d = await getDb();
  await d.withTransactionAsync(async () => {
    if (on) {
      await d.runAsync('INSERT OR IGNORE INTO excused_days (day) VALUES (?)', day);
      if (reason) await d.runAsync('INSERT OR REPLACE INTO local_excuse_reason (day, reason) VALUES (?, ?)', day, reason);
      await enqueue('excused_day.upsert', { prayer_day: day });
    } else {
      await d.runAsync('DELETE FROM excused_days WHERE day = ?', day);
      await d.runAsync('DELETE FROM local_excuse_reason WHERE day = ?', day);
      await enqueue('excused_day.delete', { prayer_day: day });
    }
  });
}

// ---------- Gün özetleri ----------

export async function saveSummary(day: string, done: number, onTime: number, state: DayState): Promise<void> {
  const d = await getDb();
  await d.runAsync(
    'INSERT OR REPLACE INTO day_summaries (day, done_count, on_time_count, state) VALUES (?, ?, ?, ?)',
    day, done, onTime, state,
  );
}

export async function summaries(): Promise<Record<string, DayState>> {
  const d = await getDb();
  const rows = await d.getAllAsync<{ day: string; state: DayState }>('SELECT day, state FROM day_summaries');
  return Object.fromEntries(rows.map((r) => [r.day, r.state]));
}

// ---------- XP defteri ----------

export async function totalXp(): Promise<number> {
  const d = await getDb();
  const row = await d.getFirstAsync<{ t: number | null }>('SELECT SUM(amount) AS t FROM xp_ledger');
  return Math.max(0, row?.t ?? 0);
}

export async function netForRef(ref: string): Promise<number> {
  const d = await getDb();
  const row = await d.getFirstAsync<{ t: number | null }>('SELECT SUM(amount) AS t FROM xp_ledger WHERE ref = ?', ref);
  return row?.t ?? 0;
}

/** Aynı ref için XP yalnızca bir kez (geri alınmışsa yeniden) verilir. */
export async function awardOnce(ref: string, amount: number, source: string, now: number): Promise<boolean> {
  if ((await netForRef(ref)) > 0) return false;
  const d = await getDb();
  await d.runAsync('INSERT INTO xp_ledger (amount, source, ref, created_at) VALUES (?, ?, ?, ?)', amount, source, ref, now);
  return true;
}

export async function spend(amount: number, source: string, ref: string, now: number): Promise<void> {
  const d = await getDb();
  await d.runAsync('INSERT INTO xp_ledger (amount, source, ref, created_at) VALUES (?, ?, ?, ?)', -amount, source, ref, now);
}

/** Geri alma: defter yalnızca eklemeli, verilen XP eksi kayıtla geri alınır. */
export async function revertRef(ref: string, now: number): Promise<void> {
  const net = await netForRef(ref);
  if (net <= 0) return;
  const d = await getDb();
  await d.runAsync('INSERT INTO xp_ledger (amount, source, ref, created_at) VALUES (?, ?, ?, ?)', -net, 'revert', ref, now);
}

export async function xpBySourceSince(since: number): Promise<Record<string, number>> {
  const d = await getDb();
  const rows = await d.getAllAsync<{ source: string; t: number }>(
    'SELECT source, SUM(amount) AS t FROM xp_ledger WHERE created_at >= ? GROUP BY source', since,
  );
  return Object.fromEntries(rows.map((r) => [r.source, r.t]));
}

// ---------- Dondurucu ----------

export async function addFreezeEvent(kind: 'acquire' | 'use', source: string, day: string | null, now: number): Promise<void> {
  const d = await getDb();
  await d.runAsync('INSERT INTO freeze_events (kind, source, day, created_at) VALUES (?, ?, ?, ?)', kind, source, day, now);
}

export async function freezeEvents(): Promise<{ kind: string; source: string; day: string | null; created_at: number }[]> {
  const d = await getDb();
  return d.getAllAsync('SELECT kind, source, day, created_at FROM freeze_events ORDER BY created_at DESC');
}

// ---------- Yarışma ----------

export interface QuizAnswer {
  questionId: number;
  choice: number; // -1 = süre doldu
  correct: boolean;
  secondsLeft: number;
}

export interface QuizAttempt {
  day: string;
  startedAt: number;
  finishedAt: number | null;
  score: number;
  correctCount: number;
  answers: QuizAnswer[];
}

export async function getAttempt(day: string): Promise<QuizAttempt | null> {
  const d = await getDb();
  const r = await d.getFirstAsync<{ day: string; started_at: number; finished_at: number | null; score: number; correct_count: number; answers: string }>(
    'SELECT * FROM quiz_attempts WHERE day = ?', day,
  );
  if (!r) return null;
  return { day: r.day, startedAt: r.started_at, finishedAt: r.finished_at, score: r.score, correctCount: r.correct_count, answers: JSON.parse(r.answers) };
}

export async function allAttempts(): Promise<QuizAttempt[]> {
  const d = await getDb();
  const rows = await d.getAllAsync<{ day: string; started_at: number; finished_at: number | null; score: number; correct_count: number; answers: string }>(
    'SELECT * FROM quiz_attempts ORDER BY day',
  );
  return rows.map((r) => ({ day: r.day, startedAt: r.started_at, finishedAt: r.finished_at, score: r.score, correctCount: r.correct_count, answers: JSON.parse(r.answers) }));
}

export async function saveAttempt(a: QuizAttempt): Promise<void> {
  const d = await getDb();
  await d.runAsync(
    'INSERT OR REPLACE INTO quiz_attempts (day, started_at, finished_at, score, correct_count, answers) VALUES (?, ?, ?, ?, ?, ?)',
    a.day, a.startedAt, a.finishedAt, a.score, a.correctCount, JSON.stringify(a.answers),
  );
}

// ---------- Rozetler ----------

export async function earnedBadges(): Promise<Record<string, number>> {
  const d = await getDb();
  const rows = await d.getAllAsync<{ code: string; earned_at: number }>('SELECT code, earned_at FROM earned_badges');
  return Object.fromEntries(rows.map((r) => [r.code, r.earned_at]));
}

export async function addBadge(code: string, now: number): Promise<void> {
  const d = await getDb();
  await d.runAsync('INSERT OR IGNORE INTO earned_badges (code, earned_at) VALUES (?, ?)', code, now);
}

// ---------- Outbox ----------

export async function enqueue(kind: string, payload: unknown): Promise<void> {
  const d = await getDb();
  await d.runAsync('INSERT INTO outbox (kind, payload, created_at) VALUES (?, ?, ?)', kind, JSON.stringify(payload), Date.now());
}

export async function outboxCount(): Promise<number> {
  const d = await getDb();
  const r = await d.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox');
  return r?.n ?? 0;
}

export interface OutboxRow {
  id: number;
  kind: string;
  payload: string;
  attempts: number;
}

export async function outboxPeek(limit = 200): Promise<OutboxRow[]> {
  const d = await getDb();
  return d.getAllAsync<OutboxRow>('SELECT id, kind, payload, attempts FROM outbox ORDER BY id LIMIT ?', limit);
}

export async function outboxRemove(ids: number[]): Promise<void> {
  if (!ids.length) return;
  const d = await getDb();
  await d.runAsync(`DELETE FROM outbox WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids);
}

export async function outboxBump(ids: number[]): Promise<void> {
  if (!ids.length) return;
  const d = await getDb();
  await d.runAsync(`UPDATE outbox SET attempts = attempts + 1 WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids);
}

// ---------- Vakit önbelleği ----------

type TimesRow = {
  day: string; loc_key: string; method: number; source: 'aladhan' | 'adhan-js';
  imsak: number; sunrise: number; dhuhr: number; asr: number; maghrib: number; isha: number;
  hijri_day: number | null; hijri_month: number | null; hijri_year: number | null; fetched_at: number;
};

export async function cachedTimes(from: string, to: string, locKey: string): Promise<(DayTimes & { fetchedAt: number })[]> {
  const d = await getDb();
  const rows = await d.getAllAsync<TimesRow>(
    'SELECT * FROM prayer_times_cache WHERE day >= ? AND day <= ? AND loc_key = ? ORDER BY day', from, to, locKey,
  );
  return rows.map((r) => ({
    date: r.day, imsak: r.imsak, sunrise: r.sunrise, dhuhr: r.dhuhr, asr: r.asr, maghrib: r.maghrib, isha: r.isha,
    hijri: r.hijri_day != null ? { day: r.hijri_day, month: r.hijri_month!, year: r.hijri_year! } : null,
    source: r.source, fetchedAt: r.fetched_at,
  }));
}

export async function putTimes(list: DayTimes[], locKey: string, method: number, now: number): Promise<void> {
  const d = await getDb();
  await d.withTransactionAsync(async () => {
    for (const t of list) {
      await d.runAsync(
        `INSERT OR REPLACE INTO prayer_times_cache
         (day, loc_key, method, source, imsak, sunrise, dhuhr, asr, maghrib, isha, hijri_day, hijri_month, hijri_year, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        t.date, locKey, method, t.source, t.imsak, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha,
        t.hijri?.day ?? null, t.hijri?.month ?? null, t.hijri?.year ?? null, now,
      );
    }
  });
}

export async function clearTimesCache(): Promise<void> {
  const d = await getDb();
  await d.runAsync('DELETE FROM prayer_times_cache');
}
