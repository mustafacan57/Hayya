import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, LinearGradient as SvgLinear, Stop } from 'react-native-svg';
import { useTheme } from '../theme';

/** Tesbihin haki yeşil taneleri: açık parıltı → zeytin → koyu gölge. */
export const KHAKI = { light: '#C9D49A', mid: '#7D8B45', deep: '#4A5524', ink: '#55612B' };

const BEADS = 15;
const CX = 32;
const CY = 25;
const R = 16;

/**
 * Haki yeşil taneli, altın imameli ve püsküllü tesbih. Taneler halka boyunca dizilir; alttaki boşluğa
 * imame oturur. Gölgeli tane gradyanı küçük boyda da hacimli görünür.
 */
export function TesbihMark({ size = 40 }: { size?: number }) {
  const beads = Array.from({ length: BEADS }, (_, i) => {
    const a = ((302 + (i * 296) / (BEADS - 1)) * Math.PI) / 180; // alttaki 64°lik boşluğa imame oturur
    return { x: CX + R * Math.cos(a), y: CY - R * Math.sin(a) };
  });
  const first = beads[0];
  const last = beads[BEADS - 1];
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <RadialGradient id="tane" cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor={KHAKI.light} />
          <Stop offset="0.45" stopColor={KHAKI.mid} />
          <Stop offset="1" stopColor={KHAKI.deep} />
        </RadialGradient>
        <SvgLinear id="altin" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F7E2A0" />
          <Stop offset="0.5" stopColor="#C59B27" />
          <Stop offset="1" stopColor="#8A6514" />
        </SvgLinear>
      </Defs>
      {/* ip */}
      <Circle cx={CX} cy={CY} r={R} stroke="#B88B28" strokeOpacity={0.55} strokeWidth={0.9} fill="none" />
      <Path d={`M${first.x} ${first.y} Q${CX} ${CY + R + 2} ${last.x} ${last.y}`} stroke="#B88B28" strokeOpacity={0.55} strokeWidth={0.9} fill="none" />
      {beads.map((b, i) => (
        <G key={i}>
          <Circle cx={b.x} cy={b.y + 0.7} r={3.7} fill="#000" opacity={0.12} />
          <Circle cx={b.x} cy={b.y} r={3.6} fill="url(#tane)" />
        </G>
      ))}
      {/* durak tanesi + imame */}
      <Circle cx={CX} cy={CY + R + 1.2} r={2.6} fill="url(#altin)" />
      <Path d={`M${CX - 2.4} ${CY + R + 3.6} h4.8 l-0.9 9.2 a1.5 1.5 0 0 1 -3 0 z`} fill="url(#altin)" />
      {/* püskül */}
      <Path
        d={`M${CX} ${CY + R + 13} l-4.2 8.5 M${CX} ${CY + R + 13} l-1.4 9.2 M${CX} ${CY + R + 13} l1.4 9.2 M${CX} ${CY + R + 13} l4.2 8.5`}
        stroke="url(#altin)" strokeWidth={1.3} strokeLinecap="round"
      />
    </Svg>
  );
}

/** Bugün başlığındaki Tesbih düğmesi: altın çerçeveli madalyon, ara ara taneler üzerinden ışık geçer. */
export function TesbihBadge({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const sheen = useSharedValue(0);
  const sway = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    sheen.set(withRepeat(withDelay(3200, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) })), -1, false));
    sway.set(withRepeat(withSequence(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1800, easing: Easing.inOut(Easing.sin) })), -1, true));
  }, [reduce, sheen, sway]);

  const sheenStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -60 + 120 * sheen.value }, { rotate: '20deg' }], opacity: sheen.value > 0 && sheen.value < 1 ? 1 : 0 }));
  const swayStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * 4}deg` }] }));

  const face: [string, string] = t.dark ? ['#1F3B2C', '#10241A'] : ['#FFFBEF', '#F1E5C3'];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Tesbih" hitSlop={6} style={({ pressed }) => [styles.wrap, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <View style={[styles.medal, { borderColor: t.dark ? 'rgba(231,190,85,0.55)' : 'rgba(197,155,39,0.7)' }]}>
        <LinearGradient colors={face} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        <Animated.View style={swayStyle}>
          <TesbihMark size={40} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.sheen, sheenStyle]}>
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
      <Text style={[styles.label, { color: t.dark ? '#E7D6A0' : KHAKI.ink }]}>Tesbih</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', marginTop: -4 },
  medal: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    shadowColor: '#8A6514', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  sheen: { position: 'absolute', top: -10, bottom: -10, width: 18 },
  label: { fontFamily: 'Amiri_700Bold', fontSize: 14, lineHeight: 18, marginTop: 1, letterSpacing: 0.6 },
});
