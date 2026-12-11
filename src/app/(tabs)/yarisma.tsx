import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Note, Pill, Screen, Section, Title, Txt } from '../../components/ui';
import * as repo from '../../data/repo';
import { attemptKey, QUIZ_LENGTH, QUIZ_OPEN_HOUR, QUIZ_SECONDS, quizDay, QUIZZES } from '../../domain/quiz';
import { formatDuration, longDate } from '../../domain/time';
import { quizBoard } from '../../services/social';
import { useApp } from '../../state/AppContext';
import { useFocusData, useMountTime } from '../../state/useAsync';
import { useTheme } from '../../theme';

/** Y1: Yarışma listesi (günlük + konu yarışmaları) + Y4: arkadaş sıralaması (sunucu yoksa örnek veri). */
export default function QuizLobby() {
  const t = useTheme();
  const { snapshot, settings } = useApp();
  const mountTime = useMountTime();
  const now = snapshot?.now ?? mountTime;
  const day = quizDay(now);
  const opens = new Date(now);
  opens.setHours(QUIZ_OPEN_HOUR, 0, 0, 0);
  const open = now >= opens.getTime();
  const me = settings.profile.nickname || 'Sen';
  const { data } = useFocusData(async () => {
    const attempt = await repo.getAttempt(day);
    const local = attempt && attempt.finishedAt ? attempt.score : null;
    const topics = await Promise.all(QUIZZES.filter((q) => q.kind === 'topic').map(async (q) => [q.id, await repo.getAttempt(attemptKey(q, day))] as const));
    return { attempt, topics: Object.fromEntries(topics), board: await quizBoard(day, me, local) };
  }, [day, me]);
  const attempt = data?.attempt ?? null;
  const serverAttempt = data?.board.attempt;
  const played = !!attempt || !!serverAttempt;
  const score = serverAttempt?.score ?? attempt?.score ?? 0;
  const correct = serverAttempt?.correct ?? attempt?.correctCount ?? 0;
  const board = data?.board.rows ?? [];

  return (
    <Screen>
      <Title>Yarışmalar</Title>
      <Card tone="hero">
        <Txt size={13} weight="bold" color={t.goldBright}>{longDate(day).toUpperCase()} · GÜNDE 1 HAK</Txt>
        <Txt size={22} weight="black" color={t.heroInk}>Herkese aynı {QUIZ_LENGTH} soru</Txt>
        <Txt color={t.heroMuted}>
          Her soru için {QUIZ_SECONDS} saniye. Doğru cevap 10 XP, hızlıysan +5'e kadar bonus; hepsini bilirsen +20. Bir kez başladın mı, geri dönüş yok.
        </Txt>
      </Card>
      {played ? (
        <Card tone="green">
          <Txt>
            Bugünkü yarışmayı oynadın: <Txt weight="black">{score} puan</Txt> ({correct}/{QUIZ_LENGTH} doğru). Yeni sorular yarın {String(QUIZ_OPEN_HOUR).padStart(2, '0')}:00'da.
          </Txt>
        </Card>
      ) : open ? (
        <Button label="Başla" onPress={() => router.push({ pathname: '/yarisma-oyna', params: { quiz: 'gunluk' } })} />
      ) : (
        <Card>
          <Txt weight="bold">Yarışma {String(QUIZ_OPEN_HOUR).padStart(2, '0')}:00'da açılıyor</Txt>
          <Txt muted>{formatDuration(opens.getTime() - now)} kaldı.</Txt>
        </Card>
      )}

      <Section title="Konu yarışmaları">
        <Txt size={13} muted>Her konudan günde {QUIZZES[1].length} soru, her biri için 1 hak. Sıralamaya girmez, XP kazandırır.</Txt>
        {QUIZZES.filter((qz) => qz.kind === 'topic').map((qz) => {
          const a = data?.topics[qz.id] ?? null;
          // Başlanan deneme hakkı kullanır (uygulama kapatılsa da); basınca sonuç ve açıklamalar açılır
          const done = !!a;
          return (
            <Pressable
              key={qz.id}
              onPress={() => router.push({ pathname: '/yarisma-oyna', params: { quiz: qz.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${qz.title} yarışması${done ? ', bugün oynandı, sonuçları gör' : ''}`}
            >
              <Card tone={done ? 'green' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: done ? t.green : t.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt weight="black" color={done ? '#FFFFFF' : t.green}>{done ? '✓' : qz.length}</Txt>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="extrabold">{qz.title}</Txt>
                  <Txt size={13} muted>{qz.description}</Txt>
                </View>
                {done ? (
                  <Txt weight="black">{a!.score} puan</Txt>
                ) : (
                  <Pill><Txt size={12} weight="extrabold">Oyna</Txt></Pill>
                )}
              </Card>
            </Pressable>
          );
        })}
      </Section>

      <Section title="Arkadaşlar · günün yarışması">
        <Card>
          {board.length === 0 ? <Txt muted>Bugün henüz oynayan arkadaşın yok.</Txt> : null}
          {board.map((b, i) => (
            <View key={`${b.name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, backgroundColor: b.me ? t.greenSoft : 'transparent' }}>
              <Txt weight="black" style={{ width: 22 }}>{i + 1}</Txt>
              <Txt weight="bold" style={{ flex: 1 }}>{b.name}</Txt>
              <Txt weight="black">{b.score}</Txt>
            </View>
          ))}
          <Txt size={12} muted>Sıralamada yalnızca yarışma puanı görünür; namaz istatistiklerin gizli kalır.</Txt>
          {data?.board.demo ? <Txt size={12} muted>Örnek veri: sunucu bağlantısı yok ya da sorular henüz onaylanmadı.</Txt> : null}
        </Card>
      </Section>
      <Note>Sorular kaynaklıdır ve yayından önce ilahiyatçı onayından geçecek. Reklam alanı yalnızca sonuç ekranında (6. aşama).</Note>
    </Screen>
  );
}
