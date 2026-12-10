import React from 'react';
import { View } from 'react-native';
import { LockIcon } from '../components/icons';
import { Card, Screen, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { BADGES } from '../domain/badges';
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
