import { addDays, weekKey } from './time';
import { DayState, PrayerLog } from './types';

export const MAX_FREEZES = 2;

export interface StreakState {
  current: number;
  longest: number;
  /** Kapatılıp sonucu yazılmış son namaz günü. */
  lastClosedDay: string | null;
  freezesOwned: number;
  /** Dondurucunun en son kullanıldığı haftanın anahtarı (pazartesi). */
  lastFreezeWeek: string | null;
  /** Seri hiç kopmadan önceki en yüksek değer; "Geri Dönüş" rozeti için. */
  brokenOnce: boolean;
}

export const initialStreak = (startDay: string): StreakState => ({
  current: 0,
  longest: 0,
  lastClosedDay: addDays(startDay, -1),
  freezesOwned: 1, // ilk hafta 1 hediye
  lastFreezeWeek: null,
  brokenOnce: false,
});

export interface DayInput {
  day: string;
  doneCount: number;
  onTimeCount: number;
  excused: boolean;
}

export type StreakEvent =
  | { type: 'freeze_used'; day: string }
  | { type: 'broken'; day: string; lost: number };

/** Bir günün özeti (gün henüz bitmemişse in_progress). */
export function dayState(input: Omit<DayInput, 'day'>, closed: boolean): DayState {
  if (input.excused) return 'excused';
  if (input.doneCount >= 5) return input.onTimeCount >= 5 ? 'perfect' : 'complete';
  return closed ? 'broken' : 'in_progress';
}

export function summarize(logs: PrayerLog[]): { doneCount: number; onTimeCount: number } {
  return {
    doneCount: logs.length,
    onTimeCount: logs.filter((l) => l.status === 'on_time').length,
  };
}

/**
 * Biten bir namaz gününü seriye işler.
 * - 5/5 (kaza dahil): +1
 * - Mazeret: korunur, artmaz, dondurucu harcanmaz
 * - Eksik + dondurucu var + bu hafta kullanılmamış: korunur (frozen)
 * - Aksi halde sıfırlanır; en uzun seri saklanır
 */
export function closeDay(
  state: StreakState,
  input: DayInput,
): { state: StreakState; result: DayState; events: StreakEvent[] } {
  const s = { ...state, lastClosedDay: input.day };
  const result = dayState(input, true);
  const events: StreakEvent[] = [];
  if (result === 'perfect' || result === 'complete') {
    s.current += 1;
    s.longest = Math.max(s.longest, s.current);
    return { state: s, result, events };
  }
  if (result === 'excused') return { state: s, result, events };

  const wk = weekKey(input.day);
  if (s.freezesOwned > 0 && s.lastFreezeWeek !== wk && s.current > 0) {
    s.freezesOwned -= 1;
    s.lastFreezeWeek = wk;
    events.push({ type: 'freeze_used', day: input.day });
    return { state: s, result: 'frozen', events };
  }
  if (s.current > 0) {
    events.push({ type: 'broken', day: input.day, lost: s.current });
    s.brokenOnce = true;
  }
  s.current = 0;
  return { state: s, result: 'broken', events };
}

/** Ekranda gösterilen seri: bugün 5/5 olduysa iyimser olarak +1. */
export function displayStreak(state: StreakState, todayDone: number, todayExcused: boolean): number {
  return state.current + (todayDone >= 5 && !todayExcused ? 1 : 0);
}

export function canUseFreezeThisWeek(state: StreakState, today: string): boolean {
  return state.lastFreezeWeek !== weekKey(today);
}
