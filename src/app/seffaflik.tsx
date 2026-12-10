import React from 'react';
import { View } from 'react-native';
import { Button, Card, Screen, Txt } from '../components/ui';
import { useTheme } from '../theme';

/**
 * P6 Şeffaflık + P7 Bağış yap. Uygulama içinde bağış toplanmaz (Apple 3.2.2(iv), 2860 sayılı Kanun);
 * bağış butonu yalnızca ortak kuruluşun kendi sayfasına dış bağlantı olacak. Kuruluş kesinleşince bağlanacak.
 */
export default function Transparency() {
  const t = useTheme();
  const months = [
    { month: 'Kasım 2026', state: 'Örnek kayıt' },
    { month: 'Aralık 2026', state: 'Ay sonunda' },
  ];
  return (
    <Screen edges={['bottom']}>
      <Txt muted>
        Net kâr = reklam ve premium gelirinden mağaza komisyonu, sunucu ve servis giderleri ile vergiler düşüldükten sonra kalan tutar. Zarar edilen ayda bağış çıkmaz; bu durum raporda açıkça yazılır.
      </Txt>
      {months.map((m) => (
        <Card key={m.month}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt weight="black">{m.month}</Txt>
            <Txt muted>{m.state}</Txt>
          </View>
          <Txt size={14}>Gelir [TUTAR] · Giderler [TUTAR] · Net kâr [TUTAR]</Txt>
          <Txt size={14}>Bağış %80 [TUTAR] · Geliştirme %20 [TUTAR]</Txt>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {['Dekont', 'Bağış makbuzu', 'Saha raporu ve video'].map((d) => (
              <View key={d} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: t.line }}>
                <Txt size={12} muted>{d}</Txt>
              </View>
            ))}
          </View>
        </Card>
      ))}
      <Txt size={12} muted>Tutarlar ve kuruluş adı gerçek veriler oluşunca 6. aşamada doldurulacak. Yılda bir bağımsız denetim raporu eklenir.</Txt>
      <Button label="Bağış yap (kuruluş sayfası, yakında)" variant="secondary" disabled />
      <Txt size={12} muted center>Uygulama içinde ödeme alınmaz; bağış yetkili kuruluşun kendi sayfasından yapılır.</Txt>
    </Screen>
  );
}
