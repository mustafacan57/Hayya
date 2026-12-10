import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { Image, View } from 'react-native';
import { RugFrameGuide, TimeStamp } from '../components/ProofStamp';
import { Button, Screen, Txt } from '../components/ui';
import { saveProof } from '../data/proofs';
import { canTakeProof } from '../domain/proof';
import { PRAYER_NAMES, PRAYERS, PrayerKey } from '../domain/types';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

/**
 * Seccade kanıtı: yalnızca canlı kamera (galeri seçimi yok), saat/vakit damgası ve çerçeve rehberi.
 * Fotoğraf telefon galerisine kaydedilmez; 24 saat sonra silinir. Yüz ya da kişi çekmek gerekmez.
 */
export default function ProofCamera() {
  const t = useTheme();
  const { prayer: raw, active } = useLocalSearchParams<{ prayer: string; active: string }>();
  const prayer = (PRAYERS as readonly string[]).includes(raw ?? '') ? (raw as PrayerKey) : null;
  usePreventScreenCapture();
  const { snapshot: s } = useApp();
  const [perm, requestPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [shot, setShot] = useState<{ uri: string; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!s || !prayer) return <Screen><Txt>Vakit bulunamadı.</Txt></Screen>;
  const log = s.logs[prayer];
  const check = canTakeProof({ active: active === '1', marked: !!log, markedOnTime: log?.status === 'on_time', markedAt: log?.markedAt, window: s.windows[prayer], now: s.now });
  if (!check.ok) {
    return (
      <Screen edges={['bottom']}>
        <Txt>{check.reason}</Txt>
        <Button label="Geri" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }
  if (!perm) return <Screen><Txt muted>Kamera hazırlanıyor...</Txt></Screen>;
  if (!perm.granted) {
    return (
      <Screen edges={['bottom']}>
        <Txt>Seccade fotoğrafı için kamera izni gerekiyor. Fotoğraf yalnızca ortak seri grubunda 24 saat görünür.</Txt>
        <Button label="Kameraya izin ver" onPress={requestPerm} />
      </Screen>
    );
  }

  const take = async () => {
    setBusy(true);
    setErr(null);
    try {
      const pic = await cam.current?.takePictureAsync({ quality: 0.5, shutterSound: false, exif: false });
      if (pic) setShot({ uri: pic.uri, at: Date.now() });
    } catch {
      setErr('Fotoğraf çekilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!shot) return;
    setBusy(true);
    try {
      await saveProof(shot.uri, s.day.date, prayer, shot.at);
      router.back();
    } catch {
      setErr('Kaydedilemedi.');
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={{ flex: 1 }}>
        {shot ? (
          <Image source={{ uri: shot.uri }} style={{ flex: 1 }} resizeMode="cover" accessibilityLabel="Çekilen seccade fotoğrafı" />
        ) : (
          <CameraView ref={cam} style={{ flex: 1 }} facing="back" />
        )}
        {!shot ? <RugFrameGuide /> : null}
        <TimeStamp prayerName={PRAYER_NAMES[prayer]} at={shot?.at ?? s.now} day={s.day.date} />
      </View>
      <View style={{ padding: 16, gap: 10, backgroundColor: t.bg }}>
        {!shot ? <Txt size={13} weight="bold" center>Yalnızca seccadeyi çek; insan yüzü ve aile bireyleri kadrajda olmasın.</Txt> : null}
        {err ? <Txt color={t.red}>{err}</Txt> : null}
        {shot ? (
          <>
            <Button label="Gruba gönder" onPress={send} loading={busy} />
            <Button label="Tekrar çek" variant="secondary" onPress={() => setShot(null)} disabled={busy} />
          </>
        ) : (
          <Button label="Fotoğraf çek" onPress={take} loading={busy} />
        )}
        <Txt size={12} muted center>Yalnızca grup görür, 24 saat sonra silinir. Beğeni ve yorum yok; fotoğrafın altında yalnızca "Kıldı ✓" yazar.</Txt>
      </View>
    </View>
  );
}
