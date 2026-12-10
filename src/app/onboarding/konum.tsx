import { router } from 'expo-router';
import React, { useState } from 'react';
import { LocationPicker } from '../../components/LocationPicker';
import { Steps } from '../../components/Steps';
import { Button, Card, Screen, Title, Txt } from '../../components/ui';
import { computeLocal } from '../../domain/aladhan';
import { dateKey, hhmm } from '../../domain/time';
import { Place } from '../../data/prayerTimes';
import { useApp } from '../../state/AppContext';
import { useMountTime } from '../../state/useAsync';

/** O2: Konum ve şehir. Hesaplama yöntemi: Diyanet (varsayılan). */
export default function LocationStep() {
  const { settings, updateSettings } = useApp();
  const [place, setPlace] = useState<Place | null>(settings.place);
  const today = dateKey(useMountTime());
  const preview = place ? computeLocal(today, place.lat, place.lng) : null;
  return (
    <Screen>
      <Steps step={2} />
      <Title>Neredesin?</Title>
      <Txt muted>Vakitleri Diyanet İşleri Başkanlığı yöntemine göre hesaplıyoruz. Konumun yalnızca cihazında kalır.</Txt>
      <LocationPicker value={place} onPick={setPlace} />
      {preview ? (
        <Card tone="green">
          <Txt weight="black">{place!.label} · bugün</Txt>
          <Txt>
            İmsak {hhmm(preview.imsak)} · Öğle {hhmm(preview.dhuhr)} · İkindi {hhmm(preview.asr)} · Akşam {hhmm(preview.maghrib)} · Yatsı {hhmm(preview.isha)}
          </Txt>
          <Txt size={12} muted>Önizleme cihazda hesaplandı; internet varsa Aladhan (Diyanet yöntemi) verisiyle güncellenir.</Txt>
        </Card>
      ) : null}
      <Button
        label="Devam"
        disabled={!place}
        onPress={async () => {
          await updateSettings({ place });
          router.push('/onboarding/bildirim');
        }}
      />
    </Screen>
  );
}
