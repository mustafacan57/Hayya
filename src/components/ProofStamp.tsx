import React from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { hhmm, longDate } from '../domain/time';
import { Txt } from './ui';

/** Seccade çerçeve rehberi: dikey seccade oranında kesikli çerçeve. */
export function RugFrameGuide() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width="62%" height="78%" viewBox="0 0 100 160" preserveAspectRatio="none">
        <Rect x={2} y={2} width={96} height={156} rx={4} fill="none" stroke="#F3D27A" strokeWidth={1.6} strokeDasharray="6 4" />
      </Svg>
      <View style={{ position: 'absolute', bottom: 16, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(11,18,38,0.6)' }}>
        <Txt size={13} weight="bold" color="#F7F1E3">Seccadeyi çerçeveye sığdır, yüz çekme</Txt>
      </View>
    </View>
  );
}

/** Saat ve vakit damgası. Fotoğrafın üstünde her gösterimde görünür. */
export function TimeStamp({ prayerName, at, day }: { prayerName: string; at: number; day: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: 'rgba(11,18,38,0.65)' }}>
      <Txt size={14} weight="black" color="#F3D27A">{prayerName} · {hhmm(at)}</Txt>
      <Txt size={12} color="#F7F1E3">{longDate(day)}</Txt>
    </View>
  );
}
