import { addDays, monthName, parseDateKey } from './time';
import { DayState, PRAYERS, PrayerKey, PrayerLog } from './types';

// Haftalık (Pazartesi–Pazar) ve aylık namaz raporu. Ayın son günü ve her Pazar uygulamada kart ve bildirimle gösterilir.
// Yalnızca kapanmış (özeti olan) günlerde "kaçırılan" sayılır; mazeretli günler hiçbir orana girmez.

export type ReportKind = 'week' | 'month';

const pad = (n: number) => String(n).padStart(2, '0');

export function periodBounds(kind: ReportKind, anchor: string): { start: string; end: string } {
  const d = parseDateKey(anchor);
  if (kind === 'week') {
    const dow = (d.getDay() + 6) % 7; // Pazartesi = 0
    const start = addDays(anchor, -dow);
    return { start, end: addDays(start, 6) };
  }
  const y = d.getFullYear();
  const m = d.getMonth();
  return { start: `${y}-${pad(m + 1)}-01`, end: `${y}-${pad(m + 1)}-${pad(new Date(y, m + 1, 0).getDate())}` };
}

/** Bir önceki / sonraki dönemin herhangi bir günü. */
export function shiftPeriod(kind: ReportKind, anchor: string, k: number): string {
  if (kind === 'week') return addDays(periodBounds('week', anchor).start, 7 * k);
  const d = parseDateKey(anchor);
  const m = new Date(d.getFullYear(), d.getMonth() + k, 1);
  return `${m.getFullYear()}-${pad(m.getMonth() + 1)}-01`;
}

export function periodLabel(kind: ReportKind, start: string, end: string): string {
  const s = parseDateKey(start);
  const e = parseDateKey(end);
  if (kind === 'month') return `${monthName(s.getMonth())} ${s.getFullYear()}`;
  const sm = monthName(s.getMonth());
  const em = monthName(e.getMonth());
  return sm === em ? `${s.getDate()}–${e.getDate()} ${sm}` : `${s.getDate()} ${sm} – ${e.getDate()} ${em}`;
}

/** Ay sonu raporu ayın son günü, haftalık rapor Pazar günü gösterilir. */
export function reportsDue(today: string): { week: boolean; month: boolean } {
  return { week: parseDateKey(today).getDay() === 0, month: periodBounds('month', today).end === today };
}

export interface ReportInput {
  summaries: Record<string, DayState>;
  logs: PrayerLog[];
  excused: Set<string>;
  /** Bugünün tarihi: bugün ve sonrası "kaçırılan" sayılmaz */
  today: string;
}

export interface PeriodReport {
  kind: ReportKind;
  start: string;
  end: string;
  label: string;
  /** Kapanmış ve mazeretsiz gün sayısı (oranların paydası) */
  closedDays: number;
  completeDays: number;
  perfectDays: number;
  /** Kılınan vakit (vaktinde + kaza), bugün dahil */
  prayed: number;
  onTime: number;
  qada: number;
  congregation: number;
  /** Kapanmış günlerde kılınmayan vakit */
  missed: number;
  /** Kapanmış günlerde olası vakit (5 × gün) */
  possible: number;
  frozenDays: number;
  excusedDays: number;
  missedByPrayer: Record<PrayerKey, number>;
  mostMissed: PrayerKey | null;
  /** Eksiksiz gün oranı (0–1); kapanmış gün yoksa null */
  completeRate: number | null;
  /** Bir önceki dönemin eksiksiz gün oranı */
  prevCompleteRate: number | null;
}

function days(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

function core(kind: ReportKind, start: string, end: string, input: ReportInput) {
  const inRange = input.logs.filter((l) => l.prayerDay >= start && l.prayerDay <= end && !input.excused.has(l.prayerDay));
  const byDay = new Map<string, Set<PrayerKey>>();
  for (const l of inRange) {
    if (!byDay.has(l.prayerDay)) byDay.set(l.prayerDay, new Set());
    byDay.get(l.prayerDay)!.add(l.prayer);
  }
  const missedByPrayer = Object.fromEntries(PRAYERS.map((p) => [p, 0])) as Record<PrayerKey, number>;
  let closedDays = 0, completeDays = 0, perfectDays = 0, frozenDays = 0, excusedDays = 0, missed = 0;
  for (const d of days(start, end)) {
    if (input.excused.has(d)) {
      if (d <= input.today) excusedDays++;
      continue;
    }
    const st = input.summaries[d];
    if (d >= input.today || !st || st === 'in_progress' || st === 'excused') continue;
    closedDays++;
    if (st === 'complete' || st === 'perfect') completeDays++;
    if (st === 'perfect') perfectDays++;
    if (st === 'frozen') frozenDays++;
    const done = byDay.get(d) ?? new Set();
    for (const p of PRAYERS) {
      if (!done.has(p)) {
        missed++;
        missedByPrayer[p]++;
      }
    }
  }
  // Bugün 5/5 tamamsa eksiksiz günlere eklenir (henüz kapanmamış olsa da)
  if (input.today >= start && input.today <= end && !input.excused.has(input.today) && (byDay.get(input.today)?.size ?? 0) >= 5) {
    completeDays++;
    closedDays++;
    if (inRange.filter((l) => l.prayerDay === input.today).every((l) => l.status === 'on_time')) perfectDays++;
  }
  const worst = PRAYERS.reduce<PrayerKey | null>((a, p) => (missedByPrayer[p] > 0 && (!a || missedByPrayer[p] > missedByPrayer[a]) ? p : a), null);
  return {
    kind, start, end,
    label: periodLabel(kind, start, end),
    closedDays, completeDays, perfectDays,
    prayed: inRange.length,
    onTime: inRange.filter((l) => l.status === 'on_time').length,
    qada: inRange.filter((l) => l.status === 'qada').length,
    congregation: inRange.filter((l) => l.congregation).length,
    missed,
    possible: closedDays * 5,
    frozenDays, excusedDays, missedByPrayer,
    mostMissed: worst,
    completeRate: closedDays ? completeDays / closedDays : null,
  };
}

export function buildReport(kind: ReportKind, anchor: string, input: ReportInput): PeriodReport {
  const { start, end } = periodBounds(kind, anchor);
  const cur = core(kind, start, end, input);
  const prev = periodBounds(kind, shiftPeriod(kind, anchor, -1));
  return { ...cur, prevCompleteRate: core(kind, prev.start, prev.end, input).completeRate };
}

/** Raporu hatırlatan bildirimler: Pazar ve ayın son günü 21:00 (aynı güne düşerse yalnız aylık). */
export function reportReminders(fromDay: string, horizonDays: number, now: number): { id: string; at: number; day: string; kind: ReportKind }[] {
  const out: { id: string; at: number; day: string; kind: ReportKind }[] = [];
  for (let i = 0; i < horizonDays; i++) {
    const day = addDays(fromDay, i);
    const due = reportsDue(day);
    if (!due.week && !due.month) continue;
    const at = parseDateKey(day);
    at.setHours(21, 0, 0, 0);
    if (at.getTime() <= now) continue;
    const kind: ReportKind = due.month ? 'month' : 'week';
    out.push({ id: `report:${kind}:${day}`, at: at.getTime(), day, kind });
  }
  return out;
}

// ---------- Takvim renkleri ----------

export type DayMark = 'perfect' | 'complete' | 'missed1' | 'missedMany' | 'excused' | 'none';

/**
 * Takvim hücresi: tüm vakitler kılındıysa yeşil, kazası yapılmamış 1 vakit varsa turuncu, daha fazlası sarı.
 * Yalnızca kapanmış günler renklenir; uygulamayı kullanmadan önceki günler boş kalır. Dondurulan günler de
 * kaçırılan sayısına göre renklenir, üstüne ayrıca kar tanesi konur.
 */
export function dayMark(state: DayState | undefined, doneCount: number, excused: boolean): DayMark {
  if (excused || state === 'excused') return 'excused';
  if (state === 'perfect') return 'perfect';
  if (state === 'complete' || doneCount >= 5) return 'complete';
  if (!state || state === 'in_progress') return 'none';
  const missed = 5 - Math.min(5, doneCount);
  return missed === 1 ? 'missed1' : 'missedMany';
}
