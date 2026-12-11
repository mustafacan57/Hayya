import React from 'react';
import { Pressable, View } from 'react-native';
import { hhmm } from '../domain/time';
import { PrayerLog } from '../domain/types';
import { useTheme } from '../theme';
import { CheckIcon, MosquePinIcon } from './icons';
import { Txt } from './ui';

export type RowState = 'upcoming' | 'current' | 'missed' | 'done';

const STATUS_TEXT = (log: PrayerLog) =>
  log.status === 'qada' ? 'Kaza olarak kılındı' : log.friday ? 'Cuma namazı kılındı' : log.congregation ? 'Cemaatle kılındı' : 'Vaktinde kılındı';

export function PrayerRow({
  name,
  time,
  note,
  state,
  log,
  excused,
  canUndo,
  onPress,
  onUndo,
  dayClosed,
  onMosque,
}: {
  name: string;
  time: number;
  note?: string;
  state: RowState;
  log?: PrayerLog;
  excused: boolean;
  canUndo: boolean;
  onPress: () => void;
  onUndo: () => void;
  dayClosed?: boolean;
  /** Vakit girmiş ve henüz işaretlenmemişken "Camiye yol tarifi" seçeneği. Kıldım işaretlenince kaybolur. */
  onMosque?: () => void;
}) {
  const t = useTheme();
  const isCur = state === 'current' && !excused;
  let sub = note ? note + ' · ' : '';
  if (excused) sub += 'Mazeret modu';
  else if (state === 'done' && log) sub += STATUS_TEXT(log);
  else if (state === 'missed') sub += dayClosed ? 'Vakti çıktı' : 'Vakti çıktı · kaza edilebilir';
  else if (state === 'current') sub += 'Vakit girdi';
  else sub += 'Vakti girmedi';
  const showMosque = !!onMosque && !excused && !log && state === 'current';

  return (
    <View
      style={{
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 18,
        minHeight: 64,
        backgroundColor: state === 'done' && !excused ? t.greenSoft : t.card,
        borderWidth: isCur ? 2 : 1,
        borderColor: isCur ? t.gold : t.line,
        opacity: excused ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessible={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }} accessible accessibilityLabel={`${name}, ${hhmm(time)}, ${sub}`}>
      <Txt size={17} weight="extrabold" style={{ width: 54, fontVariant: ['tabular-nums'] }}>{hhmm(time)}</Txt>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={16} weight="extrabold" numberOfLines={1}>{name}</Txt>
        <Txt size={13} numberOfLines={2} color={state === 'missed' && !excused ? t.red : t.muted}>{sub}</Txt>
      </View>
      </View>
      {excused ? null : state === 'done' ? (
        <View style={{ alignItems: 'center', gap: 2 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: log?.status === 'qada' ? t.greenLight : t.green, alignItems: 'center', justifyContent: 'center' }}>
            <CheckIcon />
          </View>
          {canUndo ? (
            <Pressable onPress={onUndo} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${name} işaretini geri al`}>
              <Txt size={12} weight="bold" color={t.gold}>Geri al</Txt>
            </Pressable>
          ) : null}
        </View>
      ) : state === 'missed' && dayClosed ? null : (
        <Pressable
          onPress={onPress}
          disabled={state === 'upcoming'}
          accessibilityRole="button"
          accessibilityState={{ disabled: state === 'upcoming' }}
          accessibilityLabel={state === 'missed' ? `${name} için kaza işaretle` : `${name} kıldım`}
          style={({ pressed }) => ({
            minHeight: 44,
            minWidth: 78,
            paddingHorizontal: 16,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: state === 'current' ? t.green : state === 'missed' ? 'transparent' : t.line,
            borderWidth: state === 'missed' ? 2 : 0,
            borderColor: t.red,
            borderBottomWidth: state === 'current' && !pressed ? 3 : state === 'missed' ? 2 : 0,
            borderBottomColor: state === 'current' ? t.greenDark : t.red,
            transform: [{ translateY: pressed && state === 'current' ? 2 : 0 }],
          })}
        >
          <Txt size={15} weight="black" color={state === 'current' ? '#FFFFFF' : state === 'missed' ? t.red : t.muted}>
            {state === 'missed' ? 'Kaza' : 'Kıldım'}
          </Txt>
        </Pressable>
      )}
      </View>
      {showMosque ? (
        <Pressable
          onPress={onMosque}
          accessibilityRole="button"
          accessibilityLabel={`${name} için en yakın camiye yol tarifi al`}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            minHeight: 40,
            paddingHorizontal: 12,
            borderRadius: 12,
            backgroundColor: pressed ? t.greenSoft : 'transparent',
            borderWidth: 1,
            borderColor: t.line,
          })}
        >
          <MosquePinIcon size={20} color={t.green} />
          <Txt size={14} weight="bold" style={{ flex: 1 }}>Camiye yol tarifi</Txt>
          <Txt size={13} muted>En yakın cami ›</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

export function SunRow({ time, excused }: { time: number; excused: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, minHeight: 52, borderWidth: 1, borderStyle: 'dashed', borderColor: t.line, opacity: excused ? 0.6 : 0.85 }}>
      <Txt size={17} weight="extrabold" style={{ width: 54 }}>{hhmm(time)}</Txt>
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="extrabold">Güneş</Txt>
        <Txt size={13} muted>Namaz vakti değil, bilgi amaçlı</Txt>
      </View>
    </View>
  );
}
