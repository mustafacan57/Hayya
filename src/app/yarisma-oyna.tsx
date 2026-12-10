import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, ProgressBar, Screen, Txt } from '../components/ui';
import { CATEGORY_LABELS, QUESTIONS } from '../content/questions';
import * as repo from '../data/repo';
import { answerPoints, dailyQuestionIds, QUIZ_SECONDS, quizDay } from '../domain/quiz';
import { XP } from '../domain/xp';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

/**
 * Y2 soru ekranı + Y3 sonuç. Bu aşamada sorular ve doğru şık cihazda; 5. aşamada cevap Edge Function'da
 * kontrol edilecek ve doğru şık istemciye önceden gönderilmeyecek.
 * Deneme başlar başlamaz kaydedilir: uygulama kapatılsa da o günün hakkı kullanılmış sayılır.
 */
export default function QuizPlay() {
  const t = useTheme();
  const { refresh } = useApp();
  const [day] = useState(() => quizDay(Date.now()));
  const ids = useMemo(() => dailyQuestionIds(day, QUESTIONS.map((q) => q.id)), [day]);
  const [attempt, setAttempt] = useState<repo.QuizAttempt | null>(null);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(QUIZ_SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    (async () => {
      const existing = await repo.getAttempt(day);
      if (existing) {
        setBlocked(true);
        setAttempt(existing);
        return;
      }
      const a: repo.QuizAttempt = { day, startedAt: Date.now(), finishedAt: null, score: 0, correctCount: 0, answers: [] };
      await repo.saveAttempt(a);
      setAttempt(a);
    })();
  }, [day]);

  const q = byId.get(ids[idx])!;

  const answerRef = useRef<(choice: number) => void>(() => {});
  const running = !!attempt && !blocked && !done && picked === null;
  useEffect(() => {
    if (!running) return;
    const deadline = Date.now() + QUIZ_SECONDS * 1000;
    timer.current = setInterval(() => {
      const remaining = Math.ceil((deadline - Date.now()) / 1000);
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) answerRef.current(-1);
    }, 250);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [running, idx]);

  const answer = async (choice: number) => {
    if (!attempt || picked !== null) return;
    if (timer.current) clearInterval(timer.current);
    setPicked(choice);
    const correct = choice === q.correct;
    const pts = answerPoints(correct, left);
    const next: repo.QuizAttempt = {
      ...attempt,
      score: attempt.score + pts,
      correctCount: attempt.correctCount + (correct ? 1 : 0),
      answers: [...attempt.answers, { questionId: q.id, choice, correct, secondsLeft: Math.max(0, left) }],
    };
    setAttempt(next);
    await repo.saveAttempt(next);
    if (pts > 0) await repo.awardOnce(`quiz:${day}:${q.id}`, pts, 'quiz', Date.now());
  };

  useEffect(() => {
    answerRef.current = answer;
  });

  const finish = async () => {
    if (!attempt) return;
    let final = { ...attempt, finishedAt: Date.now() };
    if (attempt.answers.length === ids.length && attempt.answers.every((a) => a.correct)) {
      final = { ...final, score: final.score + XP.quizAllCorrect };
      await repo.awardOnce(`quiz:${day}:all`, XP.quizAllCorrect, 'quiz', Date.now());
    }
    await repo.saveAttempt(final);
    setAttempt(final);
    setDone(true);
    refresh();
  };

  const nextQ = () => {
    if (idx + 1 < ids.length) {
      setIdx(idx + 1);
      setPicked(null);
      setLeft(QUIZ_SECONDS);
    } else finish();
  };

  if (!attempt) return <Screen><Txt muted>Hazırlanıyor...</Txt></Screen>;

  if (blocked || done) {
    return (
      <Screen edges={['bottom']}>
        <Card tone="hero" style={{ alignItems: 'center' }}>
          <Txt size={48} weight="black" color={t.heroInk}>{attempt.score}</Txt>
          <Txt color={t.heroMuted}>puan · {attempt.correctCount}/{ids.length} doğru</Txt>
        </Card>
        {blocked && !done ? <Txt muted>Bugünkü hakkını kullandın. Yeni sorular yarın.</Txt> : null}
        {attempt.answers.map((a) => {
          const qq = byId.get(a.questionId)!;
          return (
            <Card key={a.questionId} tone={a.correct ? 'green' : undefined}>
              <Txt weight="black">{a.correct ? 'Doğru' : a.choice === -1 ? 'Süre doldu' : 'Olmadı'} · {qq.text}</Txt>
              <Txt>Cevap: {qq.choices[qq.correct]}. {qq.explanation}</Txt>
              <Txt size={12} muted>Kaynak: {qq.source}</Txt>
            </Card>
          );
        })}
        <Button label="Lobiye dön" onPress={() => router.back()} />
      </Screen>
    );
  }

  const answered = picked !== null;
  const ok = answered && picked === q.correct;
  return (
    <Screen edges={['bottom']}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt weight="black">Soru {idx + 1}/{ids.length}</Txt>
        <Txt weight="black" color={left <= 5 ? t.red : t.ink} accessibilityLiveRegion="polite">{Math.max(0, left)} sn</Txt>
      </View>
      <ProgressBar value={Math.max(0, left) / QUIZ_SECONDS} color={left <= 5 ? t.red : t.green} />
      <Txt size={13} weight="bold" color={t.gold}>{CATEGORY_LABELS[q.category]}</Txt>
      <Txt size={22} weight="black">{q.text}</Txt>
      <View style={{ gap: 10 }}>
        {q.choices.map((c, i) => {
          let bg = t.card;
          let bd = t.line;
          if (answered && i === q.correct) {
            bg = t.greenSoft;
            bd = t.green;
          } else if (answered && i === picked) {
            bg = t.redSoft;
            bd = t.red;
          }
          return (
            <Pressable
              key={i}
              disabled={answered}
              onPress={() => answer(i)}
              accessibilityRole="button"
              style={{ minHeight: 56, borderRadius: 16, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: bg, borderWidth: 2, borderColor: bd }}
            >
              <Txt size={16} weight="extrabold">{c}</Txt>
            </Pressable>
          );
        })}
      </View>
      {answered ? (
        <>
          <Card tone={ok ? 'green' : undefined}>
            <Txt>
              <Txt weight="black">{ok ? 'Doğru! ' : picked === -1 ? 'Süre doldu. ' : 'Olmadı. '}</Txt>
              {q.explanation}
            </Txt>
            <Txt size={12} muted>Kaynak: {q.source}</Txt>
          </Card>
          <Button label={idx + 1 < ids.length ? 'Sonraki soru' : 'Sonucu gör'} onPress={nextQ} />
        </>
      ) : null}
    </Screen>
  );
}
