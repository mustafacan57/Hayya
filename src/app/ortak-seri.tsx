import { router } from 'expo-router';
import React from 'react';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { Alert, Image, View } from 'react-native';
import { TimeStamp } from '../components/ProofStamp';
import { Button, Card, Note, Screen, Section, ToggleRow, Txt } from '../components/ui';
import { DEMO_FRIENDS, DEMO_GROUP_ID } from '../content/demoFriends';
import { activeProofs, checkinsForDay, getProofOptIn, setProofOptIn } from '../data/proofs';
import { canTakeProof, proofActive } from '../domain/proof';
import { PRAYER_NAMES, PRAYERS } from '../domain/types';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

/**
 * A5: Ortak seri detayı + isteğe bağlı seccade kanıtı ve cami check-in.
 * Grup üyelerinin tercihleri ve fotoğrafları 5. aşamada sunucudan gelecek; şimdilik örnek üyeler "açık" kabul edilir.
 */
export default function GroupStreak() {
  const t = useTheme();
  usePreventScreenCapture();
  const { snapshot: s, settings, updateSettings } = useApp();
  const { data, reload } = useFocusData(async () => {
    const [optIn, proofs, checkins] = await Promise.all([
      getProofOptIn(DEMO_GROUP_ID),
      activeProofs(Date.now()),
      s ? checkinsForDay(s.day.date) : Promise.resolve([]),
    ]);
    return { optIn, proofs, checkins };
  }, [s?.day.date, s?.doneCount]);

  if (!s || !data) return <Screen edges={['bottom']}><Txt muted>Yükleniyor...</Txt></Screen>;
  const memberOptIns = [data.optIn, ...DEMO_FRIENDS.map(() => true)];
  const active = proofActive(memberOptIns);
  const me = settings.profile.nickname || 'Sen';

  return (
    <Screen edges={['bottom']}>
      <Section title="Seccade kanıtı (isteğe bağlı)">
        <Card>
          <Txt size={14} muted>
            Grup isterse, vakti kıldıktan sonra seccadenin fotoğrafını canlı kamerayla paylaşabilirsiniz. Galeri yok, saat ve vakit damgalı, yalnızca grup görür ve 24 saat sonra silinir. Puan verilmez; amaç ortak seride güven.
          </Txt>
          <ToggleRow
            title="Ben de katılıyorum"
            subtitle="Herkes açarsa etkin olur; biri kapatırsa herkes için kapanır"
            value={data.optIn}
            onChange={(v) => {
              if (!v) {
                setProofOptIn(DEMO_GROUP_ID, false)
                  .then(() => updateSettings({ consents: [...settings.consents, { type: 'seccade_kaniti', version: 'taslak-2026-12', granted: false, at: Date.now() }] }))
                  .then(reload);
                return;
              }
              Alert.alert(
                'Seccade kanıtına onay',
                'Bu özellik arkadaşlarınla birbirinize destek olmanız için; ibadetin kabulü Allah\'a aittir.\n\nSeccade fotoğrafı dini inancını gösteren özel nitelikli kişisel veridir. Fotoğrafların yalnızca bu gruptaki üyelere 24 saat gösterilmesine açık rıza veriyor musun? Onayını istediğin an geri çekebilirsin.',
                [
                  { text: 'Vazgeç', style: 'cancel' },
                  {
                    text: 'Onaylıyorum',
                    onPress: async () => {
                      await setProofOptIn(DEMO_GROUP_ID, true);
                      await updateSettings({ consents: [...settings.consents, { type: 'seccade_kaniti', version: 'taslak-2026-12', granted: true, at: Date.now() }] });
                      reload();
                    },
                  },
                ],
              );
            }}
          />
          {[{ name: me, on: data.optIn }, ...DEMO_FRIENDS.map((f) => ({ name: f.name, on: true }))].map((m) => (
            <View key={m.name} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt weight="bold">{m.name}</Txt>
              <Txt muted>{m.on ? 'Açık' : 'Kapalı'}</Txt>
            </View>
          ))}
          <Txt weight="black" color={active ? t.green : t.muted}>{active ? 'Grupta seccade kanıtı etkin' : 'Etkin değil: herkesin açması gerekiyor'}</Txt>
        </Card>
      </Section>

      <Section title="Bugün">
        {PRAYERS.map((p) => {
          const log = s.logs[p];
          const proof = data.proofs.find((x) => x.prayerDay === s.day.date && x.prayer === p);
          const can = canTakeProof({ active, marked: !!log, markedOnTime: log?.status === 'on_time', markedAt: log?.markedAt, window: s.windows[p], now: s.now });
          const checkin = data.checkins.find((c) => c.prayer === p);
          return (
            <Card key={p}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt weight="black">{PRAYER_NAMES[p]}</Txt>
                <Txt weight="bold" color={log ? t.green : t.muted}>
                  {log ? (checkin?.status === 'verified' ? 'Kıldı ✓ · Camide ✓' : 'Kıldı ✓') : 'Henüz değil'}
                </Txt>
              </View>
              {proof ? (
                <View style={{ borderRadius: 14, overflow: 'hidden', height: 220 }}>
                  <Image source={{ uri: proof.uri }} style={{ flex: 1 }} resizeMode="cover" accessibilityLabel={`${PRAYER_NAMES[p]} seccade fotoğrafı`} />
                  <TimeStamp prayerName={PRAYER_NAMES[p]} at={proof.takenAt} day={proof.prayerDay} />
                </View>
              ) : null}
              {proof ? <Txt size={12} muted>{Math.max(0, Math.ceil((proof.expiresAt - s.now) / 3600000))} saat sonra silinecek</Txt> : null}
              {active && can.ok && !proof ? <Button small label="Seccade fotoğrafı çek" onPress={() => router.push({ pathname: '/seccade-kanit', params: { prayer: p, active: '1' } })} /> : null}
              {log?.congregation ? (
                checkin ? (
                  <Txt size={13} muted>Cami check-in: {checkin.status === 'verified' ? 'doğrulandı' : 'doğrulama bekliyor'}</Txt>
                ) : (
                  <Button small variant="secondary" label="Camideyim: check-in" onPress={() => router.push({ pathname: '/cami-checkin', params: { prayer: p } })} />
                )
              ) : null}
            </Card>
          );
        })}
      </Section>
      <Note>Arkadaşlarının fotoğrafları da burada, altında yalnızca "Kıldı ✓" ile görünecek; uygunsuz fotoğraf tek dokunuşla bildirilebilecek. Bu ekranda ekran görüntüsü engellenir (Android).</Note>
      <Note>18 yaş altı kullanıcılar için bu özelliğin kapalı tutulması öneriliyor; yaş doğrulaması hesap aşamasında eklenecek.</Note>
      <Note>Örnek veri: üyelerin tercihleri ve fotoğrafları 5. aşamada sunucuya bağlanacak. Fotoğraflar şimdilik yalnızca bu telefonda tutuluyor.</Note>
    </Screen>
  );
}
