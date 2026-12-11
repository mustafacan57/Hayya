import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { GeoPattern } from '../../components/geo';
import { useToast } from '../../components/Toast';
import { Celebration } from '../../components/Celebration';
import { FlameIcon, StarIcon, CheckIcon } from '../../components/icons';
import { TesbihBadge } from '../../components/TesbihBadge';
import { MarkSheet, SheetTarget } from '../../components/MarkSheet';
import { Mascot, MascotMood } from '../../components/Mascot';
import { PrayerRow, RowState, SunRow } from '../../components/PrayerRow';
import { ReportCard } from '../../components/ReportCard';
import { Button, Card, EmptyState, Loading, Note, Pill, Screen, Section, Txt } from '../../components/ui';
import { activePrayer, nextPrayer, slotState } from '../../domain/prayerDay';
import { formatDuration, hhmm, isFriday, longDate } from '../../domain/time';
import { PRAYER_NAMES, PRAYERS, PrayerKey } from '../../domain/types';
import { openNearestMosque } from '../../services/mosqueDirections';
import { anyProofGroup } from '../../services/social';
import { badgeByCode, UNDO_WINDOW_MS, useApp } from '../../state/AppContext';
import { MOTION, useTheme } from '../../theme';

const DATIVE: Record<PrayerKey, string> = { fajr: 'Sabaha', dhuhr: 'Öğleye', asr: 'İkindiye', maghrib: 'Akşama', isha: 'Yatsıya' };

/** B1: Bugün (ana ekran). Reklam yok. */
export default function Today() {
  const t = useTheme();
  const app = useApp();
  const { snapshot: s, settings } = app;
  const [sheet, setSheet] = useState<SheetTarget | null>(null);
  const toast = useToast();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const mascotSize = narrow ? 72 : 96;

  if (!s) {
    return (
      <Screen>
        {app.error ? (
          <EmptyState kind="crescent" tone="error" title="Vakitler hesaplanamadı" body={`Bir sorun oluştu: ${app.error}`} action={{ label: 'Tekrar dene', onPress: app.refresh }} />
        ) : (
          <Loading label="Vakitler hazırlanıyor" />
        )}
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
      toast({ tone: 'error', text: `İşaretlenemedi: ${e instanceof Error ? e.message : String(e)}` });
      return;
    }
    toast({
      key: `mark:${target.prayer}`,
      text: k === 'qada' ? `${PRAYER_NAMES[target.prayer]} kazası kaydedildi. Allah kabul etsin.` : `${PRAYER_NAMES[target.prayer]} namazı kaydedildi. Allah kabul etsin.`,
      action: { label: 'Geri al', onPress: () => void onUndo(target.prayer) },
    });
    if (k === 'mosque') {
      router.push({ pathname: '/cami-checkin', params: { prayer: target.prayer } });
      return;
    }
    // Ortak seride seccade kanıtı etkinse isteğe bağlı kamera önerisi (Geç her zaman mümkün)
    if (Platform.OS !== 'web' && k !== 'qada' && (await anyProofGroup())) {
      Alert.alert('Seccade fotoğrafı?', 'Ortak serinde seccade kanıtı açık. İstersen şimdi bir fotoğraf ekle; zorunlu değil.', [
        { text: 'Geç', style: 'cancel' },
        { text: 'Çek', onPress: () => router.push({ pathname: '/seccade-kanit', params: { prayer: target.prayer, active: '1' } }) },
      ]);
    }
  };

  const onUndo = async (p: PrayerKey) => {
    try {
      await app.undo(p);
      toast({ key: `mark:${p}`, tone: 'info', text: `${PRAYER_NAMES[p]} işareti geri alındı.` });
    } catch (e) {
      toast({ tone: 'error', text: `Geri alınamadı: ${e instanceof Error ? e.message : String(e)}` });
    }
  };

  const friday = isFriday(s.day.date);
  const windowProgress = active && !s.excused ? Math.min(1, Math.max(0, (now - s.windows[active].start) / Math.max(1, s.windows[active].end - s.windows[active].start))) : null;

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Image
            source={t.dark ? require('../../../assets/logo-yatay-koyu.png') : require('../../../assets/logo-yatay.png')}
            style={{ width: narrow ? 98 : 112, height: narrow ? 38 : 44, marginLeft: -4 }}
            resizeMode="contain"
            accessibilityRole="header"
            accessibilityLabel="Hayya"
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: narrow ? 6 : 8 }}>
            <TesbihBadge onPress={() => router.push('/tesbihat')} />
            <Pressable onPress={() => router.push('/seri')} accessibilityRole="button" accessibilityLabel={`${s.streak} günlük seri`} hitSlop={4}>
              <Pill style={narrow ? { paddingHorizontal: 8 } : undefined}>
                <FlameIcon inner={false} />
                <Txt weight="extrabold">{s.streak}</Txt>
              </Pill>
            </Pressable>
            <Pressable onPress={() => router.push('/(tabs)/profil')} accessibilityRole="button" accessibilityLabel={`${s.xp} XP`} hitSlop={4}>
              <Pill style={narrow ? { paddingHorizontal: 8 } : undefined}>
                <StarIcon />
                <Txt weight="extrabold">{s.xp}</Txt>
              </Pill>
            </Pressable>
          </View>
        </View>
        <Txt size={13} muted numberOfLines={1}>{longDate(s.day.date)}{settings.place?.label ? ` · ${settings.place.label}` : ''}</Txt>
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

      <View style={{ backgroundColor: t.hero, borderRadius: 24, padding: narrow ? 14 : 18, flexDirection: 'row', gap: narrow ? 10 : 14, alignItems: 'center', overflow: 'hidden' }}>
        <GeoPattern id="bugun" opacity={0.1} />
        <View style={{ width: mascotSize, height: mascotSize, borderRadius: 20, backgroundColor: 'rgba(255,217,120,0.08)', alignItems: 'center', justifyContent: 'center' }}>
          <Mascot mood={s.excused ? 'happy' : mood} size={mascotSize} onPress={app.tapMascot} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt size={12} weight="bold" color={t.goldBright} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{nowLabel}</Txt>
          <Txt size={narrow ? 20 : 22} weight="black" color={t.heroInk}>{headline}</Txt>
          {windowProgress != null ? (
            <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(247,244,236,0.16)', overflow: 'hidden', marginVertical: 4 }} accessibilityLabel={`Vaktin %${Math.round(windowProgress * 100)}'i geçti`}>
              <View style={{ height: 4, width: `${Math.round(windowProgress * 100)}%`, backgroundColor: t.goldBright, borderRadius: 2 }} />
            </View>
          ) : null}
          <Txt size={14} color={t.heroMuted}>{say}</Txt>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <Txt size={15} weight="black">Bugün {s.doneCount}/5 vakit</Txt>
          <Txt size={13} muted numberOfLines={1} style={{ flexShrink: 1 }}>{s.doneCount === 5 ? 'Gün tamam, seri +1' : 'Gün tamamlanınca seri +1'}</Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 5, now: s.doneCount }}>
          {PRAYERS.map((p) => {
            const log = s.logs[p];
            return <View key={p} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: log ? (log.status === 'qada' ? t.greenLight : t.green) : t.line }} />;
          })}
        </View>
      </View>

      {s.excused ? (
        <Card>
          <Txt size={14} muted>Mazeret modu açık. Bugün seriyi etkilemez; vakitler yalnızca bilgi için gösteriliyor.</Txt>
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        {PRAYERS.map((p, i) => {
          const log = s.logs[p];
          const st: RowState = log ? 'done' : slotState(s.windows[p], now);
          const note = p === 'fajr' ? 'İmsak' : p === 'dhuhr' && friday ? 'Cuma' : undefined;
          return (
            <Animated.View key={p} entering={FadeInDown.delay(i * MOTION.stagger).duration(MOTION.slow)} style={{ gap: 10 }}>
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
            </Animated.View>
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
