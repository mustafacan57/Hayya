import React from 'react';
import { Card, Screen, Txt } from '../../components/ui';

/** S4: Yasal metinler. TASLAK: yayından önce KVKK avukatı tarafından yazılıp onaylanmalı. */
export default function Legal() {
  return (
    <Screen edges={['bottom']}>
      <Card tone="ice">
        <Txt weight="black">Taslak</Txt>
        <Txt size={14}>Bu metinler yer tutucudur. Yayından önce bir KVKK avukatı tarafından hazırlanıp onaylanacak.</Txt>
      </Card>
      <Txt weight="black" size={17}>KVKK aydınlatma metni (özet)</Txt>
      <Txt>
        Hayya, namaz kayıtlarını seri, istatistik ve hatırlatma hizmeti sunmak için işler. Namaz kayıtları dini inancı gösterdiği için özel nitelikli kişisel veri sayılır ve yalnızca açık rızanla işlenir. Bu sürümde tüm veriler yalnızca telefonunda tutulur.
      </Txt>
      <Txt>
        Sonraki sürümlerde hesap bağlarsan veriler Avrupa Birliği'nde (Frankfurt) barındırılan sunuculara aktarılacak; aktarım dayanağı ve VERBİS kaydı hukuki incelemeden sonra burada belirtilecek. Hassas konumun ve mazeret sebebin hiçbir zaman sunucuya gönderilmez.
      </Txt>
      <Txt weight="black" size={17}>Açık rıza</Txt>
      <Txt>Onboarding'de verdiğin açık rızayı istediğin an Gizlilik ekranından verilerini silerek geri çekebilirsin.</Txt>
      <Txt weight="black" size={17}>Kullanım şartları</Txt>
      <Txt>Hayya fıkhi hüküm vermez. Seri, puan ve dondurucu kuralları uygulamanın oyun kurallarıdır; dondurucu kılınamayan namazı telafi etmez.</Txt>
    </Screen>
  );
}
