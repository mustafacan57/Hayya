import React from 'react';
import { View } from 'react-native';
import { Card, Screen, Txt } from '../components/ui';
import { ensureTimes } from '../data/prayerTimes';
import { hijriLabel, religiousDaysFrom } from '../domain/religiousDays';
import { dateKey, diffDays, longDate } from '../domain/time';
import { useApp } from '../state/AppContext';
import { useFocusData, useMountTime } from '../state/useAsync';
import { useTheme } from '../theme';

/** T4: Dini günler. Banner reklam alanı 6. aşamada. */
export default function ReligiousDays() {
  const t = useTheme();
  const { settings } = useApp();
  const today = dateKey(useMountTime());
  const { data } = useFocusData(async () => {
    if (!settings.place) return null;
    const days = await ensureTimes(today, 366, settings.place);
    const withHijri = days.filter((d) => d.hijri).length;
    return { list: religiousDaysFrom(days), todayHijri: days[0]?.hijri ?? null, coverage: withHijri / days.length };
  }, [today, settings.place?.lat, settings.place?.lng]);

  return (
    <Screen edges={['bottom']}>
      {!data ? <Txt muted>Takvim hazırlanıyor (ilk açılışta internet gerekir)...</Txt> : null}
      {data?.todayHijri ? <Txt weight="bold">Bugün: {hijriLabel(data.todayHijri)}</Txt> : null}
      {data && data.coverage < 0.9 ? (
        <Card tone="ice">
          <Txt size={14}>Hicri takvimin bir kısmı indirilemedi; liste eksik olabilir. İnternete bağlanınca tekrar aç.</Txt>
        </Card>
      ) : null}
      {data?.list.map((d) => {
        const n = diffDays(today, d.date);
        return (
          <Card key={d.date + d.name} tone={d.type === 'bayram' ? 'green' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt weight="black">{d.name}</Txt>
              <Txt size={13} muted>{longDate(d.date)}{d.night ? ' (akşamı)' : ''}</Txt>
            </View>
            <Txt weight="black" color={t.gold}>{n === 0 ? 'Bugün' : `${n} gün`}</Txt>
          </Card>
        );
      })}
      <Txt size={12} muted center>
        Tarihler Aladhan'ın Hicri takviminden hesaplanır ve Diyanet'in resmi takviminden 1 gün sapabilir. Yayından önce Diyanet takvimiyle karşılaştırılacak.
      </Txt>
    </Screen>
  );
}
