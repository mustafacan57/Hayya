import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Screen, Txt } from '../components/ui';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

const REASONS = [
  { key: 'hastalik', label: 'Hastalık' },
  { key: 'yolculuk', label: 'Yolculuk' },
  { key: 'ozel_gun', label: 'Özel gün' },
  { key: 'diger', label: 'Belirtmeyeyim' },
];

/**
 * B5: Mazeret modu. Sade, gizli, maskotsuz. Tek dokunuş, açıklama istemez.
 * Sebep yalnızca cihazda kalır; sunucuya yalnızca "mazeretli gün" bilgisi gider.
 */
export default function Excuse() {
  const t = useTheme();
  const { settings, setExcuseMode } = useApp();
  const on = settings.excuseMode.on;
  const [reason, setReason] = useState<string>('diger');
  const [busy, setBusy] = useState(false);

  return (
    <Screen edges={['bottom']}>
      {on ? (
        <>
          <Txt size={18} weight="bold">Mazeret modu açık.</Txt>
          <Txt muted>Kapatınca serin kaldığı yerden devam eder. Bugün yeniden işaretlemeye başlayabilirsin.</Txt>
          <Button
            label="Mazeret modunu kapat"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              await setExcuseMode(false);
              router.back();
            }}
          />
        </>
      ) : (
        <>
          <Txt muted>
            Mazeret modu açıkken vakit kartları sade görünür, "Kıldım" butonları ve namaz bildirimleri durur. Bu günler seriyi bozmaz, artırmaz da. Arkadaşlarına hiçbir şey gösterilmez.
          </Txt>
          <Txt weight="bold">Sebep (isteğe bağlı, yalnızca bu telefonda kalır)</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {REASONS.map((r) => {
              const sel = r.key === reason;
              return (
                <Pressable key={r.key} onPress={() => setReason(r.key)} accessibilityRole="radio" accessibilityState={{ selected: sel }} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: sel ? t.ink : t.card, borderWidth: 1, borderColor: t.line }}>
                  <Txt weight="bold" color={sel ? t.bg : t.ink}>{r.label}</Txt>
                </Pressable>
              );
            })}
          </View>
          <Button
            label="Mazeret modunu aç"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              await setExcuseMode(true, reason === 'diger' ? undefined : reason);
              router.back();
            }}
          />
        </>
      )}
    </Screen>
  );
}
