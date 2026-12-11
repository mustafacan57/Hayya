import { MarkStatus } from './types';

/** 1. aşama planındaki XP tablosu. Değerler başlangıç önerisidir. */
export const XP = {
  onTime: 10,
  congregationBonus: 5,
  qada: 5,
  dayComplete: 20,
  perfectBonus: 10,
  freezeCost: 200,
  quizCorrect: 10,
  quizSpeedMax: 5,
  quizAllCorrect: 20,
  friendStreakDay: 10,
  /** Ödüllü reklam; Namaz Yıldızları puanına sayılmaz. */
  adReward: 20,
} as const;

export const STREAK_MILESTONES: Record<number, number> = { 7: 50, 30: 200, 100: 500, 365: 2000 };

export function prayerXp(status: MarkStatus, congregation: boolean): number {
  if (status === 'qada') return XP.qada;
  return XP.onTime + (congregation ? XP.congregationBonus : 0);
}
