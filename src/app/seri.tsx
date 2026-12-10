import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { FlameIcon, SnowIcon } from '../components/icons';
import { Button, Card, Screen, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { canUseFreezeThisWeek, MAX_FREEZES } from '../domain/streak';
import { shortDate } from '../domain/time';
import { STREAK_MILESTONES } from '../domain/xp';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

const SOURCE: Record<string, string> = { gift: 'Hoş geldin hediyesi', xp: 'XP ile alındı', ad: 'Reklam', premium: 'Premium', auto: 'Otomatik kullanıldı' };

/** T3: Seri ve dondurucu. */
export default function StreakScreen() {
  const t = useTheme();
  const { snapshot: s } = useApp();
  const { data: events } = useFocusData(() => repo.freezeEvents(), [s?.streakState.freezesOwned]);
  if (!s) return null;
  const st = s.streakState;
  const nextMilestone = Object.keys(STREAK_MILESTONES).map(Number).find((m) => m > s.streak);
  const weekFree = canUseFreezeThisWeek(st, s.day.date);

  return (
    <Screen edges={['bottom']}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <FlameIcon size={72} />
        <View style={{ flex: 1 }}>
          <Txt size={44} weight="black">{s.streak}</Txt>
          <Txt muted>günlük seri · en uzun {Math.max(st.longest, s.streak)} gün</Txt>
          {nextMilestone ? <Txt size={13} muted>{nextMilestone} güne {nextMilestone - s.streak} gün kaldı (+{STREAK_MILESTONES[nextMilestone]} XP)</Txt> : null}
        </View>
      </Card>

      <Card tone="ice">
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <SnowIcon />
          <View style={{ flex: 1 }}>
            <Txt weight="black">Seri dondurucu: {st.freezesOwned}/{MAX_FREEZES}</Txt>
            <Txt size={14} muted>Haftada en fazla 1 kez, eksik günde ertesi İmsak'ta otomatik kullanılır. {weekFree ? 'Bu hafta kullanılmadı.' : 'Bu haftaki hak kullanıldı; pazartesi İmsak\'ta yenilenir.'}</Txt>
          </View>
        </View>
        <Button label="Markete git" variant="ice" onPress={() => router.push('/market')} />
        <Txt size={12} muted>Dondurucu yalnızca uygulamadaki seriyi korur; kılınamayan namazın kazası ayrıca hatırlatılır.</Txt>
      </Card>

      <Card>
        <Txt weight="black">Seri kuralları</Txt>
        <Txt size={14}>• 5/5 (kaza dahil): seri +1. Hepsi vaktindeyse "mükemmel gün".</Txt>
        <Txt size={14}>• Eksik gün + dondurucu (haftada 1): seri korunur, artmaz.</Txt>
        <Txt size={14}>• Mazeret modu: seri korunur, artmaz; dondurucu harcanmaz.</Txt>
        <Txt size={14}>• Aksi halde seri sıfırlanır; en uzun serin saklanır.</Txt>
      </Card>

      {events?.length ? (
        <Card>
          <Txt weight="black">Dondurucu geçmişi</Txt>
          {events.map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt>{e.kind === 'use' ? 'Kullanıldı' : 'Eklendi'} · {SOURCE[e.source] ?? e.source}</Txt>
              <Txt muted>{e.day ? shortDate(e.day) : new Date(e.created_at).toLocaleDateString('tr-TR')}</Txt>
            </View>
          ))}
        </Card>
      ) : null}
      <Txt size={12} muted center color={t.muted}>Seri bu aşamada cihazda hesaplanıyor; 5. aşamada sunucu tetikleyicisi kesin değeri verecek.</Txt>
    </Screen>
  );
}
