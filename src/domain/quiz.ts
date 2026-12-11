import { XP } from './xp';

export const QUIZ_LENGTH = 7;
export const QUIZ_SECONDS = 20;
export const QUIZ_OPEN_HOUR = 10; // Türkiye saatiyle 10:00 (varsayım)

/** Tarihten türetilen deterministik tohumlu karıştırma: herkes aynı günü aynı sorularla oynar. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function dailyQuestionIds(day: string, ids: number[], n = QUIZ_LENGTH): number[] {
  return seededShuffle(ids, 'hayya-quiz-' + day).slice(0, n);
}

/** Doğru cevap 10 + hız bonusu (kalan her 4 sn için 1, en fazla 5). */
export function answerPoints(correct: boolean, secondsLeft: number): number {
  if (!correct) return 0;
  return XP.quizCorrect + Math.min(XP.quizSpeedMax, Math.floor(Math.max(0, secondsLeft) / 4));
}

export function quizTotal(answers: { correct: boolean; secondsLeft: number }[], length = QUIZ_LENGTH): number {
  const base = answers.reduce((sum, a) => sum + answerPoints(a.correct, a.secondsLeft), 0);
  const all = answers.length === length && answers.every((a) => a.correct);
  return base + (all ? XP.quizAllCorrect : 0);
}

/** Yarışma günü takvim günüdür (10:00'da açılır), namaz günü değil. */
export function quizDay(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ---------- Yarışma listesi ----------

export type QuizCategory = 'siyer' | 'kuran' | 'fikih' | 'dini_gunler' | 'ahlak';

export interface QuizDef {
  id: string;
  title: string;
  description: string;
  /** daily: herkese aynı sorular, sıralamalı, sunucuda puanlanabilir. topic: tek konudan, yalnız cihazda. */
  kind: 'daily' | 'topic';
  length: number;
  category?: QuizCategory;
  /** Sıralamada (arkadaş tablosu) görünür mü */
  ranked: boolean;
}

export const TOPIC_QUIZ_LENGTH = 5;

/**
 * Yarışma kataloğu. Yeni yarışma eklemek için buraya bir satır yeterli; lobi listeyi buradan çizer.
 * Konu yarışmaları her gün o konunun havuzundan tohumlu seçilir, günde 1 hak.
 */
export const QUIZZES: QuizDef[] = [
  { id: 'gunluk', title: 'Günün yarışması', description: 'Herkese aynı sorular, arkadaş sıralaması', kind: 'daily', length: QUIZ_LENGTH, ranked: true },
  { id: 'konu-siyer', title: 'Siyer', description: "Peygamberimizin hayatı", kind: 'topic', length: TOPIC_QUIZ_LENGTH, category: 'siyer', ranked: false },
  { id: 'konu-kuran', title: "Kur'an ve kıssalar", description: 'Sureler, peygamber kıssaları', kind: 'topic', length: TOPIC_QUIZ_LENGTH, category: 'kuran', ranked: false },
  { id: 'konu-fikih', title: 'Fıkıh temelleri', description: 'Abdest, namaz, oruç', kind: 'topic', length: TOPIC_QUIZ_LENGTH, category: 'fikih', ranked: false },
  { id: 'konu-dini-gunler', title: 'Dini günler', description: 'Kandiller, bayramlar, mübarek geceler', kind: 'topic', length: TOPIC_QUIZ_LENGTH, category: 'dini_gunler', ranked: false },
  { id: 'konu-ahlak', title: 'Ahlak', description: 'Güzel davranışlar, hadislerden öğütler', kind: 'topic', length: TOPIC_QUIZ_LENGTH, category: 'ahlak', ranked: false },
];

export function quizById(id: string | undefined | null): QuizDef {
  return QUIZZES.find((q) => q.id === id) ?? QUIZZES[0];
}

/** Denemenin yerel anahtarı. Günlük yarışma eski kayıtlarla uyumlu kalsın diye yalnızca tarih. */
export function attemptKey(quiz: QuizDef, day: string): string {
  return quiz.kind === 'daily' ? day : `${quiz.id}:${day}`;
}

/** Yarışmanın o günkü soruları. Günlük: tüm havuzdan; konu: yalnız o kategoriden. */
export function quizQuestionIds(quiz: QuizDef, day: string, pool: { id: number; category: string }[]): number[] {
  if (quiz.kind === 'daily') return dailyQuestionIds(day, pool.map((q) => q.id), quiz.length);
  const ids = pool.filter((q) => q.category === quiz.category).map((q) => q.id);
  return seededShuffle(ids, `hayya-${quiz.id}-${day}`).slice(0, Math.min(quiz.length, ids.length));
}
