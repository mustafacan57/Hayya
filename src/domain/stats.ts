import { BadgeStats } from './badges';
import { addDays, diffDays, isFriday } from './time';
import { DayState, Hijri, PrayerKey, PrayerLog } from './types';

export interface StatsInput {
  logs: PrayerLog[];
  summaries: Record<string, DayState>;
  excused: Set<string>;
  hijri: Record<string, Hijri>;
  today: string;
  longestStreak: number;
  currentStreak: number;
  brokenOnce: boolean;
  freezesUsed: number;
  onboardingDone: boolean;
  notificationsConfigured: boolean;
  quizzes: { day: string; correctCount: number; total: number; answers: { questionId: number; correct: boolean; secondsLeft: number }[] }[];
  questionCategory: Record<number, string>;
  quizSeconds: number;
  mascotTaps: number;
  earlyFajrCount: number;
}

function byDay(logs: PrayerLog[]): Map<string, PrayerLog[]> {
  const m = new Map<string, PrayerLog[]>();
  for (const l of logs) {
    const arr = m.get(l.prayerDay) ?? [];
    arr.push(l);
    m.set(l.prayerDay, arr);
  }
  return m;
}

/** Ardışık günlerde koşulu sağlayan en uzun dizi. Mazeret günleri diziyi bozmaz, sayılmaz da. */
export function maxConsecutive(days: string[], ok: (day: string) => boolean, excused: Set<string>): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (excused.has(d)) continue;
    if (ok(d)) {
      run++;
      best = Math.max(best, run);
    } else run = 0;
  }
  return best;
}

export function computeStats(input: StatsInput): BadgeStats {
  const days = byDay(input.logs);
  const first = input.logs[0]?.prayerDay ?? input.today;
  const span = Math.max(0, diffDays(first, input.today));
  const allDays = Array.from({ length: span + 1 }, (_, i) => addDays(first, i));
  // Bugün henüz bitmediği için "bozan" sayılmaz: bugün koşulu sağlamıyorsa diziden çıkarılır
  const closed = allDays.filter((d) => d !== input.today || (days.get(d)?.length ?? 0) >= 5);

  const has = (d: string, p: PrayerKey, status?: 'on_time') =>
    (days.get(d) ?? []).some((l) => l.prayer === p && (!status || l.status === status));
  const isComplete = (d: string) => (days.get(d)?.length ?? 0) >= 5;
  const isPerfect = (d: string) => (days.get(d) ?? []).filter((l) => l.status === 'on_time').length >= 5;

  const fajrDays = allDays.filter((d) => d !== input.today || has(d, 'fajr', 'on_time'));
  const ishaDays = allDays.filter((d) => d !== input.today || has(d, 'isha', 'on_time'));

  // Cuma: ardışık Cuma günleri
  const fridays = allDays.filter(isFriday);
  let fBest = 0;
  let fRun = 0;
  for (const f of fridays) {
    const ok = (days.get(f) ?? []).some((l) => l.prayer === 'dhuhr' && l.friday);
    if (ok) fBest = Math.max(fBest, ++fRun);
    else if (f !== input.today) fRun = 0;
  }

  // Özel dönemler (Hicri takvim önbellekte olan günler için)
  let kadir = false;
  let kandil = 0;
  let bayramFajr = false;
  let hijriNewYear = false;
  const ramadan = new Map<number, { total: number; complete: number }>();
  for (const d of allDays) {
    const h = input.hijri[d];
    if (!h) continue;
    const complete = isComplete(d);
    if (h.month === 9 && h.day === 26 && complete) kadir = true;
    const isKandilNight =
      (h.month === 3 && h.day === 11) || (h.month === 7 && h.day === 26) || (h.month === 8 && h.day === 14) || (h.month === 9 && h.day === 26);
    if (isKandilNight && complete) kandil++;
    if (((h.month === 10 && h.day === 1) || (h.month === 12 && h.day === 10)) && has(d, 'fajr', 'on_time')) bayramFajr = true;
    if (h.month === 1 && h.day === 1 && input.currentStreak > 0 && diffDays(d, input.today) < input.currentStreak + 1) hijriNewYear = true;
    if (h.month === 9 && !input.excused.has(d)) {
      const r = ramadan.get(h.year) ?? { total: 0, complete: 0 };
      r.total++;
      if (complete) r.complete++;
      ramadan.set(h.year, r);
    }
  }
  const ramadanComplete = [...ramadan.values()].some((r) => r.total >= 20 && r.total === r.complete);

  const categoryCorrect: Record<string, number> = {};
  let quizPerfect = false;
  let quizLightning = false;
  for (const q of input.quizzes) {
    for (const a of q.answers) {
      if (a.correct) {
        const c = input.questionCategory[a.questionId];
        if (c) categoryCorrect[c] = (categoryCorrect[c] ?? 0) + 1;
      }
    }
    if (q.total > 0 && q.correctCount === q.total) {
      quizPerfect = true;
      if (q.answers.every((a) => a.correct && input.quizSeconds - a.secondsLeft < 5)) quizLightning = true;
    }
  }

  let comeback = 0;
  if (input.brokenOnce) comeback = input.currentStreak;

  return {
    totalMarks: input.logs.length,
    completeDays: [...days.keys()].filter(isComplete).length,
    onboardingDone: input.onboardingDone,
    notificationsConfigured: input.notificationsConfigured,
    longestStreak: input.longestStreak,
    comebackStreak: comeback,
    brokenOnce: input.brokenOnce,
    freezesUsed: input.freezesUsed,
    maxConsecutiveFajrOnTime: maxConsecutive(fajrDays, (d) => has(d, 'fajr', 'on_time'), input.excused),
    maxConsecutiveIshaOnTime: maxConsecutive(ishaDays, (d) => has(d, 'isha', 'on_time'), input.excused),
    maxConsecutivePerfectDays: maxConsecutive(closed, isPerfect, input.excused),
    qadaCount: input.logs.filter((l) => l.status === 'qada').length,
    congregationCount: input.logs.filter((l) => l.congregation).length,
    maxConsecutiveFridays: fBest,
    // Günlük ve konu yarışmaları aynı gün oynanırsa bir gün sayılır (anahtar: 'konu-siyer:YYYY-MM-DD' ya da 'YYYY-MM-DD')
    quizzesPlayed: new Set(input.quizzes.map((q) => q.day.slice(-10))).size,
    quizPerfect,
    quizLightning,
    categoryCorrect,
    friendsCount: 0,
    earlyFajrCount: input.earlyFajrCount,
    mascotTaps: input.mascotTaps,
    ramadanComplete,
    kadirComplete: kadir,
    kandilCompleteCount: kandil,
    bayramFajrOnTime: bayramFajr,
    hijriNewYearInStreak: hijriNewYear,
  };
}

/** T2 istatistikleri: son n günde tamamlama oranı ve vakit bazında vaktinde oranı. */
export function completionStats(logs: PrayerLog[], excused: Set<string>, today: string, n: number) {
  const days = byDay(logs);
  let counted = 0;
  let complete = 0;
  const perPrayer: Record<PrayerKey, { onTime: number; any: number }> = {
    fajr: { onTime: 0, any: 0 }, dhuhr: { onTime: 0, any: 0 }, asr: { onTime: 0, any: 0 }, maghrib: { onTime: 0, any: 0 }, isha: { onTime: 0, any: 0 },
  };
  for (let i = 1; i <= n; i++) {
    const d = addDays(today, -i);
    if (excused.has(d)) continue;
    counted++;
    const ls = days.get(d) ?? [];
    if (ls.length >= 5) complete++;
    for (const l of ls) {
      perPrayer[l.prayer].any++;
      if (l.status === 'on_time') perPrayer[l.prayer].onTime++;
    }
  }
  return { counted, complete, rate: counted ? complete / counted : 0, perPrayer };
}
