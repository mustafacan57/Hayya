import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { useScreenGuard } from '../services/screenGuard';
import { Alert, Image, View } from 'react-native';
import { TimeStamp } from '../components/ProofStamp';
import { Button, Card, EmptyState, Loading, Note, Screen, Section, ToggleRow, Txt } from '../components/ui';
import { DEMO_GROUP_ID } from '../content/demoFriends';
import { activeProofs, checkinsForDay, getProofOptIn, setProofOptIn } from '../data/proofs';
import { canTakeProof, proofActive } from '../domain/proof';
import { PRAYER_NAMES, PRAYERS, PrayerKey } from '../domain/types';
import * as social from '../services/social';
import { syncNow } from '../services/sync';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

/** A5: Ortak seri detayı + A8 bugünün seccadeleri + A9 kanıt ayarı + cami check-in. */
export default function GroupStreak() {
  const t = useTheme();
  useScreenGuard();
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();
  const { snapshot: s, settings, updateSettings } = useApp();
  const meName = settings.profile.nickname || 'Sen';
  const day = s?.day.date ?? '';
  const { data, error, reload } = useFocusData(async () => {
    const me: social.Me = { name: meName, closedToday: (s?.doneCount ?? 0) >= 5 || !!s?.excused, doneCount: s?.doneCount ?? 0 };
    const tab = await social.loadFriendsTab(day, me);
    const group = tab.groups.find((g) => g.id === rawId) ?? tab.groups.find((g) => g.myStatus === 'active') ?? null;
    const gid = group?.id ?? DEMO_GROUP_ID;
    const [optIn, mine, checkins, others] = await Promise.all([
      getProofOptIn(gid),
      activeProofs(Date.now()),
      s ? checkinsForDay(s.day.date) : Promise.resolve([]),
      group ? social.groupProofs(group.id, day).catch(() => []) : Promise.resolve([]),
    ]);
    return { group, optIn, mine, checkins, others: others.filter((p) => !p.isMe) };
  }, [day, rawId, s?.doneCount, meName]);

  if (!s || !data)
    return (
      <Screen edges={['bottom']}>
        {error ? <EmptyState tone="error" kind="star" title="Ortak seri açılamadı" body="Bağlantıda bir sorun oldu. Kendi namaz kayıtların etkilenmez." action={{ label: 'Tekrar dene', onPress: reload }} /> : <Loading />}
      </Screen>
    );
  const group = data.group;
  if (!group) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState kind="star" title="Bu ortak seri bulunamadı" body="Seri kapatılmış ya da gruptan çıkarılmış olabilirsin." action={{ label: 'Geri dön', onPress: () => router.back() }} />
      </Screen>
    );
  }
  const activeMembers = group.members.filter((m) => m.status === 'active');
  const optIns = activeMembers.map((m) => (m.isMe ? data.optIn : m.proofConsent));
  const active = proofActive(optIns);
  const isDemo = group.id === DEMO_GROUP_ID;

  const setOptIn = async (on: boolean) => {
    await setProofOptIn(group.id, on);
    await updateSettings({ consents: [...settings.consents, { type: 'seccade_kaniti', version: 'taslak-2026-12', granted: on, at: Date.now() }] });
    syncNow(day, settings).finally(reload);
    reload();
  };

  return (
    <Screen edges={['bottom']}>
      <Card tone="hero">
        <Txt size={13} weight="bold" color={t.goldBright}>{group.name.toLocaleUpperCase('tr-TR')}</Txt>
        <Txt size={22} weight="black" color={t.heroInk}>{group.current} gün birlikte</Txt>
        <Txt color={t.heroMuted}>En uzun: {group.longest} gün · Grup dondurucusu haftada 1 kez bedava</Txt>
      </Card>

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
                setOptIn(false);
                return;
              }
              Alert.alert(
                'Seccade kanıtına onay',
                'Bu özellik arkadaşlarınla birbirinize destek olmanız için; ibadetin kabulü Allah\'a aittir.\n\nSeccade fotoğrafı dini inancını gösteren özel nitelikli kişisel veridir. Fotoğrafların yalnızca bu gruptaki üyelere 24 saat gösterilmesine açık rıza veriyor musun? Onayını istediğin an geri çekebilirsin.',
                [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: 'Onaylıyorum', onPress: () => setOptIn(true) },
                ],
              );
            }}
          />
          {activeMembers.map((m, i) => (
            <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt weight="bold">{m.name}</Txt>
              <Txt muted>{optIns[i] ? 'Açık' : 'Kapalı'}</Txt>
            </View>
          ))}
          <Txt weight="black" color={active ? t.green : t.muted}>{active ? 'Grupta seccade kanıtı etkin' : 'Etkin değil: herkesin açması gerekiyor'}</Txt>
        </Card>
      </Section>

      <Section title="Bugün">
        {PRAYERS.map((p) => {
          const log = s.logs[p];
          const proof = data.mine.find((x) => x.prayerDay === s.day.date && x.prayer === p);
          const can = canTakeProof({ active, marked: !!log, markedOnTime: log?.status === 'on_time', markedAt: log?.markedAt, window: s.windows[p], now: s.now });
          const checkin = data.checkins.find((c) => c.prayer === p);
          const friendsProofs = data.others.filter((x) => x.prayer === p);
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
                  <Image source={{ uri: proof.uri }} style={{ flex: 1 }} resizeMode="cover" accessibilityLabel={`${PRAYER_NAMES[p]} seccade fotoğrafın`} />
                  <TimeStamp prayerName={PRAYER_NAMES[p]} at={proof.takenAt} day={proof.prayerDay} />
                </View>
              ) : null}
              {proof ? <Txt size={12} muted>{Math.max(0, Math.ceil((proof.expiresAt - s.now) / 3600000))} saat sonra silinecek</Txt> : null}
              {active && can.ok && !proof ? <Button small label="Seccade fotoğrafı çek" onPress={() => router.push({ pathname: '/seccade-kanit', params: { prayer: p, active: '1' } })} /> : null}
              {log?.congregation ? (
                checkin ? (
                  <Txt size={13} muted>
                    Cami check-in: {checkin.status === 'verified' ? 'doğrulandı' : checkin.status === 'unverified' ? 'doğrulanamadı (cemaat puanın yine geçerli)' : 'doğrulama bekliyor'}
                  </Txt>
                ) : (
                  <Button small variant="secondary" label="Camideyim: check-in" onPress={() => router.push({ pathname: '/cami-checkin', params: { prayer: p } })} />
                )
              ) : null}
              {friendsProofs.map((fp) => (
                <FriendProof key={fp.id} proof={fp} prayer={p} day={s.day.date} onReported={reload} />
              ))}
            </Card>
          );
        })}
      </Section>
      {!isDemo ? (
        <Button
          small
          variant="ghost"
          label="Ortak seriden ayrıl"
          onPress={() =>
            Alert.alert('Ortak seriden ayrıl', `${group.name} grubundan ayrılmak istiyor musun? Kişisel serin etkilenmez.`, [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Ayrıl', style: 'destructive', onPress: () => social.leaveGroup(group.id).then(() => router.back()) },
            ])
          }
        />
      ) : null}
      <Note>Arkadaşlarının fotoğrafları altında yalnızca "Kıldı ✓" ile görünür; beğeni ya da yorum yoktur. Uygunsuz fotoğrafı "Bildir" ile gizleyebilirsin. Bu ekranda ekran görüntüsü engellenir (Android).</Note>
      <Note>18 yaş altı kullanıcılar için bu özelliğin kapalı tutulması öneriliyor; yaş doğrulaması hesap aşamasında eklenecek.</Note>
      {isDemo ? <Note>Örnek veri: sunucu bağlantısı ayarlanınca gerçek grup üyeleri ve fotoğrafları görünür.</Note> : null}
    </Screen>
  );
}

function FriendProof({ proof, prayer, day, onReported }: { proof: social.GroupProof; prayer: PrayerKey; day: string; onReported: () => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {proof.url ? (
        <View style={{ borderRadius: 14, overflow: 'hidden', height: 200 }}>
          <Image source={{ uri: proof.url }} style={{ flex: 1 }} resizeMode="cover" accessibilityLabel={`${proof.name}, ${PRAYER_NAMES[prayer]} seccade fotoğrafı`} />
          <TimeStamp prayerName={PRAYER_NAMES[prayer]} at={proof.takenAt} day={day} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt weight="bold" color={t.green}>{proof.name} · Kıldı ✓</Txt>
        <Button
          small
          variant="ghost"
          label="Bildir"
          onPress={() =>
            Alert.alert('Fotoğrafı bildir', 'Fotoğraf hemen gizlenir ve incelemeye gönderilir.', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Bildir', style: 'destructive', onPress: () => social.reportProof(proof.id).then(onReported).catch(onReported) },
            ])
          }
        />
      </View>
    </View>
  );
}
