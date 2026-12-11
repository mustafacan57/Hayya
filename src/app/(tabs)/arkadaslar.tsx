import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CheckIcon, FlameIcon } from '../../components/icons';
import { Button, Card, EmptyState, Note, Screen, Section, Title, ToggleRow, Txt } from '../../components/ui';
import { dateKey } from '../../domain/time';
import * as social from '../../services/social';
import { useApp } from '../../state/AppContext';
import { useFocusData, useMountTime } from '../../state/useAsync';
import { useTheme } from '../../theme';

/** A1 Arkadaşlar + A4/A5 Ortak seri + A6 Haftalık lig. Sunucu yoksa örnek veriyle çalışır. */
export default function Friends() {
  const t = useTheme();
  const { snapshot: s, settings } = useApp();
  const mountTime = useMountTime();
  const day = s?.day.date ?? dateKey(mountTime);
  const [toast, setToast] = useState<string | null>(null);
  const meName = settings.profile.nickname || 'Sen';
  const me: social.Me = { name: meName, closedToday: (s?.doneCount ?? 0) >= 5 || !!s?.excused, doneCount: s?.doneCount ?? 0 };
  const { data, reload } = useFocusData(async () => {
    const [tab, nudges] = await Promise.all([social.loadFriendsTab(day, me), social.nudgesSent(day)]);
    return { tab, nudges };
  }, [day, me.name, me.closedToday, me.doneCount]);

  const tab = data?.tab;
  const groups = tab?.groups ?? [];
  const activeGroups = groups.filter((g) => g.myStatus === 'active');
  const invites = groups.filter((g) => g.myStatus === 'invited');
  const incoming = (tab?.friends ?? []).filter((f) => f.status === 'pending' && f.incoming);
  const accepted = (tab?.friends ?? []).filter((f) => f.status === 'accepted');

  const nudge = async (g: social.Group, m: social.Member) => {
    try {
      const r = await social.nudge(day, g.id, m.id);
      if (r.ok) setToast(`Miraç, ${m.name} için yola çıktı: "Ortak seri seni bekliyor. Bugünü kapatırsan hepimiz rahatlayacağız."`);
      else if (r.reason === 'already_closed') setToast(`${m.name} günü az önce kapatmış.`);
      else setToast('Bugünlük dürtme hakkın doldu.');
    } catch {
      setToast('Dürtme gönderilemedi. İnternet bağlantını kontrol et.');
    }
    reload();
  };

  const answerGroup = (g: social.Group, accept: boolean) => {
    if (!accept) {
      social.respondGroup(g.id, false).then(reload);
      return;
    }
    Alert.alert(
      `${g.name} grubuna katıl`,
      'Gruptakiler yalnızca günü kapatıp kapatmadığını görür; hangi vakti kıldığın, kaza ya da mazeret görünmez. Katılmak istiyor musun?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Katıl', onPress: () => social.respondGroup(g.id, true).then(reload) },
      ],
    );
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Title>Arkadaşlar</Title>
        {tab?.demo ? (
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: t.iceSoft }} accessibilityLabel="Örnek veri gösteriliyor">
            <Txt size={12} weight="extrabold" color={t.iceDeep}>Örnek görünüm</Txt>
          </View>
        ) : null}
      </View>
      {tab?.error ? (
        <EmptyState
          kind="star"
          tone="error"
          title="Sunucuya bağlanılamadı"
          body="İnternet gelince arkadaşların ve ortak serilerin burada görünecek. Namaz işaretlerin cihazda güvende."
          action={{ label: 'Tekrar dene', onPress: reload }}
        />
      ) : null}

      {incoming.map((f) => (
        <Card key={f.id} tone="green">
          <Txt><Txt weight="black">{f.name}</Txt> seni arkadaş olarak eklemek istiyor.</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button small label="Kabul et" onPress={() => social.respondFriend(f.id, true).then(reload)} />
            <Button small variant="ghost" label="Sil" onPress={() => social.respondFriend(f.id, false).then(reload)} />
          </View>
        </Card>
      ))}

      {invites.map((g) => (
        <Card key={g.id} tone="green">
          <Txt><Txt weight="black">{g.name}</Txt> ortak serisine davet edildin ({g.members.map((m) => m.name).filter((n) => n !== meName).join(', ')}).</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button small label="Katıl" onPress={() => answerGroup(g, true)} />
            <Button small variant="ghost" label="Reddet" onPress={() => answerGroup(g, false)} />
          </View>
        </Card>
      ))}

      {activeGroups.map((g) => {
        const active = g.members.filter((m) => m.status === 'active');
        const waiting = active.filter((m) => !m.closedToday && !m.isMe).map((m) => m.name);
        const mine = active.find((m) => m.isMe);
        return (
          <React.Fragment key={g.id}>
            <Card tone="hero">
              <Pressable
                onPress={() => router.push({ pathname: '/ortak-seri', params: { id: g.id } })}
                accessibilityRole="button"
                accessibilityLabel={`${g.name} ortak seri detayı`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <FlameIcon size={44} />
                <View style={{ flex: 1 }}>
                  <Txt size={13} weight="bold" color={t.goldBright}>ORTAK SERİ · {g.name.toLocaleUpperCase('tr-TR')}</Txt>
                  <Txt size={22} weight="black" color={t.heroInk}>{g.current} gün birlikte</Txt>
                </View>
                <Txt size={22} color={t.heroInk}>›</Txt>
              </Pressable>
              <Txt color={t.heroMuted}>
                {mine?.closedToday ? 'Sen günü kapattın. ' : `Sen ${s?.doneCount ?? 0}/5'tesin. `}
                {active.length < 2
                  ? 'Davet ettiğin arkadaşlar katılınca seri başlayacak.'
                  : waiting.length
                    ? `Herkes günü kapatınca ortak seri ${g.current + 1} olur; ${waiting.join(', ')} bekleniyor.`
                    : mine?.closedToday
                      ? `Herkes günü kapattı, ortak seri ${g.current + 1} olacak!`
                      : `Bir tek sen kaldın; günü kapatınca ortak seri ${g.current + 1} olur.`}
              </Txt>
            </Card>
            <Card>
              {g.members.map((m) => {
                const sent = data?.nudges[m.id] ?? 0;
                const limit = sent >= social.MAX_NUDGES_PER_DAY;
                return (
                  <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: m.color, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt weight="black" color="#10291F">{m.initial}</Txt>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt weight="extrabold">{m.name}</Txt>
                      <Txt size={13} color={m.closedToday ? t.muted : t.red}>
                        {m.status === 'invited'
                          ? 'Davet bekliyor'
                          : m.closedToday
                            ? `Günü kapattı${m.mosqueToday ? ' · Camide ✓' : ''}`
                            : m.isMe
                              ? `Bugün ${s?.doneCount ?? 0}/5 · senin sıran`
                              : 'Henüz kapatmadı'}
                      </Txt>
                    </View>
                    {m.status !== 'active' ? null : m.closedToday ? (
                      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.green, alignItems: 'center', justifyContent: 'center' }}>
                        <CheckIcon size={18} />
                      </View>
                    ) : !m.isMe ? (
                      <Button small variant={limit ? 'ghost' : 'gold'} label={limit ? 'Dürtüldü' : 'Dürt'} disabled={limit} onPress={() => nudge(g, m)} />
                    ) : null}
                  </View>
                );
              })}
            </Card>
          </React.Fragment>
        );
      })}
      {toast ? (
        <Card tone="green">
          <Txt>{toast}</Txt>
        </Card>
      ) : null}

      {tab && !tab.demo && !tab.error && !activeGroups.length && !invites.length ? (
        <Card>
          <EmptyState
            kind="star"
            title="Henüz ortak serin yok"
            body="2–5 arkadaşınla birlikte seri tut: herkes günü kapatınca seri +1 olur, biri geride kalırsa grup dondurucusu devreye girer."
          />
        </Card>
      ) : null}

      <Section title="Haftalık arkadaş ligi">
        <Card>
          <ToggleRow
            title="Lige katıl"
            subtitle="Yalnızca vakit tamamlama yüzdesi görünür"
            value={!!tab?.leagueOptIn}
            onChange={async (v) => {
              await social.setLeagueOptIn(v).catch(() => {});
              reload();
            }}
          />
          {tab?.leagueOptIn
            ? tab.league.map((l, i) => (
                <View key={`${l.name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, backgroundColor: l.me ? t.greenSoft : 'transparent' }}>
                  <Txt weight="black" style={{ width: 22 }}>{i + 1}</Txt>
                  <Txt weight="bold" style={{ flex: 1 }}>{l.name}</Txt>
                  <Txt weight="black">%{l.pct}</Txt>
                </View>
              ))
            : null}
        </Card>
      </Section>

      <Button label="+ Arkadaş ekle" variant="secondary" onPress={() => router.push('/arkadas-ekle')} />
      <Button
        label="+ Yeni ortak seri başlat (2–5 kişi)"
        variant="secondary"
        disabled={!tab || tab.demo || accepted.length === 0}
        onPress={() => router.push('/yeni-ortak-seri')}
      />
      {tab && !tab.demo && accepted.length === 0 ? <Txt size={13} muted>Ortak seri için önce bir arkadaş ekle.</Txt> : null}
      <Note>Ortak seride arkadaşların yalnızca günü kapatıp kapatmadığını görür; hangi vakti kıldığın ya da mazeret modu görünmez.</Note>
      {tab?.demo ? <Note>Örnek görünüm: sunucu bağlantısı ayarlanınca gerçek arkadaşların burada olacak.</Note> : null}
    </Screen>
  );
}
