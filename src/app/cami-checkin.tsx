import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Button, Card, EmptyState, Screen, Txt } from '../components/ui';
import { addMosqueCheckin } from '../data/proofs';
import { MOSQUE_CHECKIN_XP, MOSQUE_MAX_ACCURACY_M, MOSQUE_RADIUS_M } from '../domain/proof';
import { PRAYER_NAMES, PRAYERS, PrayerKey } from '../domain/types';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

/**
 * Cami check-in: "cemaatle" işaretini fotoğrafsız güvenilir kılar.
 * Konum bir kez alınır; 5. aşamada sunucu en yakın camiye (OpenStreetMap verisi) mesafeyi kontrol edip
 * doğrularsa +XP verir ve koordinatı saklamaz.
 */
export default function MosqueCheckin() {
  const t = useTheme();
  const { prayer: raw } = useLocalSearchParams<{ prayer: string }>();
  const prayer = (PRAYERS as readonly string[]).includes(raw ?? '') ? (raw as PrayerKey) : null;
  const { snapshot: s } = useApp();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!s || !prayer) return <Screen><Txt>Vakit bulunamadı.</Txt></Screen>;
  const log = s.logs[prayer];

  const checkin = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setMsg('Check-in için konum izni gerekiyor.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const acc = pos.coords.accuracy ?? null;
      if (acc != null && acc > MOSQUE_MAX_ACCURACY_M) {
        setMsg(`Konum doğruluğu düşük (±${Math.round(acc)} m). Açık bir alana geçip tekrar dene.`);
        return;
      }
      await addMosqueCheckin(s.day.date, prayer, pos.coords.latitude, pos.coords.longitude, acc, Date.now());
      router.back();
    } catch {
      setMsg('Konum alınamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Txt size={20} weight="black">{PRAYER_NAMES[prayer]} · cami check-in</Txt>
      {!log?.congregation ? (
        <EmptyState
          kind="arch"
          title="Önce cemaatle işaretle"
          body={`Cami check-in yalnızca "Cemaatle kıldım" ya da "Camide cemaatle kıldım" olarak işaretlenen vakitler için açılır.`}
          action={{ label: 'Bugün ekranına dön', onPress: () => router.back() }}
        />
      ) : (
        <>
          <Card>
            <Txt size={14}>
              Camideyken konumunu bir kez doğrularız. Bir camiye {MOSQUE_RADIUS_M} m içindeysen cemaat işaretin "doğrulanmış" sayılır ve fotoğrafsız +{MOSQUE_CHECKIN_XP} XP kazanırsın.
            </Txt>
            <Txt size={12} muted>Konumun yalnızca doğrulama için kullanılır ve sonra saklanmaz. Doğrulama sunucu aşamasında (5. aşama) devreye girecek; o zamana kadar check-in "bekliyor" görünür.</Txt>
          </Card>
          {msg ? <Txt color={t.red}>{msg}</Txt> : null}
          <Button label="Camideyim" onPress={checkin} loading={busy} />
        </>
      )}
    </Screen>
  );
}
