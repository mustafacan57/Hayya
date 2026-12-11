import React, { useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { useToast } from '../components/Toast';
import { Button, Card, EmptyState, Screen, Txt } from '../components/ui';
import { ensureTimes } from '../data/prayerTimes';
import { hijriLabel, ReligiousDay, religiousDaysFrom } from '../domain/religiousDays';
import { addToCalendar, openGoogleCalendar } from '../services/calendarExport';
import { dateKey, diffDays, longDate } from '../domain/time';
import { useApp } from '../state/AppContext';
import { useFocusData, useMountTime } from '../state/useAsync';
import { useTheme } from '../theme';

/** T4: Dini günler. Banner reklam alanı 6. aşamada. */
export default function ReligiousDays() {
  const t = useTheme();
  const { settings } = useApp();
  const today = dateKey(useMountTime());
  const { data, error, reload } = useFocusData(async () => {
    if (!settings.place) return null;
    const days = await ensureTimes(today, 366, settings.place);
    const withHijri = days.filter((d) => d.hijri).length;
    return { list: religiousDaysFrom(days), todayHijri: days[0]?.hijri ?? null, coverage: withHijri / days.length };
  }, [today, settings.place?.lat, settings.place?.lng]);
  const [pick, setPick] = useState<ReligiousDay | null>(null);
  const toast = useToast();

  const exportDays = async (days: ReligiousDay[]) => {
    setPick(null);
    try {
      await addToCalendar(days);
      if (Platform.OS === 'web') toast({ text: 'Takvim dosyası indirildi. Açınca takvim uygulaman günleri ekler.' });
    } catch {
      toast({ tone: 'error', text: 'Takvim dosyası açılamadı. Tekrar dener misin?' });
    }
  };

  return (
    <Screen edges={['bottom']}>
      {!data && !error ? <EmptyState kind="crescent" title="Takvim hazırlanıyor" body="Hicri takvim ilk açılışta internetten indirilir, birkaç saniye sürebilir." /> : null}
      {!data && error ? (
        <EmptyState kind="crescent" tone="error" title="Takvim açılamadı" body="Hicri takvim yüklenirken bir sorun oldu. İnternet bağlantını kontrol edip tekrar dene." action={{ label: 'Tekrar dene', onPress: reload }} />
      ) : null}
      {data && !data.list.length ? (
        <EmptyState
          kind="crescent"
          tone="error"
          title="Dini günler indirilemedi"
          body="Hicri takvime ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene; namaz vakitleri bundan etkilenmez."
          action={{ label: 'Tekrar dene', onPress: reload }}
        />
      ) : null}
      {data?.todayHijri ? <Txt weight="bold">Bugün: {hijriLabel(data.todayHijri)}</Txt> : null}
      {data && data.list.length > 0 && data.coverage < 0.9 ? (
        <Card tone="ice">
          <Txt size={14}>Hicri takvimin bir kısmı indirilemedi; liste eksik olabilir. İnternete bağlanınca tekrar aç.</Txt>
        </Card>
      ) : null}
      {data?.list.length ? (
        <Card tone="hero" style={{ gap: 12 }}>
          <Txt weight="black" size={18} color={t.heroInk}>Takvimine ekle</Txt>
          <Txt size={14} color={t.heroMuted}>
            Önümüzdeki {data.list.length} dini günü tek dokunuşla telefonunun takvimine ekle. Kandillerde akşamüstü, diğer günlerde sabah hatırlatma gelir.
          </Txt>
          <Button label="Tümünü takvime ekle" variant="gold" onPress={() => exportDays(data.list)} />
          <Txt size={12} color={t.heroMuted}>
            iPhone'da Takvim'i seçip "Tümünü ekle"ye dokun. Google Takvim'e toplu eklemek için dosyayı calendar.google.com › Ayarlar › İçe aktar ile yükle. Tek bir günü Google Takvim'e eklemek için yanındaki + düğmesini kullan.
          </Txt>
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
            <Pressable
              onPress={() => setPick(d)}
              accessibilityRole="button"
              accessibilityLabel={`${d.name} takvime ekle`}
              hitSlop={8}
              style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.line : t.greenSoft })}
            >
              <Txt weight="black" size={20} color={t.green} style={{ marginTop: -2 }}>+</Txt>
            </Pressable>
          </Card>
        );
      })}
      <Txt size={12} muted center>
        Tarihler Aladhan'ın Hicri takviminden hesaplanır ve Diyanet'in resmi takviminden 1 gün sapabilir. Yayından önce Diyanet takvimiyle karşılaştırılacak.
      </Txt>

      <Modal visible={!!pick} transparent animationType="fade" onRequestClose={() => setPick(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(6,28,21,0.55)', justifyContent: 'flex-end' }} onPress={() => setPick(null)}>
          <Pressable style={{ backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 34, gap: 10 }} onPress={() => {}}>
            <Txt weight="black" size={20}>{pick?.name}</Txt>
            <Txt muted>{pick ? `${longDate(pick.date)}${pick.night ? ' (akşamı)' : ''}` : ''}</Txt>
            <Button label="Google Takvim'e ekle" onPress={() => { if (pick) openGoogleCalendar(pick); setPick(null); }} />
            <Button label="Apple Takvim / diğer (iCal)" variant="secondary" onPress={() => pick && exportDays([pick])} />
            <Button label="Vazgeç" variant="ghost" onPress={() => setPick(null)} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
