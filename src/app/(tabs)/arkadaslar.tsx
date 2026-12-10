import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CheckIcon, FlameIcon } from '../../components/icons';
import { Button, Card, Note, Screen, Section, Title, ToggleRow, Txt } from '../../components/ui';
import { DEMO_FRIENDS, demoClosedToday, demoWeeklyPct } from '../../content/demoFriends';
import { kvGet, kvSet } from '../../data/db';
import { dateKey, weekKey } from '../../domain/time';
import { useApp } from '../../state/AppContext';
import { useFocusData, useMountTime } from '../../state/useAsync';
import { useTheme } from '../../theme';

const MAX_NUDGES_PER_DAY = 2;

/** A1 Arkadaşlar + A4/A5 Ortak seri + A6 Haftalık lig. Sunucu 5. aşamada; şimdilik örnek veri. */
export default function Friends() {
  const t = useTheme();
  const { snapshot: s, settings } = useApp();
  const mountTime = useMountTime();
  const day = s?.day.date ?? dateKey(mountTime);
  const [toast, setToast] = useState<string | null>(null);
  const { data, reload } = useFocusData(async () => {
    const nudges = await kvGet<Record<string, number>>(`nudges:${day}`, {});
    const league = await kvGet<boolean>('leagueOptIn', false);
    return { nudges, league };
  }, [day]);

  const meDone = (s?.doneCount ?? 0) >= 5 || !!s?.excused; // mazeret, diğerlerine "günü kapattı" ile aynı görünür
  const members = [
    { id: 'me', name: settings.profile.nickname || 'Sen', initial: (settings.profile.nickname || 'S')[0].toUpperCase(), color: '#E9B949', done: meDone, mine: true },
    ...DEMO_FRIENDS.map((f) => ({ id: f.id, name: f.name, initial: f.initial, color: f.color, done: demoClosedToday(f.id, day), mine: false })),
  ];
  const waiting = members.filter((m) => !m.done && !m.mine).map((m) => m.name);
  const groupStreak = 9;

  const nudge = async (id: string, name: string) => {
    const n = data?.nudges[id] ?? 0;
    if (n >= MAX_NUDGES_PER_DAY) return;
    await kvSet(`nudges:${day}`, { ...(data?.nudges ?? {}), [id]: n + 1 });
    setToast(`Miraç, ${name}'e koştu: "Ortak seri titriyor ${name}. Bugünü kapatırsan hepimiz rahatlayacağız."`);
    reload();
  };

  const wk = weekKey(day);
  const myPct = Math.round(((s?.doneCount ?? 0) + 30) / 35 * 100);
  const league = [
    ...DEMO_FRIENDS.map((f) => ({ name: f.name, pct: demoWeeklyPct(f.id, wk), me: false })),
    { name: settings.profile.nickname || 'Sen', pct: Math.min(100, myPct), me: true },
  ].sort((a, b) => b.pct - a.pct);

  return (
    <Screen>
      <Title>Arkadaşlar</Title>
      <Card tone="hero">
        <Pressable onPress={() => router.push('/ortak-seri')} accessibilityRole="button" accessibilityLabel="Ortak seri detayı" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <FlameIcon size={44} />
          <View style={{ flex: 1 }}>
            <Txt size={13} weight="bold" color={t.goldBright}>ORTAK SERİ · CUMA EKİBİ</Txt>
            <Txt size={22} weight="black" color={t.heroInk}>{groupStreak} gün birlikte</Txt>
          </View>
          <Txt size={22} color={t.heroInk}>›</Txt>
        </Pressable>
        <Txt color={t.heroMuted}>
          {meDone ? 'Sen günü kapattın. ' : `Sen ${s?.doneCount ?? 0}/5'tesin. `}
          {waiting.length ? `Herkes günü kapatınca ortak seri ${groupStreak + 1} olur; ${waiting.join(', ')} bekleniyor.` : `Herkes günü kapattı, ortak seri ${groupStreak + 1} olacak!`}
        </Txt>
      </Card>

      <Card>
        {members.map((m) => {
          const sent = data?.nudges[m.id] ?? 0;
          return (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: m.color, alignItems: 'center', justifyContent: 'center' }}>
                <Txt weight="black" color="#14213D">{m.initial}</Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="extrabold">{m.name}</Txt>
                <Txt size={13} color={m.done ? t.muted : t.red}>{m.done ? 'Günü kapattı' : m.mine ? `Bugün ${s?.doneCount ?? 0}/5 · senin sıran` : 'Henüz kapatmadı'}</Txt>
              </View>
              {m.done ? (
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.green, alignItems: 'center', justifyContent: 'center' }}>
                  <CheckIcon size={18} />
                </View>
              ) : !m.mine ? (
                <Button small variant={sent >= MAX_NUDGES_PER_DAY ? 'ghost' : 'gold'} label={sent >= MAX_NUDGES_PER_DAY ? 'Dürtüldü' : 'Dürt'} disabled={sent >= MAX_NUDGES_PER_DAY} onPress={() => nudge(m.id, m.name)} />
              ) : null}
            </View>
          );
        })}
      </Card>
      {toast ? (
        <Card tone="green">
          <Txt>{toast}</Txt>
        </Card>
      ) : null}

      <Section title="Haftalık arkadaş ligi">
        <Card>
          <ToggleRow
            title="Lige katıl"
            subtitle="Yalnızca vakit tamamlama yüzdesi görünür"
            value={!!data?.league}
            onChange={async (v) => {
              await kvSet('leagueOptIn', v);
              reload();
            }}
          />
          {data?.league
            ? league.map((l, i) => (
                <View key={l.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, backgroundColor: l.me ? t.greenSoft : 'transparent' }}>
                  <Txt weight="black" style={{ width: 22 }}>{i + 1}</Txt>
                  <Txt weight="bold" style={{ flex: 1 }}>{l.name}</Txt>
                  <Txt weight="black">%{l.pct}</Txt>
                </View>
              ))
            : null}
        </Card>
      </Section>

      <Button label="+ Arkadaş ekle" variant="secondary" onPress={() => router.push('/arkadas-ekle')} />
      <Button label="+ Yeni ortak seri başlat (2–5 kişi)" variant="secondary" disabled />
      <Note>Ortak seride arkadaşların yalnızca günü kapatıp kapatmadığını görür; hangi vakti kıldığın ya da mazeret modu görünmez.</Note>
      <Note>Örnek veri: arkadaşlar, ortak seri ve dürtme 5. aşamada sunucuya bağlanacak.</Note>
    </Screen>
  );
}
