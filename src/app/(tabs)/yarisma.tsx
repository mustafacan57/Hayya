import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Button, Card, Note, Screen, Section, Title, Txt } from '../../components/ui';
import { DEMO_FRIENDS, demoQuizScore } from '../../content/demoFriends';
import * as repo from '../../data/repo';
import { QUIZ_LENGTH, QUIZ_OPEN_HOUR, QUIZ_SECONDS, quizDay } from '../../domain/quiz';
import { formatDuration, longDate } from '../../domain/time';
import { useApp } from '../../state/AppContext';
import { useFocusData, useMountTime } from '../../state/useAsync';
import { useTheme } from '../../theme';

/** Y1: Yarışma lobisi + Y4: arkadaş sıralaması (örnek veri). */
export default function QuizLobby() {
  const t = useTheme();
  const { snapshot, settings } = useApp();
  const mountTime = useMountTime();
  const now = snapshot?.now ?? mountTime;
  const day = quizDay(now);
  const opens = new Date(now);
  opens.setHours(QUIZ_OPEN_HOUR, 0, 0, 0);
  const open = now >= opens.getTime();
  const { data: attempt } = useFocusData(() => repo.getAttempt(day), [day]);
  const played = !!attempt;
  const me = settings.profile.nickname || 'Sen';
  const board = [
    ...DEMO_FRIENDS.map((f) => ({ name: f.name, score: demoQuizScore(f.id, day), me: false })),
    ...(played ? [{ name: me, score: attempt!.score, me: true }] : []),
  ].sort((a, b) => b.score - a.score);

  return (
    <Screen>
      <Title>Günün yarışması</Title>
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
            Bugünkü yarışmayı oynadın: <Txt weight="black">{attempt!.score} puan</Txt> ({attempt!.correctCount}/{attempt!.answers.length} doğru). Yeni sorular yarın {String(QUIZ_OPEN_HOUR).padStart(2, '0')}:00'da.
          </Txt>
        </Card>
      ) : open ? (
        <Button label="Başla" onPress={() => router.push('/yarisma-oyna')} />
      ) : (
        <Card>
          <Txt weight="bold">Yarışma {String(QUIZ_OPEN_HOUR).padStart(2, '0')}:00'da açılıyor</Txt>
          <Txt muted>{formatDuration(opens.getTime() - now)} kaldı.</Txt>
        </Card>
      )}

      <Section title="Arkadaşlar · bugün">
        <Card>
          {board.map((b, i) => (
            <View key={b.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, backgroundColor: b.me ? t.greenSoft : 'transparent' }}>
              <Txt weight="black" style={{ width: 22 }}>{i + 1}</Txt>
              <Txt weight="bold" style={{ flex: 1 }}>{b.name}</Txt>
              <Txt weight="black">{b.score}</Txt>
            </View>
          ))}
          <Txt size={12} muted>Sıralamada yalnızca yarışma puanı görünür; namaz istatistiklerin gizli kalır.</Txt>
          <Txt size={12} muted>Örnek veri: arkadaşlar ve sıralama 5. aşamada sunucuya bağlanacak.</Txt>
        </Card>
      </Section>
      <Note>Sorular kaynaklıdır ve yayından önce ilahiyatçı onayından geçecek. Reklam alanı yalnızca sonuç ekranında (6. aşama).</Note>
    </Screen>
  );
}
