import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Mascot } from '../components/Mascot';
import { Button, Card, ProgressBar, Screen, Segmented, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { kvSet } from '../data/db';
import { buildReport, PeriodReport, periodBounds, ReportKind, shiftPeriod } from '../domain/reports';
import { dateKey } from '../domain/time';
import { PRAYER_NAMES, PRAYERS } from '../domain/types';
import { useApp } from '../state/AppContext';
import { useFocusData, useMountTime } from '../state/useAsync';
import { useTheme } from '../theme';

const pct = (x: number | null) => (x === null ? '—' : `%${Math.round(x * 100)}`);

function Ring({ value, size = 132, color, track }: { value: number; size?: number; color: string; track: string }) {
  const sw = 12;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={sw} fill="none" />
      <Circle
        cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round"
        strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))} rotation={-90} origin={`${size / 2}, ${size / 2}`}
      />
    </Svg>
  );
}

/** Teşvik eden, suçlamayan tek cümle (Miraç'ın sesi). */
function headline(r: PeriodReport): { text: string; mood: 'happy' | 'excited' | 'sad' } {
  if (r.closedDays === 0) return { text: 'Bu dönem henüz kapanmış gün yok. Rapor günler geçtikçe dolacak.', mood: 'happy' };
  const rate = r.completeRate ?? 0;
  if (rate >= 1) return { text: 'Maşallah, her gün eksiksiz! Miraç terlikleriyle zıplıyor.', mood: 'excited' };
  if (rate >= 0.7) return { text: 'Çok güzel bir dönem. Az kaldı, tamamına ermek senin elinde.', mood: 'happy' };
  if (r.prevCompleteRate !== null && rate > r.prevCompleteRate) return { text: 'Geçen döneme göre daha iyisin. Adım adım devam.', mood: 'happy' };
  return { text: 'Her yeni gün yeni bir başlangıç. Kaçanları kaza ederek telafi edebilirsin.', mood: 'sad' };
}

/**
 * Haftalık ve aylık rapor. Ayın son günü ve her Pazar Bugün ekranında kart ve akşam bildirimiyle açılır;
 * geçmiş dönemlere oklarla gidilir. Veriler yalnızca cihazdaki kayıtlardan hesaplanır.
 */
export default function Report() {
  const t = useTheme();
  const params = useLocalSearchParams<{ kind?: string; day?: string }>();
  const { snapshot } = useApp();
  const mountTime = useMountTime();
  const today = snapshot?.day.date ?? dateKey(mountTime);
  const [kind, setKind] = useState<ReportKind>(params.kind === 'week' ? 'week' : 'month');
  const [anchor, setAnchor] = useState(params.day ?? today);

  const { data } = useFocusData(async () => {
    const { start } = periodBounds(kind, shiftPeriod(kind, anchor, -1));
    const [summaries, logs, excused] = await Promise.all([repo.summaries(), repo.logsBetween(start, periodBounds(kind, anchor).end), repo.excusedDays()]);
    const r = buildReport(kind, anchor, { summaries, logs, excused, today });
    // Görüldü: Bugün ekranındaki rapor kartı bu dönem için kapanır
    await kvSet(`report.seen.${kind}.${r.start}`, true);
    return r;
  }, [kind, anchor, today]);

  const isCurrent = periodBounds(kind, anchor).start === periodBounds(kind, today).start;
  const r = data;
  const h = r ? headline(r) : null;
  const delta = r && r.completeRate !== null && r.prevCompleteRate !== null ? Math.round((r.completeRate - r.prevCompleteRate) * 100) : null;

  return (
    <Screen edges={['bottom']}>
      <Segmented
        options={[{ value: 'week', label: 'Haftalık' }, { value: 'month', label: 'Aylık' }]}
        value={kind}
        onChange={(v) => { setKind(v); setAnchor(today); }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button small variant="ghost" label="‹" accessibilityLabel="Önceki dönem" onPress={() => setAnchor(shiftPeriod(kind, anchor, -1))} />
        <Txt weight="black" size={18}>{r?.label ?? ''}</Txt>
        <Button small variant="ghost" label="›" accessibilityLabel="Sonraki dönem" disabled={isCurrent} onPress={() => setAnchor(shiftPeriod(kind, anchor, 1))} />
      </View>

      {!r ? <Txt muted>Hazırlanıyor...</Txt> : (
        <>
          <Card tone="hero" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              <Ring value={r.completeRate ?? 0} color={t.goldBright} track="rgba(255,255,255,0.14)" />
              <View style={{ position: 'absolute', alignItems: 'center' }}>
                <Txt size={30} weight="black" color={t.heroInk}>{pct(r.completeRate)}</Txt>
                <Txt size={11} weight="bold" color={t.heroMuted}>eksiksiz gün</Txt>
              </View>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Txt size={28} weight="black" color={t.heroInk}>{r.completeDays}<Txt size={16} color={t.heroMuted}> / {r.closedDays} gün</Txt></Txt>
              <Txt size={14} color={t.heroMuted}>{r.prayed} vakit kılındı{r.possible ? ` · ${r.missed} vakit kaçtı` : ''}</Txt>
              {delta !== null ? (
                <Txt size={13} weight="extrabold" color={delta >= 0 ? '#8FD0A8' : '#F2A65E'}>
                  {delta >= 0 ? '▲' : '▼'} geçen {kind === 'week' ? 'haftaya' : 'aya'} göre {Math.abs(delta)} puan
                </Txt>
              ) : null}
            </View>
          </Card>

          {h ? (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Mascot mood={h.mood} size={64} />
              <Txt style={{ flex: 1 }}>{h.text}</Txt>
            </Card>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {[
              ['Vaktinde', r.onTime, t.green],
              ['Kaza', r.qada, t.gold],
              ['Kaçırılan', r.missed, '#E08A3C'],
              ['Cemaatle', r.congregation, t.green],
              ['Dondurulan gün', r.frozenDays, '#2C6FA8'],
              ['Mazeretli gün', r.excusedDays, t.muted],
            ].map(([label, value, color]) => (
              <Card key={label as string} style={{ width: '48%', flexGrow: 1, gap: 2, padding: 14 }}>
                <Txt size={26} weight="black" color={color as string}>{value as number}</Txt>
                <Txt size={13} muted>{label as string}</Txt>
              </Card>
            ))}
          </View>

          <Card>
            <Txt weight="black">Vakit vakit kaçırılan</Txt>
            {PRAYERS.map((p) => {
              const v = r.missedByPrayer[p];
              return (
                <View key={p} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Txt weight="bold">{PRAYER_NAMES[p]}</Txt>
                    <Txt muted>{v ? `${v} kez` : 'hiç'}</Txt>
                  </View>
                  <ProgressBar value={r.closedDays ? v / r.closedDays : 0} color="#F2A65E" height={8} />
                </View>
              );
            })}
            {r.mostMissed ? <Txt size={13} muted>En çok {PRAYER_NAMES[r.mostMissed].toLocaleLowerCase('tr')} namazı kaçtı. O vakit için bildirim ya da alarm kurmak işe yarayabilir.</Txt> : null}
          </Card>

          <Txt size={12} muted center>
            {isCurrent ? 'Dönem bitmedi: bugün ve sonraki günler kaçırılan sayılmaz. ' : ''}Mazeretli günler oranlara girmez. Rapor yalnızca bu telefondaki kayıtlardan hesaplanır.
          </Txt>
        </>
      )}
    </Screen>
  );
}
