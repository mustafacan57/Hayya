import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { Celebration } from '../../components/Celebration';
import { FlameIcon, StarIcon, CheckIcon, TesbihIcon } from '../../components/icons';
import { MarkSheet, SheetTarget } from '../../components/MarkSheet';
import { Mascot, MascotMood } from '../../components/Mascot';
import { PrayerRow, RowState, SunRow } from '../../components/PrayerRow';
import { ReportCard } from '../../components/ReportCard';
import { Button, Card, Note, Pill, ProgressBar, Screen, Section, Txt } from '../../components/ui';
import { activePrayer, nextPrayer, slotState } from '../../domain/prayerDay';
import { formatDuration, hhmm, isFriday, longDate } from '../../domain/time';
import { PRAYER_NAMES, PRAYERS, PrayerKey } from '../../domain/types';
import { openNearestMosque } from '../../services/mosqueDirections';
import { anyProofGroup } from '../../services/social';
import { badgeByCode, UNDO_WINDOW_MS, useApp } from '../../state/AppContext';
import { useTheme } from '../../theme';

const DATIVE: Record<PrayerKey, string> = { fajr: 'Sabaha', dhuhr: 'Öğleye', asr: 'İkindiye', maghrib: 'Akşama', isha: 'Yatsıya' };

/** B1: Bugün (ana ekran). Reklam yok. */
export default function Today() {
  const t = useTheme();
  const app = useApp();
  const { snapshot: s, settings } = app;
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  if (!s) {
    return (
      <Screen>
        <Txt muted>{app.error ? `Bir sorun oluştu: ${app.error}` : 'Vakitler hazırlanıyor...'}</Txt>
        {app.error ? <Button label="Tekrar dene" onPress={app.refresh} /> : null}
      </Screen>
    );
  }

  const now = s.now;
  const dayEnd = s.nextDay.imsak;
  const missedOpen = PRAYERS.some((p) => !s.logs[p] && slotState(s.windows[p], now) === 'missed');

  let mood: MascotMood = 'happy';
  let say = 'Harika gidiyorsun! Sıradaki vakitte de buradayım.';
  if (s.excused) say = 'Mazeret modundasın. Ben köşemde sessizce bekliyorum, serin güvende.';
  else if (s.doneCount === 5) {
    mood = 'excited';
    say = 'Beşte beş! Sevinçten püsküllerim birbirine dolandı.';
  } else if (missedOpen) {
    mood = 'sad';
    say = 'Bir vakit kaçtı mı? Dram yapmıyorum... ama kaza olarak kılarsan serimiz kurtulur.';
  } else if (s.doneCount === 0) say = 'Bugün ilk namazını işaretle, ben de sevinçten zıplayayım.';

  const next = nextPrayer(s.windows, now);
  const active = activePrayer(s.windows, now);
  let headline = '';
  if (s.excused) headline = 'Mazeret modu';
  else if (next) headline = `${DATIVE[next.prayer]} ${formatDuration(next.at - now)}`;
  else headline = `Yatsı vakti, İmsak'a ${formatDuration(dayEnd - now)}`;
  const nowLabel = active ? `Şu an ${hhmm(now)} · ${PRAYER_NAMES[active]} vakti` : `Şu an ${hhmm(now)}`;

  const onChoose = async (k: Parameters<typeof app.mark>[1]) => {
    const target = sheet;
    setSheet(null);
    if (!target) return;
    try {
      await app.mark(target.prayer, k);
    } catch (e) {
      Alert.alert('İşaretlenemedi', e instanceof Error ? e.message : String(e));
      return;
    }
    if (k === 'mosque') {
      router.push({ pathname: '/cami-checkin', params: { prayer: target.prayer } });
      return;
    }
    // Ortak seride seccade kanıtı etkinse isteğe bağlı kamera önerisi (Geç her zaman mümkün)
    if (k !== 'qada' && (await anyProofGroup())) {
      Alert.alert('Seccade fotoğrafı?', 'Ortak serinde seccade kanıtı açık. İstersen şimdi bir fotoğraf ekle; zorunlu değil.', [
        { text: 'Geç', style: 'cancel' },
        { text: 'Çek', onPress: () => router.push({ pathname: '/seccade-kanit', params: { prayer: target.prayer, active: '1' } }) },
      ]);
    }
  };

  const onUndo = async (p: PrayerKey) => {
    try {
      await app.undo(p);
    } catch (e) {
      Alert.alert('Geri alınamadı', e instanceof Error ? e.message : String(e));
    }
  };

  const friday = isFriday(s.day.date);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Image
            source={t.dark ? require('../../../assets/logo-yatay-koyu.png') : require('../../../assets/logo-yatay.png')}
            style={{ width: 112, height: 44, marginLeft: -4 }}
            resizeMode="contain"
            accessibilityRole="header"
            accessibilityLabel="Hayya"
          />
          <Txt size={13} muted numberOfLines={1}>{longDate(s.day.date)} · {settings.place?.label}</Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => router.push('/tesbihat')} accessibilityRole="button" accessibilityLabel="Tesbih" style={{ alignItems: 'center', marginTop: -6 }}>
            <TesbihIcon size={36} color={t.green} accent={t.goldBright} />
            <Txt size={11} weight="extrabold" color={t.green} style={{ marginTop: -2 }}>Tesbih</Txt>
          </Pressable>
          <Pressable onPress={() => router.push('/seri')} accessibilityRole="button" accessibilityLabel={`${s.streak} günlük seri`}>
            <Pill>
              <FlameIcon inner={false} />
              <Txt weight="extrabold">{s.streak}</Txt>
            </Pill>
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs)/profil')} accessibilityRole="button" accessibilityLabel={`${s.xp} XP`}>
            <Pill>
              <StarIcon />
              <Txt weight="extrabold">{s.xp}</Txt>
            </Pill>
          </Pressable>
        </View>
      </View>

      <ReportCard today={s.day.date} />

      {app.events.length ? (
        <Card tone="ice">
          {app.events.map((e, i) => (
            <Txt key={i} size={14}>
              {e.type === 'freeze_used'
                ? 'Seri kurtarıldı: dondurucu dün serini korudu. Kılınamayan namazı kaza etmeyi unutma.'
                : `Yeniden başlıyoruz. Dün yetişemedin, olur. ${e.lost} günlük serin en uzun serilerin arasında saklı; bugün yeni bir gün.`}
            </Txt>
          ))}
          <Button small variant="secondary" label="Tamam" onPress={app.dismissEvents} />
        </Card>
      ) : null}

      {app.newBadges.length ? (
        <Card tone="green">
          <Txt weight="black">Yeni rozet!</Txt>
          <Txt>{app.newBadges.map((c) => badgeByCode[c]?.name).filter(Boolean).join(', ')}</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Rozetlerim" onPress={() => { app.dismissBadges(); router.push('/rozetler'); }} style={{ flex: 1 }} />
            <Button small variant="secondary" label="Kapat" onPress={app.dismissBadges} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}

      <View style={{ backgroundColor: t.hero, borderRadius: 24, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={{ width: 96, height: 96, borderRadius: 20, backgroundColor: 'rgba(255,217,120,0.08)', alignItems: 'center', justifyContent: 'center' }}>
          <Mascot mood={s.excused ? 'happy' : mood} size={96} onPress={app.tapMascot} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={12} weight="bold" color={t.goldBright} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>{nowLabel}</Txt>
          <Txt size={22} weight="black" color={t.heroInk} style={{ marginVertical: 2 }}>{headline}</Txt>
          <Txt size={14} color={t.heroMuted}>{say}</Txt>
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt size={14} weight="bold">Bugün {s.doneCount}/5 vakit</Txt>
          <Txt size={14} muted>Gün tamamlanınca seri +1</Txt>
        </View>
        <ProgressBar value={s.doneCount / 5} />
      </View>

      {s.excused ? (
        <Card>
          <Txt size={14} muted>Mazeret modu açık. Bugün seriyi etkilemez; vakitler yalnızca bilgi için gösteriliyor.</Txt>
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        {PRAYERS.map((p) => {
          const log = s.logs[p];
          const st: RowState = log ? 'done' : slotState(s.windows[p], now);
          const note = p === 'fajr' ? 'İmsak' : p === 'dhuhr' && friday ? 'Cuma' : undefined;
          return (
            <React.Fragment key={p}>
              <PrayerRow
                name={PRAYER_NAMES[p]}
                time={s.windows[p].start}
                note={note}
                state={st}
                log={log}
                excused={s.excused}
                canUndo={!!log && now - log.markedAt < UNDO_WINDOW_MS}
                onPress={() => setSheet({ prayer: p, mode: st === 'missed' ? 'qada' : 'on_time', friday })}
                onUndo={() => onUndo(p)}
                onMosque={() => void openNearestMosque()}
              />
              {p === 'fajr' ? <SunRow time={s.day.sunrise} excused={s.excused} /> : null}
            </React.Fragment>
          );
        })}
      </View>

      <Section title="Günlük görevler">
        <Card>
          {s.quests.map((q) => (
            <View key={q.code} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: q.done ? t.green : 'transparent', borderWidth: q.done ? 0 : 2, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
                {q.done ? <CheckIcon size={16} /> : null}
              </View>
              <Txt style={{ flex: 1 }} weight="bold" muted={q.done}>{q.title}</Txt>
              <Txt weight="black" color={t.gold} size={14}>+{q.xp}</Txt>
            </View>
          ))}
        </Card>
      </Section>

      <Button label="Zikirmatik" variant="secondary" onPress={() => router.push('/zikirmatik')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Kıble" variant="secondary" onPress={() => router.push('/kible')} style={{ flex: 1 }} />
        <Button label={s.excused ? 'Mazeret modunu kapat' : 'Mazeret modu'} variant="secondary" onPress={() => router.push('/mazeret')} style={{ flex: 1 }} />
      </View>
      <Note>
        Vakitler: {s.day.source === 'aladhan' ? 'Aladhan, Diyanet yöntemi' : 'cihazda hesaplandı (internet yok)'} · Bu ekranda reklam gösterilmez.
      </Note>

      <MarkSheet target={sheet} onClose={() => setSheet(null)} onChoose={onChoose} />
      <Celebration data={app.celebration} onClose={app.dismissCelebration} />
    </Screen>
  );
}
