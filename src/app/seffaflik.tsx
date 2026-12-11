import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Button, Card, Note, Screen, Txt } from '../components/ui';
import { DONATION_PARTNER } from '../content/donation';
import { formatMoney, loadReports, MonthReport, monthLabel } from '../services/transparency';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

/**
 * P6 Şeffaflık + P7 Bağış yap. Net kârın %80'i bağışa, %20'si geliştirmeye.
 * Uygulama içinde bağış toplanmaz; "Bağış yap" yalnızca ortak kuruluşun sayfasını açar.
 */
export default function Transparency() {
  const t = useTheme();
  const { data } = useFocusData(async () => {
    try {
      return { reports: await loadReports(), error: false };
    } catch {
      return { reports: [] as MonthReport[], error: true };
    }
  }, []);
  const reports = data?.reports;

  return (
    <Screen edges={['bottom']}>
      <Txt muted>
        Net kâr = reklam ve premium gelirinden mağaza komisyonu, sunucu ve servis giderleri ile vergiler düşüldükten sonra kalan tutar. Bunun %80'i bağışlanır, %20'si geliştirmeye kalır. Zarar edilen ayda bağış çıkmaz; bu durum raporda açıkça yazılır.
      </Txt>
      {data?.error ? <Card><Txt>Raporlar şu an yüklenemedi. İnternet bağlantını kontrol et.</Txt></Card> : null}
      {reports === null ? <Card><Txt muted>Raporlar sunucu bağlantısıyla gelir; bu sürümde sunucu ayarlı değil.</Txt></Card> : null}
      {reports && reports.length === 0 && !data?.error ? (
        <Card>
          <Txt weight="black">Henüz yayınlanmış rapor yok</Txt>
          <Txt muted>İlk rapor, uygulamanın gelir elde ettiği ilk ayın sonunda yayınlanır. Bağış ertesi ayın 15'ine kadar yapılır; dekont ve makbuz buraya eklenir.</Txt>
        </Card>
      ) : null}
      {(reports ?? []).map((m) => (
        <MonthCard key={m.month} m={m} />
      ))}
      <Card>
        <Txt weight="black">Bağış yap</Txt>
        <Txt muted>
          {DONATION_PARTNER.name
            ? `Sen de bağış yapmak istersen ${DONATION_PARTNER.name} sayfasına yönlendirilirsin. Uygulama içinde ödeme alınmaz.`
            : 'Bağış ortağı kuruluş kesinleşince bu buton kuruluşun kendi bağış sayfasını açacak. Uygulama içinde ödeme alınmaz.'}
        </Txt>
        <Button
          label={DONATION_PARTNER.donateUrl ? 'Kuruluşun bağış sayfasını aç' : 'Bağış yap (yakında)'}
          variant="secondary"
          disabled={!DONATION_PARTNER.donateUrl}
          onPress={() => DONATION_PARTNER.donateUrl && Linking.openURL(DONATION_PARTNER.donateUrl)}
        />
      </Card>
      <Note>Yılda bir bağımsız mali müşavir/denetçi raporu eklenir. Dekontlarda hesap numaraları kapatılır.</Note>
      <View style={{ height: 4, backgroundColor: t.bg }} />
    </Screen>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <Txt size={14} weight={strong ? 'black' : 'regular'} style={{ flex: 1 }}>{label}</Txt>
      <Txt size={14} weight={strong ? 'black' : 'bold'}>{value}</Txt>
    </View>
  );
}

function Doc({ label, url }: { label: string; url: string | null }) {
  const t = useTheme();
  if (!url) return null;
  return (
    <Pressable onPress={() => Linking.openURL(url)} accessibilityRole="link" style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: t.line }}>
      <Txt size={12} weight="bold">{label}</Txt>
    </Pressable>
  );
}

function MonthCard({ m }: { m: MonthReport }) {
  const t = useTheme();
  const f = (v: number) => formatMoney(v, m.currency);
  const loss = m.netProfit <= 0;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt weight="black" size={17}>{monthLabel(m.month)}</Txt>
        <Txt weight="bold" color={loss ? t.muted : t.green}>{loss ? 'Bağış çıkmadı' : m.transferred >= m.donation ? 'Bağış gönderildi' : 'Bağış bekliyor'}</Txt>
      </View>
      <Row label="Reklam geliri" value={f(m.adRevenue)} />
      <Row label="Premium geliri" value={f(m.subsRevenue)} />
      {m.items.map((i, k) => (
        <Row key={k} label={`− ${i.label}`} value={f(i.amount)} />
      ))}
      <Row label="Net kâr" value={f(m.netProfit)} strong />
      <Row label="Bağış (%80)" value={f(m.donation)} strong />
      <Row label="Geliştirme (%20)" value={f(m.developer)} />
      {loss ? <Txt size={13} muted>Bu ay giderler geliri aştı; bağış çıkmadı.</Txt> : null}
      {m.notes ? <Txt size={13} muted>{m.notes}</Txt> : null}
      {m.transfers.map((tr) => (
        <View key={tr.id} style={{ gap: 6 }}>
          <Txt size={14}>{tr.transferredAt}: {tr.partner} kuruluşuna {formatMoney(tr.amount, tr.currency)} gönderildi.</Txt>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Doc label="Dekont" url={tr.bankReceiptUrl} />
            <Doc label="Bağış makbuzu" url={tr.donationReceiptUrl} />
            {tr.reports.flatMap((r) => r.mediaUrls.map((u, k) => <Doc key={u} label={`${r.title}${r.mediaUrls.length > 1 ? ` ${k + 1}` : ''}`} url={u} />))}
          </View>
          {tr.reports.map((r) => (r.body ? <Txt key={r.title} size={13} muted>{r.title}: {r.body}{r.verifiedBy ? ` (Doğrulayan: ${r.verifiedBy})` : ''}</Txt> : null))}
        </View>
      ))}
    </Card>
  );
}
