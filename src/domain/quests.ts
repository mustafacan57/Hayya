import { PrayerKey } from './types';

export interface QuestInput {
  marks: { prayer: PrayerKey; status: 'on_time' | 'qada'; congregation: boolean }[];
  quizPlayed: boolean;
  excused: boolean;
}

export interface Quest {
  code: string;
  title: string;
  xp: number;
  done: boolean;
}

const ROTATING: { code: string; title: string; xp: number; prayer: PrayerKey }[] = [
  { code: 'fajr_on_time', title: 'Sabahı vaktinde kıl', xp: 20, prayer: 'fajr' },
  { code: 'asr_on_time', title: 'İkindiyi vaktinde kıl', xp: 15, prayer: 'asr' },
  { code: 'isha_on_time', title: 'Yatsıyı vaktinde kıl', xp: 15, prayer: 'isha' },
  { code: 'maghrib_on_time', title: 'Akşamı vaktinde kıl', xp: 15, prayer: 'maghrib' },
];

/** Günde 3 görev. Mazeret modunda namaz görevleri gösterilmez, yalnızca yarışma görevi kalır. */
export function dailyQuests(dayIndex: number, input: QuestInput): Quest[] {
  const quiz: Quest = { code: 'play_quiz', title: 'Günün yarışmasını oyna', xp: 15, done: input.quizPlayed };
  if (input.excused) return [quiz];
  const r = ROTATING[Math.abs(dayIndex) % ROTATING.length];
  return [
    { code: 'first_mark', title: 'Bugün ilk namazını işaretle', xp: 10, done: input.marks.length > 0 },
    { code: r.code, title: r.title, xp: r.xp, done: input.marks.some((m) => m.prayer === r.prayer && m.status === 'on_time') },
    quiz,
  ];
}
