import React from 'react';
import { View } from 'react-native';
import { LockIcon } from '../components/icons';
import { Card, Screen, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { BADGES } from '../domain/badges';
import { CUP_LABEL, formatCount, ZIKIR_MILESTONES } from '../domain/zikir';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

/** P2: Rozetler. Gizli rozetler kazanılana kadar "?" görünür; Cuma Buluşması kilitli gösterilmez. */
export default function Badges() {
  const t = useTheme();
  const { data: earned } = useFocusData(() => repo.earnedBadges(), []);
  const cats = [...new Set(BADGES.map((b) => b.category))];
  return (
    <Screen edges={['bottom']}>
      <Txt muted>Rozetlerin yalnızca sana görünür. Mazeret modundaki günler hiçbir rozeti bozmaz.</Txt>
      <View style={{ gap: 8 }}>
        <Txt weight="black" size={17}>Zikir kupaları</Txt>
        <Txt size={13} muted>Zikirmatikteki toplam sayına göre. XP vermez, yalnızca sana görünür.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ZIKIR_MILESTONES.map((m) => {
            const got = !!earned?.[m.code];
            return (
              <Card key={m.code} tone={got ? 'green' : undefined} style={{ width: '48%', flexGrow: 1, alignItems: 'center', gap: 6 }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: got ? m.color : t.line, alignItems: 'center', justifyContent: 'center' }}>
                  {got ? <Txt size={26}>🏆</Txt> : <LockIcon />}
                </View>
                <Txt weight="extrabold" center>{m.name}</Txt>
                <Txt size={12} muted center>{CUP_LABEL[m.cup]} · {formatCount(m.at)}</Txt>
              </Card>
            );
          })}
        </View>
      </View>
      {cats.map((c) => (
        <View key={c} style={{ gap: 8 }}>
          <Txt weight="black" size={17}>{c}</Txt>
          {BADGES.filter((b) => b.category === c).map((b) => {
            const got = !!earned?.[b.code];
            if (!got && b.hiddenUntilEarned) return null;
            const hidden = !got && b.secret;
            return (
              <Card key={b.code} tone={got ? 'green' : undefined} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: got ? t.goldBright : t.line, alignItems: 'center', justifyContent: 'center' }}>
                  {got ? <Txt size={20}>🏅</Txt> : <LockIcon />}
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt weight="extrabold">{hidden ? 'Gizli rozet' : b.name}</Txt>
                  <Txt size={13} muted>{hidden ? 'Sürpriz! Keşfetmeye devam et.' : b.how}</Txt>
                  {!got && !hidden && b.needsServer ? <Txt size={12} muted>Arkadaş özellikleriyle açılacak (5. aşama).</Txt> : null}
                </View>
                <Txt weight="black" color={t.gold} size={13}>{b.xp} XP</Txt>
              </Card>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
