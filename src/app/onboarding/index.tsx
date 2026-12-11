import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Mascot } from '../../components/Mascot';
import { Steps } from '../../components/Steps';
import { Button, Card, Screen, Txt } from '../../components/ui';
import { FlameIcon } from '../../components/icons';
import { DISPLAY, useTheme } from '../../theme';

/** O1: Karşılama. Miraç kendini tanıtır, 3 vaat. */
export default function Welcome() {
  const t = useTheme();
  const promises = [
    { title: 'Takip', body: 'Beş vakti tek dokunuşla işaretle. Kaza da sayılır.' },
    { title: 'Seri', body: 'Her tamamlanan günde serin bir artar.' },
    { title: 'Arkadaş', body: 'Arkadaşlarınla ortak seri tut, birbirinizi dürtün.' },
  ];
  return (
    <Screen>
      <Steps step={1} />
      <View style={{ alignItems: 'center', gap: 6, marginTop: 8 }}>
        <Mascot mood="happy" size={180} />
        <Txt size={40} center style={{ fontFamily: DISPLAY, lineHeight: 52 }}>Hayya</Txt>
        <Txt center muted>Ezandaki "hayya ale's-salâh", yani "haydi namaza" çağrısından.</Txt>
      </View>
      <Card tone="hero">
        <Txt color={t.heroInk} size={16} weight="bold">
          Selam! Ben Miraç. Namazlarını takip etmene, serini korumana ve arkadaşlarınla birlikte motive olmana yardım edeceğim.
        </Txt>
      </Card>
      {promises.map((p) => (
        <View key={p.title} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <FlameIcon size={26} />
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={16}>{p.title}</Txt>
            <Txt muted>{p.body}</Txt>
          </View>
        </View>
      ))}
      <Button label="Başlayalım" onPress={() => router.push('/onboarding/konum')} />
    </Screen>
  );
}
