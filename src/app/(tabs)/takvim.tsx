import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { FlameIcon, SnowIcon } from '../../components/icons';
import { Button, Card, ListRow, Screen, Title, Txt } from '../../components/ui';
import * as repo from '../../data/repo';
import { dateKey, longDate, monthName } from '../../domain/time';
import { DayState, PRAYER_NAMES, PRAYERS, PrayerLog } from '../../domain/types';
import { useApp } from '../../state/AppContext';
import { useFocusData, useMountTime } from '../../state/useAsync';
import { Palette, useTheme } from '../../theme';

const pad = (n: number) => String(n).padStart(2, '0');

function colorFor(state: DayState | 'none' | 'today', t: Palette): { bg: string; fg: string } {
  switch (state) {
    case 'perfect':
      return { bg: '#1F7A4A', fg: '#FFFFFF' };
    case 'complete':
      return { bg: t.greenLight, fg: '#14213D' };
    case 'frozen':
      return { bg: t.ice, fg: '#14213D' };
    case 'broken':
      return { bg: t.dark ? '#3A4256' : '#D5D8DE', fg: t.muted };
    case 'excused':
      return { bg: 'transparent', fg: t.muted };
    default:
      return { bg: t.line, fg: t.muted };
  }
}

/** T1: Takvim ısı haritası + gün detayı. */
export default function Calendar() {
  const t = useTheme();
  const { snapshot: s } = useApp();
  const mountTime = useMountTime();
  const today = s?.day.date ?? dateKey(mountTime);
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [sel, setSel] = useState<string | null>(null);
  const from = `${ym.y}-${pad(ym.m + 1)}-01`;
  const lastDay = new Date(ym.y, ym.m + 1, 0).getDate();
  const to = `${ym.y}-${pad(ym.m + 1)}-${pad(lastDay)}`;

  const { data } = useFocusData(async () => {
    const [sums, logs, excused] = await Promise.all([repo.summaries(), repo.logsBetween(from, to), repo.excusedDays()]);
    return { sums, logs, excused };
  }, [from, to, s?.doneCount, s?.excused]);

  const firstDow = (new Date(ym.y, ym.m, 1).getDay() + 6) % 7;
  const cells: (string | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: lastDay }, (_, i) => `${ym.y}-${pad(ym.m + 1)}-${pad(i + 1)}`)];
  const stateOf = (d: string): DayState | 'none' | 'today' => {
    if (!data) return 'none';
    if (data.excused.has(d)) return 'excused';
    if (d === today) {
      const n = s?.doneCount ?? 0;
      if (n >= 5) return Object.values(s?.logs ?? {}).every((l) => l?.status === 'on_time') ? 'perfect' : 'complete';
      return 'today';
    }
    return data.sums[d] ?? 'none';
  };
  const selLogs: PrayerLog[] = sel && data ? data.logs.filter((l) => l.prayerDay === sel) : [];
  const shift = (k: number) => {
    setSel(null);
    setYm(({ y, m }) => {
      const d = new Date(y, m + k, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  return (
    <Screen>
      <Title>Takvim</Title>
      <Pressable onPress={() => router.push('/seri')} accessibilityRole="button">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <FlameIcon size={56} />
          <View style={{ flex: 1 }}>
            <Txt size={36} weight="black">{s?.streak ?? 0}</Txt>
            <Txt muted>günlük seri · en uzun {Math.max(s?.streakState.longest ?? 0, s?.streak ?? 0)} gün</Txt>
          </View>
          <View style={{ alignItems: 'center' }}>
            <SnowIcon />
            <Txt size={12} weight="bold" muted>{s?.streakState.freezesOwned ?? 0}/2</Txt>
          </View>
        </Card>
      </Pressable>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button small variant="ghost" label="‹" onPress={() => shift(-1)} accessibilityLabel="Önceki ay" />
          <Txt weight="black" size={17}>{monthName(ym.m)} {ym.y}</Txt>
          <Button small variant="ghost" label="›" onPress={() => shift(1)} accessibilityLabel="Sonraki ay" />
        </View>
        <View style={{ flexDirection: 'row' }}>
          {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => (
            <Txt key={d} size={12} weight="bold" muted center style={{ flex: 1 }}>{d}</Txt>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((d, i) => {
            if (!d) return <View key={'e' + i} style={{ width: `${100 / 7}%`, height: 42 }} />;
            const st = stateOf(d);
            const c = colorFor(st, t);
            const isToday = d === today;
            return (
              <View key={d} style={{ width: `${100 / 7}%`, padding: 2 }}>
                <Pressable
                  onPress={() => setSel(d)}
                  accessibilityRole="button"
                  accessibilityLabel={`${longDate(d)}`}
                  style={{ height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg, borderWidth: isToday || sel === d ? 2 : st === 'excused' ? 1 : 0, borderColor: sel === d ? t.ink : isToday ? t.gold : t.line }}
                >
                  <Txt size={12} weight="extrabold" color={c.fg}>{Number(d.slice(8))}{st === 'perfect' ? '★' : ''}</Txt>
                </Pressable>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {[
            ['#1F7A4A', 'Mükemmel'],
            [t.greenLight, 'Tamam (kaza dahil)'],
            [t.ice, 'Donduruldu'],
            [t.dark ? '#3A4256' : '#D5D8DE', 'Seri koptu'],
            [t.line, 'Henüz değil'],
          ].map(([c, l]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} />
              <Txt size={12} muted>{l}</Txt>
            </View>
          ))}
        </View>
      </Card>

      {sel ? (
        <Card>
          <Txt weight="black">{longDate(sel)}</Txt>
          {data?.excused.has(sel) ? (
            <Txt muted>Mazeretli gün. Seriyi etkilemedi.</Txt>
          ) : (
            PRAYERS.map((p) => {
              const l = selLogs.find((x) => x.prayer === p);
              return (
                <View key={p} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt weight="bold">{PRAYER_NAMES[p]}</Txt>
                  <Txt muted>{l ? (l.status === 'qada' ? 'Kaza' : l.congregation ? 'Cemaatle' : 'Vaktinde') : '—'}</Txt>
                </View>
              );
            })
          )}
          <Txt size={12} muted>Geçmiş günlerde düzeltme 5. aşamada (sunucu ile) gelecek. Kaza işareti ertesi İmsak'a kadar Bugün ekranından yapılır.</Txt>
        </Card>
      ) : null}

      <Card style={{ paddingVertical: 4 }}>
        <ListRow title="İstatistikler" subtitle="Haftalık/aylık tamamlama, vakit bazında oran" onPress={() => router.push('/istatistik')} />
        <ListRow title="Seri ve dondurucu" subtitle="Envanter, kullanım geçmişi" onPress={() => router.push('/seri')} />
        <ListRow title="Dini günler" subtitle="Kandiller, bayramlar, Ramazan" onPress={() => router.push('/dini-gunler')} />
      </Card>
    </Screen>
  );
}
