import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Button, Card, Note, Screen, Txt } from '../components/ui';
import { buyPremium, premiumOffers, purchasesAvailable, refreshPremium, restorePremium } from '../services/purchases';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

const PERKS = [
  'Reklamsız: yarışma sonucundaki reklam alanı kalkar',
  'Her ay 2 seri dondurucu hediye (envanter en fazla 2)',
  'Miraç kıyafetleri geldiğinde ilk sen dene',
];

/** P4: Premium abonelik. Gelirin net kârının %80'i bağışa gider (Şeffaflık ekranı). */
export default function Premium() {
  const t = useTheme();
  const { refresh } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const { data, reload } = useFocusData(async () => {
    const [premium, offers] = await Promise.all([refreshPremium(), premiumOffers().catch(() => [])]);
    return { premium, offers };
  }, []);

  const buy = async (id: string) => {
    setBusy(id);
    setMsg(null);
    try {
      const ok = await buyPremium(id);
      setMsg(ok ? 'Premium açıldı. Teşekkürler!' : 'Satın alma tamamlanmadı.');
    } catch {
      setMsg('Satın alma iptal edildi ya da tamamlanamadı.');
    } finally {
      setBusy(null);
      reload();
      refresh();
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const ok = await restorePremium();
      setMsg(ok ? 'Premium geri yüklendi.' : 'Bu hesapta etkin bir abonelik bulunamadı.');
    } catch {
      setMsg('Geri yüklenemedi. İnternet bağlantını kontrol et.');
    } finally {
      setBusy(null);
      reload();
    }
  };

  const manageUrl = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions';

  return (
    <Screen edges={['bottom']}>
      <Card tone="hero">
        <Txt size={13} weight="bold" color={t.goldBright}>HAYYA PREMIUM</Txt>
        <Txt size={22} weight="black" color={t.heroInk}>{data?.premium ? 'Premium üyesin' : 'Reklamsız Hayya'}</Txt>
        {PERKS.map((p) => (
          <Txt key={p} color={t.heroMuted}>• {p}</Txt>
        ))}
      </Card>
      {data?.premium ? (
        <Button label="Aboneliği yönet" variant="secondary" onPress={() => Linking.openURL(manageUrl)} />
      ) : !purchasesAvailable() ? (
        <Card>
          <Txt weight="bold">Abonelik bu sürümde kapalı</Txt>
          <Txt muted>Mağaza bağlantısı uygulamanın mağaza sürümünde (geliştirme build'i ve RevenueCat anahtarı) açılır.</Txt>
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {(data?.offers ?? []).map((o) => (
            <Button
              key={o.id}
              label={`${o.period === 'annual' ? 'Yıllık' : o.period === 'monthly' ? 'Aylık' : o.title} · ${o.price}`}
              loading={busy === o.id}
              disabled={!!busy}
              onPress={() => buy(o.id)}
            />
          ))}
          {data && data.offers.length === 0 ? <Txt muted>Paketler yüklenemedi. Biraz sonra tekrar dene.</Txt> : null}
        </View>
      )}
      <Button label="Satın alımları geri yükle" variant="ghost" loading={busy === 'restore'} disabled={!purchasesAvailable() || !!busy} onPress={restore} />
      {msg ? <Txt weight="bold" color={t.green}>{msg}</Txt> : null}
      <Note>Abonelik, mağaza hesabından yenilenir; dönem bitmeden en az 24 saat önce iptal edilmezse kendiliğinden yenilenir. İptal ve iade mağaza üzerinden yapılır.</Note>
      <Note>Premium ve reklam gelirinden giderler ve vergiler düşüldükten sonra kalan net kârın %80'i bağışlanır; hesap her ay Şeffaflık ekranında yayınlanır. Premium bir bağış değildir.</Note>
      <Note>Namaz takibi, seri, bildirimler ve yarışma herkese ücretsizdir; premium yalnızca kolaylık sağlar.</Note>
    </Screen>
  );
}
