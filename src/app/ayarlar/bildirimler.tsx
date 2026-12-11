import React from 'react';
import { Card, Screen, Segmented, ToggleRow, Txt, Button } from '../../components/ui';
import { NotificationPrefs } from '../../domain/notificationPlan';
import { PRAYER_NAMES, PRAYERS } from '../../domain/types';
import { requestPermission, sendPreview } from '../../services/notifications';
import { PRAYER_TEXTS } from '../../content/notificationTexts';
import { useApp } from '../../state/AppContext';
import { liveCountdownSupported } from '../../services/liveCountdown';
import { INTENSITY_HELP, INTENSITY_OPTIONS } from '../../content/intensity';

const QUIET_OPTIONS = [
  { value: 'off', label: 'Kapalı' },
  { value: '23-06', label: '23:00–06:00' },
  { value: '00-05', label: '00:00–05:00' },
] as const;
type QuietKey = (typeof QUIET_OPTIONS)[number]['value'];

/** S2: Bildirim ayarları. */
export default function NotificationSettings() {
  const { settings, updateSettings } = useApp();
  const n = settings.notifications;
  const set = (patch: Partial<NotificationPrefs>) => updateSettings({ notifications: { ...n, ...patch }, notificationsConfigured: true });
  const quietKey: QuietKey = !n.quietHours ? 'off' : n.quietHours.start === '00:00' ? '00-05' : '23-06';

  return (
    <Screen edges={['bottom']}>
      <Card style={{ paddingVertical: 4 }}>
        <ToggleRow
          title="Bildirimler"
          value={n.enabled}
          onChange={async (v) => {
            if (v && !(await requestPermission())) return;
            await set({ enabled: v });
          }}
        />
      </Card>
      <Txt weight="black">Yoğunluk</Txt>
      <Segmented options={INTENSITY_OPTIONS} value={n.intensity} onChange={(v) => set({ intensity: v })} />
      <Txt size={13} muted>{INTENSITY_HELP[n.intensity]}</Txt>
      <Card style={{ paddingVertical: 4 }}>
        <ToggleRow title="Espri" subtitle="Miraç'ın komik seri bildirimleri" value={n.humor} onChange={(v) => set({ humor: v })} />
        <ToggleRow title="Yarışma hatırlatması" subtitle="Her gün 10:00" value={n.quizReminder} onChange={(v) => set({ quizReminder: v })} />
        {liveCountdownSupported ? (
          <ToggleRow
            title="Canlı sayaç"
            subtitle="Kılınmamış vaktin son 30 dakikası Dynamic Island ve kilit ekranında geri sayılır"
            value={n.liveCountdown}
            onChange={(v) => set({ liveCountdown: v })}
          />
        ) : null}
      </Card>
      <Txt weight="black">Sessiz saatler</Txt>
      <Segmented<QuietKey>
        options={QUIET_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        value={quietKey}
        onChange={(v) => set({ quietHours: v === 'off' ? null : v === '23-06' ? { start: '23:00', end: '06:00' } : { start: '00:00', end: '05:00' } })}
      />
      <Txt size={12} muted>Sessiz saatlere denk gelen bildirimler (sabah vakti dahil) gönderilmez. Yatsı son çağrısı sessiz saatten 30 dk önce gider.</Txt>
      <Txt weight="black">Vakitler</Txt>
      <Card style={{ paddingVertical: 4 }}>
        {PRAYERS.map((p) => (
          <ToggleRow key={p} title={PRAYER_NAMES[p]} value={n.perPrayer[p]} onChange={(v) => set({ perPrayer: { ...n.perPrayer, [p]: v } })} />
        ))}
      </Card>
      <Button label="Önizleme gönder" variant="secondary" onPress={() => sendPreview(PRAYER_TEXTS.isha.humor[0].title, PRAYER_TEXTS.isha.humor[0].body)} />
      <Txt size={12} muted center>Mazeret modu açıkken namaz bildirimleri tamamen durur. Miraç Kandili'ne denk gelen günlerde komik bildirim gönderilmez.</Txt>
    </Screen>
  );
}
