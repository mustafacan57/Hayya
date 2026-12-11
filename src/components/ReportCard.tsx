import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { kvGet } from '../data/db';
import { periodBounds, periodLabel, ReportKind, reportsDue } from '../domain/reports';
import { addDays } from '../domain/time';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';
import { Txt } from './ui';

/**
 * Pazar günü haftalık, ayın son günü aylık rapor kartı. Ertesi gün de (açılmadıysa) görünür kalır;
 * rapor ekranı açılınca o dönem için bir daha gösterilmez.
 */
export function ReportCard({ today }: { today: string }) {
  const t = useTheme();
  const { data } = useFocusData(async () => {
    for (const day of [today, addDays(today, -1)]) {
      const due = reportsDue(day);
      const kinds: ReportKind[] = due.month ? ['month', 'week'] : due.week ? ['week'] : [];
      for (const kind of kinds) {
        const { start, end } = periodBounds(kind, day);
        if (!(await kvGet<boolean>(`report.seen.${kind}.${start}`, false))) return { kind, day, label: periodLabel(kind, start, end) };
      }
    }
    return null;
  }, [today]);
  if (!data) return null;
  const month = data.kind === 'month';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/rapor', params: { kind: data.kind, day: data.day } })}
      accessibilityRole="button"
      accessibilityLabel={`${month ? 'Aylık' : 'Haftalık'} rapor hazır, ${data.label}`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 18,
        backgroundColor: t.hero,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(231,190,85,0.18)', alignItems: 'center', justifyContent: 'center' }}>
        <Txt size={22}>{month ? '🗓️' : '📊'}</Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={12} weight="bold" color={t.goldBright} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>{month ? 'Ay sonu raporu' : 'Haftalık rapor'}</Txt>
        <Txt size={16} weight="black" color={t.heroInk}>{data.label} özetin hazır</Txt>
        <Txt size={13} color={t.heroMuted}>Kılınan günler, kaçan ve dondurulan vakitler</Txt>
      </View>
      <Txt size={22} weight="black" color={t.goldBright}>›</Txt>
    </Pressable>
  );
}
