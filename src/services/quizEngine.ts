import { CATEGORY_LABELS, QuestionCategory, QUESTIONS } from '../content/questions';
import * as repo from '../data/repo';
import { answerPoints, attemptKey, QuizDef, QUIZ_LENGTH, QUIZ_SECONDS, quizQuestionIds, QUIZZES } from '../domain/quiz';
import { XP } from '../domain/xp';
import { ensureSession, serverEnabled, supabase } from './supabase';

// Yarışma motoru. Sunucuda onaylı soru varsa doğru şık cihaza önceden gelmez ve puanı sunucu verir;
// yoksa (sunucu kapalı, sorular henüz onaylanmamış) cihazdaki soru havuzuyla oynanır.

export interface QView {
  index: number;
  total: number;
  text: string;
  choices: string[];
  category: string;
}

export interface AnswerResult {
  correct: boolean;
  correctIndex: number;
  explanation: string;
  source: string | null;
  points: number;
}

export interface ReviewItem extends AnswerResult {
  text: string;
  choices: string[];
  picked: number | null;
}

export type StartResult =
  | { status: 'ok'; question: QView }
  | { status: 'done'; score: number; correctCount: number; review: ReviewItem[] };

export interface QuizEngine {
  readonly kind: 'server' | 'local';
  start(): Promise<StartResult>;
  /** choice = null: süre doldu */
  answer(choice: number | null, secondsLeft: number): Promise<AnswerResult>;
  /** Cevaptan sonra: sıradaki soru ya da null (bitti) */
  next(): Promise<QView | null>;
  score(): { score: number; correctCount: number; total: number };
}

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
const label = (c: string) => CATEGORY_LABELS[c as QuestionCategory] ?? c;

export class LocalQuizEngine implements QuizEngine {
  readonly kind = 'local' as const;
  private ids: number[];
  private attempt: repo.QuizAttempt | null = null;
  private idx = 0;

  /** Denemenin yerel anahtarı (günlük: tarih, konu: 'konu-x:tarih') */
  private key: string;

  constructor(day: string, quiz: QuizDef = QUIZZES[0]) {
    this.ids = quizQuestionIds(quiz, day, QUESTIONS);
    this.key = attemptKey(quiz, day);
  }

  private view(): QView {
    const q = byId.get(this.ids[this.idx])!;
    return { index: this.idx, total: this.ids.length, text: q.text, choices: q.choices, category: label(q.category) };
  }

  async start(): Promise<StartResult> {
    const existing = await repo.getAttempt(this.key);
    if (existing) {
      return {
        status: 'done', score: existing.score, correctCount: existing.correctCount,
        review: existing.answers.map((a) => {
          const q = byId.get(a.questionId)!;
          return { text: q.text, choices: q.choices, picked: a.choice < 0 ? null : a.choice, correct: a.correct,
                   correctIndex: q.correct, explanation: q.explanation, source: q.source, points: 0 };
        }),
      };
    }
    // Deneme başlar başlamaz kaydedilir: uygulama kapatılsa da o günün hakkı kullanılmış sayılır.
    this.attempt = { day: this.key, startedAt: Date.now(), finishedAt: null, score: 0, correctCount: 0, answers: [] };
    await repo.saveAttempt(this.attempt);
    return { status: 'ok', question: this.view() };
  }

  async answer(choice: number | null, secondsLeft: number): Promise<AnswerResult> {
    const a = this.attempt!;
    const q = byId.get(this.ids[this.idx])!;
    const correct = choice === q.correct;
    const points = answerPoints(correct, secondsLeft);
    this.attempt = {
      ...a, score: a.score + points, correctCount: a.correctCount + (correct ? 1 : 0),
      answers: [...a.answers, { questionId: q.id, choice: choice ?? -1, correct, secondsLeft: Math.max(0, secondsLeft) }],
    };
    await repo.saveAttempt(this.attempt);
    if (points > 0) await repo.awardOnce(`quiz:${this.key}:${q.id}`, points, 'quiz', Date.now());
    return { correct, correctIndex: q.correct, explanation: q.explanation, source: q.source, points };
  }

  async next(): Promise<QView | null> {
    if (this.idx + 1 < this.ids.length) {
      this.idx++;
      return this.view();
    }
    const a = this.attempt!;
    let final = { ...a, finishedAt: Date.now() };
    if (a.answers.length === this.ids.length && a.answers.every((x) => x.correct)) {
      final = { ...final, score: final.score + XP.quizAllCorrect };
      await repo.awardOnce(`quiz:${this.key}:all`, XP.quizAllCorrect, 'quiz', Date.now());
    }
    this.attempt = final;
    await repo.saveAttempt(final);
    return null;
  }

  score() {
    return { score: this.attempt?.score ?? 0, correctCount: this.attempt?.correctCount ?? 0, total: this.ids.length };
  }
}

type ServerQ = { index: number; total: number; text: string; choices: string[]; category: string };
type ServerAnswer = {
  ok: boolean; reason?: string; correct: boolean; correct_index: number; explanation: string | null; points: number;
  finished: boolean; next?: ServerQ; score?: number; correct_count?: number;
};

export class ServerQuizEngine implements QuizEngine {
  readonly kind = 'server' as const;
  private attemptId = '';
  private current: ServerQ | null = null;
  private pending: ServerQ | null = null;
  private total = QUIZ_LENGTH;
  private sum = 0;
  private correctCount = 0;
  private finalScore: number | null = null;

  constructor(private day: string) {}

  private static view(q: ServerQ): QView {
    return { index: q.index, total: q.total, text: q.text, choices: q.choices, category: label(q.category) };
  }

  async start(): Promise<StartResult> {
    await ensureSession();
    const { data, error } = await supabase!.rpc('start_quiz', { p_day: this.day });
    if (error) throw new Error(error.message);
    if (!data.ok) {
      if (data.reason === 'done') {
        const { data: today } = await supabase!.rpc('quiz_today', { p_day: this.day });
        return { status: 'done', score: today?.attempt?.score ?? 0, correctCount: today?.attempt?.correct ?? 0, review: [] };
      }
      throw new Error(data.reason);
    }
    this.attemptId = data.attempt_id;
    this.current = data.question;
    this.total = data.question.total;
    // Sunucuda deneme açıldı: yerelde de günün hakkı kullanılmış sayılır
    await repo.saveAttempt({ day: this.day, startedAt: Date.now(), finishedAt: null, score: 0, correctCount: 0, answers: [] });
    return { status: 'ok', question: ServerQuizEngine.view(data.question) };
  }

  async answer(choice: number | null): Promise<AnswerResult> {
    const { data, error } = await supabase!.rpc('answer_quiz', { p_attempt: this.attemptId, p_index: this.current!.index, p_choice: choice });
    if (error) throw new Error(error.message);
    const r = data as ServerAnswer;
    if (!r.ok) throw new Error(r.reason);
    this.sum += r.points;
    if (r.correct) this.correctCount++;
    this.pending = r.next ?? null;
    if (r.finished) {
      this.finalScore = r.score ?? this.sum;
      // Gösterim için yerel defter; asıl puan sunucuda
      await repo.awardOnce(`quiz:${this.day}`, this.finalScore, 'quiz', Date.now());
      await repo.saveAttempt({ day: this.day, startedAt: Date.now(), finishedAt: Date.now(), score: this.finalScore, correctCount: this.correctCount, answers: [] });
    }
    return { correct: r.correct, correctIndex: r.correct_index, explanation: r.explanation ?? '', source: null, points: r.points };
  }

  async next(): Promise<QView | null> {
    if (!this.pending) return null;
    this.current = this.pending;
    this.pending = null;
    return ServerQuizEngine.view(this.current);
  }

  score() {
    return { score: this.finalScore ?? this.sum, correctCount: this.correctCount, total: this.total };
  }
}

/** Sunucu motorunu dener; olmazsa (onaylı soru yok, açılmadı, bağlantı yok) yerel motora düşer. */
export async function openQuiz(day: string, quiz: QuizDef = QUIZZES[0]): Promise<{ engine: QuizEngine; start: StartResult }> {
  // Konu yarışmaları şimdilik yalnızca cihazda (sunucu yalnız günlük yarışmayı puanlar)
  if (serverEnabled && quiz.kind === 'daily') {
    const local = await repo.getAttempt(day);
    if (!local || local.answers.length === 0) {
      const engine = new ServerQuizEngine(day);
      try {
        return { engine, start: await engine.start() };
      } catch {
        // yerel motora düş
      }
    }
  }
  const engine = new LocalQuizEngine(day, quiz);
  return { engine, start: await engine.start() };
}

export { QUIZ_SECONDS };
