import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color?: string };

export const FlameIcon = ({ size = 18, inner = true }: P & { inner?: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2c3 4 6 7 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z" fill="#F08C1A" />
    {inner ? <Path d="M12 11c1.5 2 3 3.5 3 6a3 3 0 0 1-6 0c0-1.5 1-2.5 1.5-3.5.5 1 1 1.5 1.5 1.5 0-1.5-.5-2.5 0-4z" fill="#FDE68A" /> : null}
  </Svg>
);

export const StarIcon = ({ size = 16, color = '#E9B949' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z" fill={color} />
  </Svg>
);

export const CheckIcon = ({ size = 22, color = '#FFFFFF' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const SnowIcon = ({ size = 26, color = '#2C6FA8' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2v20M4 6.5l16 11M20 6.5l-16 11" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const LockIcon = ({ size = 18, color = '#9AA3AF' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x={5} y={11} width={14} height={10} rx={2} fill={color} />
    <Path d="M8 11V8a4 4 0 0 1 8 0v3" stroke={color} strokeWidth={2} fill="none" />
  </Svg>
);

export const TabIcon = ({ name, color, size = 24 }: { name: 'today' | 'calendar' | 'quiz' | 'friends' | 'profile'; color: string; size?: number }) => {
  const s = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'today' ? (
        <>
          <Circle cx={12} cy={12} r={4} {...s} />
          <Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...s} />
        </>
      ) : name === 'calendar' ? (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={3} {...s} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...s} />
        </>
      ) : name === 'quiz' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...s} />
          <Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.7M12 17h.01" {...s} />
        </>
      ) : name === 'friends' ? (
        <>
          <Circle cx={9} cy={8} r={3.5} {...s} />
          <Path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.9.8 3.1 2.6 3.5 5.2" {...s} />
        </>
      ) : (
        <>
          <Circle cx={12} cy={8} r={4} {...s} />
          <Path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" {...s} />
        </>
      )}
    </Svg>
  );
};

/** Tesbih: halka şeklinde dizili taneler, altta altın imame ve püskül. */
export const TesbihIcon = ({ size = 34, color = '#2E9E62', accent = '#E7BE55' }: P & { accent?: string }) => {
  const cx = 24;
  const cy = 19;
  const R = 13;
  // Alt ortada imameye yer kalsın diye 90°'lik boşluk
  const beads = Array.from({ length: 13 }, (_, i) => {
    const a = ((135 + (i * 270) / 12) * Math.PI) / 180;
    return { x: cx + R * Math.cos(a), y: cy - R * Math.sin(a) };
  });
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={cx} cy={cy} r={R} stroke={color} strokeWidth={1.2} strokeOpacity={0.45} fill="none" />
      {beads.map((b, i) => (
        <Circle key={i} cx={b.x} cy={b.y} r={3.1} fill={color} />
      ))}
      <Rect x={21.6} y={30} width={4.8} height={8} rx={2.4} fill={accent} />
      <Path d="M24 38 L20.5 46 M24 38 L24 46.5 M24 38 L27.5 46" stroke={accent} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
};

/** Kubbe + minare silüeti, harita iğnesi içinde: "en yakın cami" düğmesi için. */
export const MosquePinIcon = ({ size = 20, color = '#1F7A4D' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 1.5c-4.4 0-8 3.4-8 7.8 0 5.6 6.6 12 7.3 12.7a1 1 0 0 0 1.4 0c.7-.7 7.3-7.1 7.3-12.7 0-4.4-3.6-7.8-8-7.8z" fill={color} />
    <Path d="M12 4.6c.3.8 1 1.3 1.6 1.6 1.4.6 2.4 1.9 2.4 3.5V13H8V9.7c0-1.6 1-2.9 2.4-3.5.6-.3 1.3-.8 1.6-1.6z" fill="#FFFFFF" />
    <Rect x={10.9} y={10.2} width={2.2} height={2.8} rx={1.1} fill={color} />
  </Svg>
);
