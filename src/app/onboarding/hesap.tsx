import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CheckIcon } from '../../components/icons';
import { Steps } from '../../components/Steps';
import { Button, Card, Screen, Title, Txt } from '../../components/ui';
import { dateKey } from '../../domain/time';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../../theme';

const KVKK_CONSENT_VERSION = 'taslak-2026-12b';

/** O5: Misafir başlangıç ve KVKK açık rıza. E-posta bağlama Ayarlar > Hesap'ta. */
export default function AccountStep() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [consent, setConsent] = useState(false);

  return (
    <Screen>
      <Steps step={5} />
      <Title>Son adım</Title>
      <Card>
        <Txt weight="black">Misafir olarak başla</Txt>
        <Txt muted>Hesap açmana gerek yok. Telefon değiştirdiğinde verilerin kaybolmasın istersen daha sonra Ayarlar › Hesap'tan e-postanı bağlayabilirsin; misafir verin aynen kalır.</Txt>
      </Card>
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
          Kıldığım namaz kayıtlarının serimi ve istatistiklerimi göstermek için işlenmesine onay veriyorum.{' '}
          <Txt size={14} color={t.gold} weight="bold" onPress={() => router.push('/ayarlar/yasal')}>
            Aydınlatma ve açık rıza metni
          </Txt>
        </Txt>
      </Pressable>
      <Txt size={12} muted>Namaz kayıtları dini inancı gösterdiği için kanunda özel veri sayılır. Bu yüzden onayını ayrıca soruyoruz. Kayıtların reklam için kullanılmaz ve kimseye satılmaz. Arkadaşların yalnızca senin izin verdiğin kadarını görür. Onayını istediğin an geri çekebilirsin.</Txt>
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
