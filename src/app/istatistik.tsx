import React from 'react';
import { View } from 'react-native';
import { Card, EmptyState, Loading, ProgressBar, Screen, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { completionStats } from '../domain/stats';
import { dateKey } from '../domain/time';
import { PRAYER_NAMES, PRAYERS } from '../domain/types';
import { useApp } from '../state/AppContext';
import { useFocusData, useMountTime } from '../state/useAsync';
import { useTheme } from '../theme';

const pct = (x: number) => `%${Math.round(x * 100)}`;

/** T2: İstatistikler (yalnızca biten günler; mazeretli günler hesaba katılmaz). */
export default function Stats() {
  const t = useTheme();
  const { snapshot } = useApp();
  const mountTime = useMountTime();
  const today = snapshot?.day.date ?? dateKey(mountTime);
  const { data, error, reload } = useFocusData(async () => {
    const [logs, excused] = await Promise.all([repo.allLogs(), repo.excusedDays()]);
    return { week: completionStats(logs, excused, today, 7), month: completionStats(logs, excused, today, 30) };
  }, [today]);
  if (!data)
    return (
      <Screen edges={['bottom']}>
        {error ? <EmptyState tone="error" kind="star" title="İstatistikler açılamadı" body="Kayıtların cihazda güvende; okuma sırasında bir sorun oldu." action={{ label: 'Tekrar dene', onPress: reload }} /> : <Loading />}
      </Screen>
    );

  return (
    <Screen edges={['bottom']}>
      {[
        ['Son 7 gün', data.week],
        ['Son 30 gün', data.month],
      ].map(([label, st]) => {
        const s = st as typeof data.week;
        return (
          <Card key={label as string}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt weight="black">{label as string}</Txt>
              <Txt weight="black">{s.complete}/{s.counted} gün tamam</Txt>
            </View>
            <ProgressBar value={s.rate} />
          </Card>
        );
      })}
      <Card>
        <Txt weight="black">Vakit bazında (son 30 gün)</Txt>
        {PRAYERS.map((p) => {
          const v = data.month.perPrayer[p];
          const rate = data.month.counted ? v.onTime / data.month.counted : 0;
          return (
            <View key={p} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt weight="bold">{PRAYER_NAMES[p]}</Txt>
                <Txt muted>vaktinde {pct(rate)} · kaza {v.any - v.onTime}</Txt>
              </View>
              <ProgressBar value={rate} color={t.goldBright} height={8} />
            </View>
          );
        })}
      </Card>
      <Txt size={12} muted center>Bugün henüz bitmediği için hesaba katılmaz. Mazeretli günler oranı düşürmez.</Txt>
    </Screen>
  );
}
