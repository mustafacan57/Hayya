import React from 'react';
import { View } from 'react-native';
import { Medallion } from '../components/geo';
import { Card, Screen, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { BADGES } from '../domain/badges';
import { CUP_LABEL, formatCount, ZIKIR_MILESTONES } from '../domain/zikir';
import { useFocusData } from '../state/useAsync';
import { DISPLAY, useTheme } from '../theme';

/** P2: Rozetler. Gizli rozetler kazanılana kadar "?" görünür; Cuma Buluşması kilitli gösterilmez. */
export default function Badges() {
  const t = useTheme();
  const { data: earned } = useFocusData(() => repo.earnedBadges(), []);
  const cats = [...new Set(BADGES.map((b) => b.category))];
  return (
    <Screen edges={['bottom']}>
      <Txt muted>Rozetlerin yalnızca sana görünür. Mazeret modundaki günler hiçbir rozeti bozmaz.</Txt>
      <View style={{ gap: 8 }}>
        <Txt size={21} style={{ fontFamily: DISPLAY, lineHeight: 28 }} accessibilityRole="header">Zikir kupaları</Txt>
        <Txt size={13} muted>Zikirmatikteki toplam sayına göre. XP vermez, yalnızca sana görünür.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ZIKIR_MILESTONES.map((m) => {
            const got = !!earned?.[m.code];
            return (
              <Card key={m.code} tone={got ? 'green' : undefined} style={{ width: '48%', flexGrow: 1, alignItems: 'center', gap: 6 }}>
                <Medallion size={56} earned={got} glyph="cup" tint={got ? m.color : t.gold} line={t.dark ? '#3A5A4E' : '#CFC5AE'} center={t.dark ? '#0A3629' : '#0F4C3A'} />
                <Txt weight="extrabold" center>{m.name}</Txt>
                <Txt size={12} muted center>{CUP_LABEL[m.cup]} · {formatCount(m.at)}</Txt>
              </Card>
            );
          })}
        </View>
      </View>
      {cats.map((c) => (
        <View key={c} style={{ gap: 8 }}>
          <Txt size={21} style={{ fontFamily: DISPLAY, lineHeight: 28 }} accessibilityRole="header">{c}</Txt>
          {BADGES.filter((b) => b.category === c).map((b) => {
            const got = !!earned?.[b.code];
            if (!got && b.hiddenUntilEarned) return null;
            const hidden = !got && b.secret;
            return (
              <Card key={b.code} tone={got ? 'green' : undefined} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Medallion size={46} earned={got} tint="#C59B27" line={t.dark ? '#3A5A4E' : '#CFC5AE'} center={t.dark ? '#0A3629' : '#0F4C3A'} />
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
