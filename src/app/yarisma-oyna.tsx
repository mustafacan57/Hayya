import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ResultAdBanner } from '../components/AdBanner';
import { Button, Card, ProgressBar, Screen, Txt } from '../components/ui';
import { quizById, quizDay } from '../domain/quiz';
import { AnswerResult, openQuiz, QUIZ_SECONDS, QuizEngine, QView, ReviewItem } from '../services/quizEngine';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

/**
 * Y2 soru ekranı + Y3 sonuç. Sunucuda onaylı sorular varsa cevap sunucuda kontrol edilir ve doğru şık
 * cihaza önceden gelmez; yoksa cihazdaki soru havuzuyla oynanır (quizEngine).
 */
export default function QuizPlay() {
  const t = useTheme();
  const { refresh } = useApp();
  const params = useLocalSearchParams<{ quiz?: string }>();
  const quiz = quizById(params.quiz);
  const [day] = useState(() => quizDay(Date.now()));
  const header = <Stack.Screen options={{ title: quiz.title }} />;
  const engine = useRef<QuizEngine | null>(null);
  const [q, setQ] = useState<QView | null>(null);
  const [left, setLeft] = useState(QUIZ_SECONDS);
  const [picked, setPicked] = useState<number | null | undefined>(undefined); // undefined = cevaplanmadı, null = süre doldu
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [review, setReview] = useState<ReviewItem[]>([]);
  const [summary, setSummary] = useState<{ score: number; correctCount: number; total: number; blocked: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    openQuiz(day, quiz).then(({ engine: e, start }) => {
      if (!alive) return;
      engine.current = e;
      if (start.status === 'done') {
        setReview(start.review);
        setSummary({ score: start.score, correctCount: start.correctCount, total: quiz.length, blocked: true });
      } else setQ(start.question);
    }).catch((e) => setError(String(e)));
    return () => {
      alive = false;
    };
  }, [day, quiz]);

  const answerRef = useRef<(choice: number | null) => void>(() => {});
  const running = !!q && picked === undefined && !summary;
  useEffect(() => {
    if (!running) return;
    const deadline = Date.now() + QUIZ_SECONDS * 1000;
    const timer = setInterval(() => {
      const remaining = Math.ceil((deadline - Date.now()) / 1000);
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) answerRef.current(null);
    }, 250);
    return () => clearInterval(timer);
  }, [running, q?.index]);

  const answer = async (choice: number | null) => {
    if (!engine.current || !q || picked !== undefined || busy) return;
    setPicked(choice);
    setBusy(true);
    try {
      const r = await engine.current.answer(choice, left);
      setResult(r);
      setReview((prev) => [...prev, { ...r, text: q.text, choices: q.choices, picked: choice }]);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    answerRef.current = answer;
  });

  const nextQ = async () => {
    const e = engine.current!;
    const n = await e.next();
    if (n) {
      setQ(n);
      setPicked(undefined);
      setResult(null);
      setLeft(QUIZ_SECONDS);
    } else {
      setSummary({ ...e.score(), blocked: false });
      refresh();
    }
  };

  if (error) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <Txt>Yarışma şu an açılamadı. İnternet bağlantını kontrol edip tekrar dene.</Txt>
        <Button label="Yarışmalara dön" onPress={() => router.back()} />
      </Screen>
    );
  }
  if (!q && !summary) return <Screen>{header}<Txt muted>Hazırlanıyor...</Txt></Screen>;

  if (summary) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <Card tone="hero" style={{ alignItems: 'center' }}>
          <Txt size={48} weight="black" color={t.heroInk}>{summary.score}</Txt>
          <Txt color={t.heroMuted}>puan · {summary.correctCount}/{summary.total} doğru</Txt>
        </Card>
        {summary.blocked ? <Txt muted>Bugünkü hakkını kullandın. Yeni sorular yarın.</Txt> : null}
        {review.map((a, i) => (
          <Card key={i} tone={a.correct ? 'green' : undefined}>
            <Txt weight="black">{a.correct ? 'Doğru' : a.picked === null ? 'Süre doldu' : 'Olmadı'} · {a.text}</Txt>
            <Txt>Cevap: {a.choices[a.correctIndex]}. {a.explanation}</Txt>
            {a.source ? <Txt size={12} muted>Kaynak: {a.source}</Txt> : null}
          </Card>
        ))}
        <Button label="Yarışmalara dön" onPress={() => router.back()} />
        <ResultAdBanner />
      </Screen>
    );
  }

  const cur = q!;
  const answered = picked !== undefined;
  const ok = !!result?.correct;
  return (
    <Screen edges={['bottom']}>
        {header}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt weight="black">Soru {cur.index + 1}/{cur.total}</Txt>
        <Txt weight="black" color={left <= 5 ? t.red : t.ink} accessibilityLiveRegion="polite">{Math.max(0, left)} sn</Txt>
      </View>
      <ProgressBar value={Math.max(0, left) / QUIZ_SECONDS} color={left <= 5 ? t.red : t.green} />
      <Txt size={13} weight="bold" color={t.gold}>{cur.category}</Txt>
      <Txt size={22} weight="black">{cur.text}</Txt>
      <View style={{ gap: 10 }}>
        {cur.choices.map((c, i) => {
          let bg = t.card;
          let bd = t.line;
          if (result && i === result.correctIndex) {
            bg = t.greenSoft;
            bd = t.green;
          } else if (answered && i === picked) {
            bg = result ? t.redSoft : t.card;
            bd = result ? t.red : t.gold;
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
      {result ? (
        <>
          <Card tone={ok ? 'green' : undefined}>
            <Txt>
              <Txt weight="black">{ok ? `Doğru! +${result.points} ` : picked === null ? 'Süre doldu. ' : 'Olmadı. '}</Txt>
              {result.explanation}
            </Txt>
            {result.source ? <Txt size={12} muted>Kaynak: {result.source}</Txt> : null}
          </Card>
          <Button label={cur.index + 1 < cur.total ? 'Sonraki soru' : 'Sonucu gör'} onPress={nextQ} />
        </>
      ) : answered ? (
        <Txt muted>Kontrol ediliyor...</Txt>
      ) : null}
    </Screen>
  );
}
