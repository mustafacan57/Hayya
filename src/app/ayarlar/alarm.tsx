import React from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Note, Screen, ToggleRow, Txt } from '../../components/ui';
import { alarmAt, FajrAlarmPrefs, offsetFor } from '../../domain/fajrAlarm';
import { hhmm, toMinutes } from '../../domain/time';
import { previewAlarm, requestPermission } from '../../services/notifications';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../../theme';
import { useMountTime } from '../../state/useAsync';

const pad = (n: number) => String(n).padStart(2, '0');
const addMinutes = (hm: string, d: number) => {
  const m = (((toMinutes(hm) + d) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
const offsetText = (m: number) => (m === 0 ? 'imsakla aynı anda' : m > 0 ? `imsaktan ${m} dk sonra` : `imsaktan ${-m} dk önce`);

/** Sabah alarmı: seçilen saat, istenirse her gün imsakla birlikte kayar. */
export default function FajrAlarmSettings() {
  const t = useTheme();
  const { settings, updateSettings, snapshot } = useApp();
  const a = settings.fajrAlarm;
  const now = useMountTime();
  const upcoming = (snapshot?.times ?? []).filter((d) => d.sunrise > now).slice(0, 3);
  const ref = upcoming[0];
  // Alarm kapalıyken fark henüz kaydedilmemiş olabilir: gösterimde seçili saatten hesapla.
  const eff: FajrAlarmPrefs = ref && !a.enabled ? { ...a, offsetMin: offsetFor(ref, a.time) } : a;

  const save = (patch: Partial<FajrAlarmPrefs>) => {
    const next = { ...a, ...patch };
    // Saat değiştiyse, kaydırma farkı o günün imsakına göre yeniden hesaplanır.
    if (patch.time && ref) next.offsetMin = offsetFor(ref, patch.time);
    return updateSettings({ fajrAlarm: next });
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ paddingVertical: 4 }}>
        <ToggleRow
          title="Sabah alarmı"
          subtitle="Sabah namazı için seni uyandırır"
          value={a.enabled}
          onChange={async (v) => {
            if (v && !(await requestPermission())) return;
            await save({ enabled: v, ...(v ? { time: a.time } : {}) });
          }}
        />
      </Card>

      <Card style={{ alignItems: 'center', gap: 12, opacity: a.enabled ? 1 : 0.55 }}>
        <Txt size={13} muted>Alarm saati</Txt>
        <Txt size={56} weight="black" style={{ letterSpacing: -1 }} accessibilityLabel={`Alarm saati ${a.time}`}>{a.time}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[-10, -1, 1, 10].map((d) => (
            <Pressable
              key={d}
              onPress={() => save({ time: addMinutes(a.time, d) })}
              accessibilityRole="button"
              accessibilityLabel={`${d > 0 ? d + ' dakika ileri' : -d + ' dakika geri'}`}
              style={({ pressed }) => ({ minWidth: 64, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: pressed ? t.green : t.line, backgroundColor: t.card })}
            >
              <Txt weight="extrabold">{d > 0 ? `+${d}` : d} dk</Txt>
            </Pressable>
          ))}
        </View>
        {ref ? (
          <Txt size={13} muted center>
            Sıradaki sabah ezanı: {hhmm(ref.imsak)}. Alarmın {offsetText(eff.follow ? eff.offsetMin : offsetFor(ref, a.time))}.
          </Txt>
        ) : null}
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <ToggleRow
          title="Vakitle birlikte kaydır"
          subtitle="Sabah ezanı her gün birkaç dakika kayar; alarm da aynı kadar erken ya da geç çalar"
          value={a.follow}
          onChange={(v) => save({ follow: v, ...(ref ? { offsetMin: offsetFor(ref, a.time) } : {}) })}
        />
      </Card>

      {upcoming.length ? (
        <Card style={{ gap: 6 }}>
          <Txt weight="black">Önümüzdeki günler</Txt>
          {upcoming.map((d) => {
            const at = alarmAt(d, eff);
            return (
              <View key={d.date} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt muted>{d.date.slice(8)}.{d.date.slice(5, 7)} · ezan {hhmm(d.imsak)}</Txt>
                <Txt weight="extrabold" color={at >= d.sunrise ? t.red : t.ink}>{hhmm(at)}</Txt>
              </View>
            );
          })}
          {upcoming.some((d) => alarmAt(d, eff) >= d.sunrise) ? (
            <Txt size={12} color={t.red}>Kırmızı saatler güneş doğduktan sonra; o saatte sabah namazının vakti çıkmış olur.</Txt>
          ) : null}
        </Card>
      ) : null}

      <Button label="Alarm sesini dinle" variant="secondary" onPress={() => previewAlarm()} />
      <Note>
        Sabah namazını işaretlemezsen alarm 5 ve 10 dakika sonra birer kez daha çalar. Mazeret modunda alarm çalmaz. Telefon sessizdeyken çalması için bildirimlerin açık olması gerekir; iPhone'da Odak modu alarmı susturabilir.
      </Note>
    </Screen>
  );
}
