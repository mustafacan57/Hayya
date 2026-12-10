import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CheckIcon } from '../../components/icons';
import { Steps } from '../../components/Steps';
import { Button, Card, Screen, Title, Txt } from '../../components/ui';
import { dateKey } from '../../domain/time';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../../theme';

const KVKK_CONSENT_VERSION = 'taslak-2026-12';

/** O5: Hesap bağlama ve KVKK açık rıza. Bu aşamada yalnızca misafir hesap var (Supabase 5. aşamada). */
export default function AccountStep() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [consent, setConsent] = useState(false);

  return (
    <Screen>
      <Steps step={5} />
      <Title>Son adım</Title>
      <Card>
        <Txt weight="black">Misafir olarak devam et</Txt>
        <Txt muted>Verilerin şimdilik yalnızca bu telefonda tutulur. Arkadaş eklemek veya sıralamaya girmek istediğinde hesabını bağlayabilirsin; misafir verin kaybolmaz.</Txt>
      </Card>
      <View style={{ gap: 8 }}>
        <Button label="Apple ile bağlan (yakında)" variant="secondary" disabled />
        <Button label="Google ile bağlan (yakında)" variant="secondary" disabled />
        <Button label="E-posta ile bağlan (yakında)" variant="secondary" disabled />
      </View>
      <Pressable
        onPress={() => setConsent((c) => !c)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent }}
        style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 6 }}
      >
        <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: consent ? t.green : t.line, backgroundColor: consent ? t.green : t.card, alignItems: 'center', justifyContent: 'center' }}>
          {consent ? <CheckIcon size={18} /> : null}
        </View>
        <Txt style={{ flex: 1 }} size={14}>
          Namaz kayıtlarımın dini inancımı gösteren özel nitelikli kişisel veri olduğunu biliyorum ve uygulamanın bu veriyi işlemesine açık rıza veriyorum.{' '}
          <Txt size={14} color={t.gold} weight="bold" onPress={() => router.push('/ayarlar/yasal')}>
            Aydınlatma metni
          </Txt>
        </Txt>
      </Pressable>
      <Button
        label="Hayya'ya başla"
        disabled={!consent}
        onPress={async () => {
          const now = Date.now();
          await updateSettings({
            onboarded: true,
            installDay: settings.installDay ?? dateKey(now),
            consents: [...settings.consents, { type: 'kvkk_ozel_nitelikli', version: KVKK_CONSENT_VERSION, granted: true, at: now }],
          });
          router.replace('/(tabs)');
        }}
      />
      <Txt size={12} muted center>Aydınlatma metni ve açık rıza metni taslaktır; yayından önce avukat onayı gerekiyor.</Txt>
    </Screen>
  );
}
