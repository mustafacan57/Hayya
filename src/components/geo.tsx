import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

/**
 * İnce İslami geometri: sekiz köşeli yıldız (Rub el-Hizb'den türeyen iki iç içe kare) ve kemer motifleri.
 * Hepsi tek renkli, düşük opaklıkta ve vektörel; her ekran yoğunluğunda keskin, temaya göre renk alır.
 */

/** Merkezi (c,c) ve dış yarıçapı r olan sekiz köşeli yıldızın yolu. */
export function starPath(c: number, r: number, inner = 0.72, cy = c): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${(c + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/** Kartların arkasında çok hafif tekrarlayan yıldız-kafes deseni. */
export function GeoPattern({ color = '#E0B64A', opacity = 0.09, cell = 44, id = 'geo' }: { color?: string; opacity?: number; cell?: number; id?: string }) {
  const h = cell / 2;
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id={id} width={cell} height={cell} patternUnits="userSpaceOnUse">
          <G opacity={opacity} stroke={color} strokeWidth={0.9} fill="none">
            <Path d={starPath(h, h * 0.62)} />
            <Path d={`M0 0 L${cell} ${cell} M${cell} 0 L0 ${cell}`} strokeOpacity={0.5} />
            <Circle cx={h} cy={h} r={h * 0.2} />
          </G>
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Başlık altı ayırıcı: iki ince çizgi arasında küçük yıldız. */
export function Ornament({ color = '#C59B27', width = 120 }: { color?: string; width?: number }) {
  const c = width / 2;
  return (
    <View accessible={false} style={{ alignItems: 'center' }}>
      <Svg width={width} height={14} viewBox={`0 0 ${width} 14`}>
        <Path d={`M0 7 H${c - 14} M${c + 14} 7 H${width}`} stroke={color} strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" />
        <Path d={starPath(c, 6.5, 0.6, 7)} fill={color} />
        <Circle cx={c - 20} cy={7} r={1.3} fill={color} opacity={0.7} />
        <Circle cx={c + 20} cy={7} r={1.3} fill={color} opacity={0.7} />
      </Svg>
    </View>
  );
}

export type EmptyKind = 'star' | 'arch' | 'crescent';

/** Boş/hata durumları için sakin bir illüstrasyon: kemer içinde yıldız, hilal ya da kandil ışığı. */
export function EmptyArt({ kind = 'arch', size = 120, green = '#1E7A55', gold = '#C59B27', soft = '#E3EFE6' }: { kind?: EmptyKind; size?: number; green?: string; gold?: string; soft?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessible={false}>
      <Circle cx={60} cy={62} r={52} fill={soft} />
      <Path d={starPath(60, 50, 0.76, 62)} fill="none" stroke={gold} strokeOpacity={0.35} strokeWidth={1} />
      {/* kemer */}
      <Path d="M32 104 V58 C32 38 46 24 60 18 C74 24 88 38 88 58 V104" fill="none" stroke={green} strokeWidth={3.2} strokeLinejoin="round" />
      <Path d="M40 104 V60 C40 45 50 34 60 29 C70 34 80 45 80 60 V104" fill="none" stroke={green} strokeOpacity={0.35} strokeWidth={1.4} />
      <Path d="M24 104 H96" stroke={green} strokeWidth={3.2} strokeLinecap="round" />
      {kind === 'star' ? <Path d={starPath(60, 15, 0.62, 64)} fill={gold} /> : null}
      {kind === 'crescent' ? (
        <G>
          <Path d="M68 46 A16 16 0 1 1 58 74 A12.5 12.5 0 1 0 68 46 Z" fill={gold} />
          <Path d={starPath(76, 5, 0.5, 40)} fill={gold} />
        </G>
      ) : null}
      {kind === 'arch' ? (
        <G>
          <Path d="M60 44 C66 52 68 58 68 63 A8 8 0 0 1 52 63 C52 58 54 52 60 44 Z" fill={gold} />
          <Path d="M60 55 C62.5 58.5 63.3 61 63.3 63 A3.3 3.3 0 0 1 56.7 63 C56.7 61 57.5 58.5 60 55 Z" fill="#FFF3CF" />
          <Path d="M54 74 H66 L64 80 H56 Z" fill={green} />
        </G>
      ) : null}
    </Svg>
  );
}

/**
 * Rozet madalyonu: sekiz köşeli yıldız çerçeve. Kazanılınca altın yıldız ve zümrüt göbek,
 * kilitliyken çizgi yıldız ve küçük kilit. Emoji yerine vektör: her platformda aynı görünür.
 */
export function Medallion({ size = 48, earned, tint = '#C59B27', line = '#D9D0BC', center = '#0F4C3A', glyph }: { size?: number; earned: boolean; tint?: string; line?: string; center?: string; glyph?: 'cup' | 'star' }) {
  const c = 24;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}>
      {earned ? (
        <G>
          <Path d={starPath(c, 23, 0.78)} fill={tint} />
          <Path d={starPath(c, 19, 0.78)} fill="none" stroke="#FFF3CF" strokeOpacity={0.6} strokeWidth={0.8} />
          <Circle cx={c} cy={c} r={11.5} fill={center} />
          {glyph === 'cup' ? (
            <G>
              <Path d="M18.5 17 H29.5 V20 C29.5 24.4 27 26.8 24 26.8 C21 26.8 18.5 24.4 18.5 20 Z" fill={tint} />
              <Path d="M22.6 26.6 H25.4 V29.4 H27.6 V31.2 H20.4 V29.4 H22.6 Z" fill={tint} />
            </G>
          ) : (
            <Path d={starPath(c, 6.6, 0.55)} fill={tint} />
          )}
        </G>
      ) : (
        <G>
          <Path d={starPath(c, 22, 0.78)} fill="none" stroke={line} strokeWidth={1.6} strokeLinejoin="round" />
          <Circle cx={c} cy={c} r={10.5} fill={line} opacity={0.45} />
          <Rect x={19.5} y={23} width={9} height={7.5} rx={1.6} fill={line} />
          <Path d="M21.3 23 V20.8 A2.7 2.7 0 0 1 26.7 20.8 V23" stroke={line} strokeWidth={1.6} fill="none" />
        </G>
      )}
    </Svg>
  );
}
