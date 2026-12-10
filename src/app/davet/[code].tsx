import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Button, Card, Screen, Txt } from '../../components/ui';
import * as social from '../../services/social';
import { serverEnabled } from '../../services/supabase';

/** hayya://davet/KOD: davet linkiyle gelen kişi onay verince arkadaş olunur. */
export default function Invite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'fail'>('idle');

  const accept = async () => {
    setState('busy');
    try {
      const r = await social.acceptInvite(String(code));
      setState(r.ok ? 'ok' : 'fail');
    } catch {
      setState('fail');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Txt weight="black" size={20}>Arkadaşlık daveti</Txt>
        <Txt>Davet kodu: {String(code ?? '')}</Txt>
        <Txt muted>Kabul edersen birbirinizin yalnızca adını görürsünüz; ortak seri kurmak için ayrıca onay istenir.</Txt>
      </Card>
      {!serverEnabled ? <Txt muted>Davetler sunucu bağlantısı ayarlanınca çalışır.</Txt> : null}
      {state === 'ok' ? (
        <>
          <Txt weight="bold">Artık arkadaşsınız.</Txt>
          <Button label="Arkadaşlar" onPress={() => router.replace('/arkadaslar')} />
        </>
      ) : (
        <Button label={state === 'busy' ? 'Gönderiliyor...' : 'Kabul et'} disabled={!serverEnabled || state === 'busy'} onPress={accept} />
      )}
      {state === 'fail' ? <Txt color="#C0392B">Davet geçersiz ya da süresi dolmuş.</Txt> : null}
    </Screen>
  );
}
