import React, { useState } from 'react';
import { Alert, TextInput } from 'react-native';
import { Button, Card, Note, Screen, Segmented, Txt } from '../../components/ui';
import * as account from '../../services/account';
import { useApp } from '../../state/AppContext';
import { useFocusData } from '../../state/useAsync';
import { useTheme } from '../../theme';

type Mode = 'link' | 'signin';

/** S1 > Hesap: misafir hesaba e-posta bağlama ya da başka telefondaki hesaba giriş. */
export default function Account() {
  const t = useTheme();
  const { refresh } = useApp();
  const { data: info, reload } = useFocusData(() => account.accountInfo(), []);
  const [mode, setMode] = useState<Mode>('link');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const input = {
    minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card,
    paddingHorizontal: 14, color: t.ink, fontSize: 16,
  } as const;

  const send = async () => {
    setBusy(true);
    setMsg(null);
    const r = mode === 'link' ? await account.startLink(email) : await account.startSignIn(email);
    setBusy(false);
    if (r.ok) setSent(true);
    else setMsg(r.reason === 'email' ? 'Geçerli bir e-posta yaz.' : r.reason === 'taken' ? 'Bu e-posta başka bir hesapta. "Hesabıma gir"i dene.' : r.reason === 'not_found' ? 'Bu e-postayla bir hesap bulunamadı.' : 'Kod gönderilemedi. Biraz sonra tekrar dene.');
  };

  const verify = async () => {
    setBusy(true);
    const ok = mode === 'link' ? await account.confirmLink(email, code) : await account.confirmSignIn(email, code);
    setBusy(false);
    if (!ok) {
      setMsg('Kod yanlış ya da süresi dolmuş.');
      return;
    }
    setSent(false);
    setCode('');
    setMsg(mode === 'link' ? 'E-postan hesabına bağlandı. Verilerin artık güvende.' : 'Hesabına girildi, kayıtların bu telefona yüklendi.');
    reload();
    refresh();
  };

  if (info && !info.enabled) {
    return (
      <Screen edges={['bottom']}>
        <Card>
          <Txt weight="black">Misafir hesap</Txt>
          <Txt muted>Bu sürümde sunucu bağlantısı yok; verilerin yalnızca bu telefonda tutuluyor.</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Txt weight="black">{info?.anonymous ? 'Misafir hesap' : 'Hesap bağlı'}</Txt>
        <Txt muted>
          {info?.anonymous
            ? 'Verilerin bu telefonda ve sunucuda misafir hesabında duruyor. E-posta bağlarsan telefon değişse de kaybolmaz.'
            : `${info?.email} ile bağlı. Başka bir telefonda bu e-postayla girersen kayıtların gelir.`}
        </Txt>
      </Card>
      {info?.anonymous ? (
        <>
          <Segmented<Mode>
            value={mode}
            onChange={(m) => {
              setMode(m);
              setSent(false);
              setMsg(null);
            }}
            options={[{ value: 'link', label: 'E-posta bağla' }, { value: 'signin', label: 'Hesabıma gir' }]}
          />
          <TextInput value={email} onChangeText={setEmail} placeholder="e-posta adresin" placeholderTextColor={t.muted} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" accessibilityLabel="E-posta" style={input} />
          {sent ? (
            <>
              <TextInput value={code} onChangeText={setCode} placeholder="6 haneli kod" placeholderTextColor={t.muted} keyboardType="number-pad" maxLength={8} accessibilityLabel="Doğrulama kodu" style={input} />
              <Button label="Doğrula" loading={busy} disabled={code.trim().length < 6} onPress={verify} />
              <Button small variant="ghost" label="Kodu tekrar gönder" disabled={busy} onPress={send} />
            </>
          ) : (
            <Button label="Kod gönder" loading={busy} disabled={!email.trim()} onPress={send} />
          )}
          {mode === 'signin' ? <Note>Bu telefonda misafirken işaretlediklerin, giriş yaptığın hesaba eklenir.</Note> : null}
        </>
      ) : (
        <Button
          variant="ghost"
          label="Çıkış yap"
          onPress={() =>
            Alert.alert('Çıkış yap', 'Bu telefondaki kayıtların kalır; yeni işaretler misafir hesaba gider. Tekrar e-postanla girebilirsin.', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Çıkış yap', onPress: () => account.signOutToGuest().then(reload) },
            ])
          }
        />
      )}
      {msg ? <Txt weight="bold" color={t.green}>{msg}</Txt> : null}
      <Note>Apple ve Google ile giriş sonraki sürümde. E-postan yalnızca giriş için kullanılır, kimseye gösterilmez.</Note>
    </Screen>
  );
}
