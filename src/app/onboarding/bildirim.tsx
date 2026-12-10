import { router } from 'expo-router';
import React, { useState } from 'react';
import { Steps } from '../../components/Steps';
import { Button, Card, Screen, Segmented, Title, ToggleRow, Txt } from '../../components/ui';
import { PRAYER_TEXTS } from '../../content/notificationTexts';
import { INTENSITY_HELP, INTENSITY_OPTIONS } from '../../content/intensity';
import { Intensity } from '../../domain/notificationPlan';
import { requestPermission, sendPreview } from '../../services/notifications';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../../theme';

/** O3: Bildirim izni, yoğunluk, espri, sessiz saatler ve örnek önizleme. */
export default function NotificationStep() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [intensity, setIntensity] = useState<Intensity>(settings.notifications.intensity);
  const [humor, setHumor] = useState(settings.notifications.humor);
  const [quiet, setQuiet] = useState(!!settings.notifications.quietHours);
  const [denied, setDenied] = useState(false);
  const sample = PRAYER_TEXTS.fajr.humor[1];

  const save = async (enabled: boolean) => {
    await updateSettings({
      notifications: { ...settings.notifications, enabled, intensity, humor, quietHours: quiet ? { start: '23:00', end: '06:00' } : null },
      notificationsConfigured: enabled,
    });
    router.push('/onboarding/profil');
  };

  return (
    <Screen>
      <Steps step={3} />
      <Title>Bildirimler</Title>
      <Txt muted>Vakit girince haber verelim. Kilit ekranında namaz detayı görünmez.</Txt>
      <Segmented options={INTENSITY_OPTIONS} value={intensity} onChange={setIntensity} />
      <Txt size={13} muted>{INTENSITY_HELP[intensity]}</Txt>
      <ToggleRow title="Espri" subtitle="Miraç'ın komik seri bildirimleri" value={humor} onChange={setHumor} />
      <ToggleRow title="Sessiz saatler" subtitle="23:00–06:00 arası bildirim gönderme" value={quiet} onChange={setQuiet} />
      <Card>
        <Txt size={12} weight="bold" muted>ÖRNEK BİLDİRİM</Txt>
        <Txt weight="black">{sample.title}</Txt>
        <Txt>{sample.body}</Txt>
      </Card>
      {denied ? <Txt size={13} color={t.red}>Bildirim izni verilmedi. İstersen daha sonra telefon ayarlarından açabilirsin.</Txt> : null}
      <Button
        label="Bildirimlere izin ver"
        onPress={async () => {
          const ok = await requestPermission();
          if (!ok) {
            setDenied(true);
            return;
          }
          await sendPreview(sample.title, sample.body).catch(() => {});
          await save(true);
        }}
      />
      <Button label="Şimdilik geç" variant="ghost" onPress={() => save(false)} />
    </Screen>
  );
}
