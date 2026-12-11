import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing, FadeIn, FadeInDown, interpolate, interpolateColor, Keyframe, SharedValue, useAnimatedStyle, useReducedMotion,
  useSharedValue, withSequence, withSpring, withTiming, ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { CupModal, KeepAwake, useZikirStore, vibrate } from '../components/zikirKit';
import { formatCount, TESBIHAT, tesbihatDone, tesbihatReset, tesbihatTap, tesbihatUndo, ZikirState } from '../domain/zikir';
import { DISPLAY, FONT } from '../theme';

// Görsel dil: her zikrin kendi gece rengi var, sayılan taneler altına döner, arkada logodaki 8 köşeli yıldız deseni.
const PALETTES = [
  { top: '#0F5A43', bottom: '#04211A', accent: '#46E0A0', bead: '#2BA877' }, // Sübhanallah: zümrüt
  { top: '#0F4566', bottom: '#041829', accent: '#6CCBFF', bead: '#2F86BF' }, // Elhamdülillah: gece mavisi
  { top: '#3A2A78', bottom: '#100A2B', accent: '#BBA4FF', bead: '#7458D1' }, // Allahu ekber: mor
  { top: '#5A4210', bottom: '#1A1204', accent: '#F3D27A', bead: '#C9A13F' }, // tamamlandı: altın
];
const GOLD = '#E7BE55';
const GOLD_DEEP = '#B88A2A';
const INK = '#F7F1E3';
const SOFT = 'rgba(247,241,227,0.62)';
const GLASS = 'rgba(255,255,255,0.08)';
const GLASS_LINE = 'rgba(255,255,255,0.14)';

const BEAD = 30;
const SPACING = 30;
const SAG = 54;
const STRING_H = 150;

/** Her sayışta zikrin adı süzülerek çıkar ve geri iner. */
const floatWord = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 18 }, { scale: 0.82 }] },
  35: { opacity: 1, transform: [{ translateY: -24 }, { scale: 1.1 }], easing: Easing.out(Easing.cubic) },
  100: { opacity: 0, transform: [{ translateY: 0 }, { scale: 0.92 }], easing: Easing.in(Easing.cubic) },
}).duration(760);

function StarPattern() {
  const star = 'M20 6 L23.5 14 L32 12.5 L28 20 L32 27.5 L23.5 26 L20 34 L16.5 26 L8 27.5 L12 20 L8 12.5 L16.5 14 Z';
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="yildiz" width={40} height={40} patternUnits="userSpaceOnUse">
          <G opacity={0.07}>
            <Path d={star} fill="none" stroke={GOLD} strokeWidth={0.9} />
            <Path d="M0 0 L4 0 L0 4 Z M40 40 L36 40 L40 36 Z" fill={GOLD} />
          </G>
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#yildiz)" />
    </Svg>
  );
}

function Layer({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  const o = useSharedValue(visible ? 1 : 0);
  useEffect(() => {
    o.value = withTiming(visible ? 1 : 0, { duration: 650 });
  }, [visible, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** Zikre göre renk değiştiren arka plan: degradeler üst üste, etkin olan yumuşakça belirir. */
function Backdrop({ phase }: { phase: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {PALETTES.map((p, i) => (
        <Layer key={i} visible={i === phase}>
          <LinearGradient colors={[p.top, p.bottom]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        </Layer>
      ))}
      <StarPattern />
    </View>
  );
}

/**
 * Bir tane. Konumu `pos` (o zikirde kaçıncı tanedeyiz; yaylı animasyonla akar) üzerinden hesaplanır:
 * sayılanlar solda altın, kalanlar sağda zikrin renginde; ortada boşluk; ip parabol bir eğri.
 */
function Bead({ i, pos, width, color, accent }: { i: number; pos: SharedValue<number>; width: number; color: string; accent: string }) {
  const style = useAnimatedStyle(() => {
    const d = i - pos.value + 0.5;
    const gap = 26 * Math.tanh(d * 2.4);
    const cx = width / 2;
    const x = cx + d * SPACING + gap;
    const nx = (x - cx) / cx;
    const y = SAG * (1 - nx * nx);
    return {
      opacity: interpolate(Math.abs(nx), [0.86, 1.04], [1, 0], 'clamp'),
      backgroundColor: interpolateColor(d, [-0.5, 0.5], [GOLD, color]),
      borderColor: interpolateColor(d, [-0.5, 0.5], [GOLD_DEEP, accent]),
      transform: [
        { translateX: x - BEAD / 2 },
        { translateY: y },
        { scale: interpolate(Math.abs(d), [0, 1.2, 7], [1.22, 1.02, 0.84], 'clamp') },
      ],
    };
  }, [width, color, accent]);
  return (
    <Animated.View style={[styles.bead, style]}>
      <View style={styles.beadShine} />
    </Animated.View>
  );
}

function BeadString({ pos, count, width, color, accent }: { pos: SharedValue<number>; count: number; width: number; color: string; accent: string }) {
  return (
    <View style={{ height: STRING_H, width }} pointerEvents="none">
      <Svg width={width} height={STRING_H} style={StyleSheet.absoluteFill}>
        {/* İkinci dereceden Bézier: tanelerin dizildiği parabolün aynısı */}
        <Path d={`M0 ${BEAD / 2} Q ${width / 2} ${BEAD / 2 + 2 * SAG} ${width} ${BEAD / 2}`} stroke="rgba(247,241,227,0.35)" strokeWidth={1.6} fill="none" />
      </Svg>
      {Array.from({ length: count }, (_, i) => (
        <Bead key={i} i={i} pos={pos} width={width} color={color} accent={accent} />
      ))}
      <View style={[styles.marker, { left: width / 2 - 5, top: SAG + BEAD + 12 }]} />
    </View>
  );
}

function StepFill({ fill, color }: { fill: number; color: string }) {
  const w = useSharedValue(fill);
  useEffect(() => {
    w.value = withTiming(fill, { duration: 260, easing: Easing.out(Easing.quad) });
  }, [fill, w]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  return <Animated.View style={[{ height: '100%', borderRadius: 99, backgroundColor: color }, style]} />;
}

type Floating = { id: number; text: string };

/**
 * Tesbihat: 33 Sübhanallah, 33 Elhamdülillah, 33 Allahu ekber art arda.
 * Ekranın ortasına dokunarak ya da taneyi sola kaydırarak sayılır; her sayışta zikrin adı süzülüp geri iner,
 * sayı hep ortada. Kaldığı yerden devam eder; parmak sekmesi ve dikey kaydırma sayılmaz.
 */
export default function Tesbihat() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const { state: s, ref, commit, celebrate, cup, closeCup } = useZikirStore();
  const [floats, setFloats] = useState<Floating[]>([]);
  const [undoReset, setUndoReset] = useState<ZikirState | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const lastTap = useRef(0);
  const floatId = useRef(0);
  const shownPhase = useRef<number | null>(null);
  const pos = useSharedValue(0);
  const bump = useSharedValue(1);
  const ripple = useSharedValue(0);

  const phase = s?.tesbihat.phase ?? 0;
  const count = s?.tesbihat.count ?? 0;
  const loaded = !!s;
  const finished = phase >= TESBIHAT.length;
  const pal = PALETTES[Math.min(phase, PALETTES.length - 1)];
  const z = finished ? null : TESBIHAT[phase];
  const stringW = Math.min(width, 520);

  // Taneler: aynı zikirde yaylı kayma; yeni zikre geçince ipe soldan yeniden dizilir
  useEffect(() => {
    if (!loaded) return;
    const target = finished ? TESBIHAT[2].target : count;
    if (shownPhase.current !== null && shownPhase.current !== phase && !finished) {
      pos.value = -8;
      pos.value = withSpring(target, { damping: 16, stiffness: 120 });
    } else {
      pos.value = withSpring(target, { damping: 14, stiffness: 220, mass: 0.7 });
    }
    shownPhase.current = phase;
  }, [loaded, phase, count, finished, pos]);

  useEffect(() => {
    if (!undoReset) return;
    const id = setTimeout(() => setUndoReset(null), 6000);
    return () => clearTimeout(id);
  }, [undoReset]);

  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(null), 2200);
    return () => clearTimeout(id);
  }, [hint]);

  const countOne = () => {
    const cur = ref.current;
    if (!cur) return;
    const now = Date.now();
    if (now - lastTap.current < cur.settings.minGapMs) return; // parmak sekmesi
    lastTap.current = now;
    const r = tesbihatTap(cur);
    commit(r.state);
    vibrate(cur.settings.haptics, r.milestones.length || r.finished ? 'done' : r.phaseCompleted ? 'step' : 'tap');
    celebrate(r.milestones);
    bump.value = withSequence(withTiming(1.1, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 260 }));
    ripple.value = 0;
    ripple.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) });
    if (!reduceMotion) {
      const id = ++floatId.current;
      setFloats((f) => [...f.slice(-3), { id, text: r.said }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 820);
    }
  };

  // Dokun: say. Sola kaydır: taneyi çek (gerçek tesbih gibi). Dikey kaydırma ve iki parmak sayılmaz.
  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-14, 14],
    failOffsetY: [-22, 22],
    maxPointers: 1,
    onDeactivate: (e) => {
      const tx = (e as unknown as { translationX?: number }).translationX ?? 0;
      if (!e.canceled && tx < -28) countOne();
    },
  });
  const tapG = useTapGesture({ runOnJS: true, maxDuration: 700, maxDeltaX: 14, maxDeltaY: 14, onActivate: () => countOne() });
  const gesture = useExclusiveGestures(pan, tapG);

  const numberStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ripple.value, [0, 1], [0.32, 0]),
    transform: [{ scale: interpolate(ripple.value, [0, 1], [0.7, 1.7]) }],
  }));

  if (!s) return <View style={{ flex: 1, backgroundColor: PALETTES[0].bottom }} />;

  const done = tesbihatDone(s.tesbihat);

  return (
    <View style={{ flex: 1, backgroundColor: PALETTES[0].bottom }}>
      <StatusBar style="light" />
      <KeepAwake />
      <Backdrop phase={phase} />

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Geri" style={styles.glassBtn} hitSlop={8}>
          <Text style={styles.glassIcon}>‹</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Tesbihat</Text>
          <Text style={styles.subtitle}>{done} / 99{s.tesbihat.rounds ? ` · ${formatCount(s.tesbihat.rounds)} kez tamamlandı` : ''}</Text>
        </View>
        <Pressable
          onPress={() => commit({ ...s, settings: { ...s.settings, haptics: !s.settings.haptics } })}
          accessibilityRole="switch"
          accessibilityState={{ checked: s.settings.haptics }}
          accessibilityLabel="Titreşim"
          style={[styles.glassBtn, !s.settings.haptics && { opacity: 0.45 }]}
          hitSlop={8}
        >
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Rect x={8} y={3} width={8} height={18} rx={2} stroke={INK} strokeWidth={1.8} fill="none" />
            {s.settings.haptics ? <Path d="M4 8v8M20 8v8M1.5 10v4M22.5 10v4" stroke={INK} strokeWidth={1.6} strokeLinecap="round" /> : null}
          </Svg>
        </Pressable>
      </View>

      <View style={styles.steps}>
        {TESBIHAT.map((x, i) => {
          const fill = finished || i < phase ? 1 : i === phase ? count / x.target : 0;
          return (
            <View key={x.id} style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.stepLabel, i === phase && { color: INK }]} numberOfLines={1}>{x.name}</Text>
              <View style={styles.track}>
                <StepFill fill={fill} color={i < phase || finished ? GOLD : pal.accent} />
              </View>
            </View>
          );
        })}
      </View>

      <GestureDetector gesture={gesture}>
        <View
          style={{ flex: 1 }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={z ? `${z.name}, ${count} / ${z.target}` : 'Tesbihat tamam, yeniden başlamak için dokun'}
          accessibilityHint="Saymak için dokun ya da taneyi sola kaydır"
          onAccessibilityTap={countOne}
        >
          {finished ? (
            <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.center}>
              <View style={styles.doneRing}>
                <Text style={styles.doneCheck}>✓</Text>
              </View>
              <Text style={styles.doneTitle}>Tesbihat tamam</Text>
              <Text style={styles.meaning}>Allah kabul etsin.</Text>
              <Text style={[styles.meaning, { marginTop: 18 }]}>Yeniden başlamak için dokun</Text>
            </Animated.View>
          ) : (
            <View style={styles.center}>
              <Animated.Text key={`ar-${phase}`} entering={FadeInDown.duration(420)} style={[styles.arabic, { textShadowColor: pal.accent }]}>
                {z!.arabic}
              </Animated.Text>
              <Animated.Text key={`tr-${phase}`} entering={FadeIn.delay(120).duration(400)} style={styles.name}>{z!.name}</Animated.Text>
              <Text style={styles.meaning}>{z!.meaning}</Text>

              <View style={styles.countWrap}>
                <Animated.View style={[styles.ripple, { borderColor: pal.accent }, rippleStyle]} pointerEvents="none" />
                {floats.map((f) => (
                  <Animated.Text key={f.id} entering={floatWord} style={[styles.float, { color: pal.accent }]} pointerEvents="none">
                    {f.text}
                  </Animated.Text>
                ))}
                <Animated.Text style={[styles.count, numberStyle]} accessibilityLiveRegion="polite">{count}</Animated.Text>
                <Text style={styles.of}>/ {z!.target}</Text>
              </View>
            </View>
          )}

          <View style={{ alignItems: 'center' }}>
            <BeadString pos={pos} count={z?.target ?? 33} width={stringW} color={pal.bead} accent={pal.accent} />
            <Text style={styles.hint}>{hint ?? 'Dokun ya da taneyi sola kaydır'}</Text>
          </View>
        </View>
      </GestureDetector>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        {undoReset ? (
          <Animated.View entering={FadeInDown} style={styles.toast}>
            <Text style={styles.toastText}>Baştan başladı</Text>
            <Pressable onPress={() => { commit(undoReset); setUndoReset(null); }} accessibilityRole="button" style={styles.toastBtn}>
              <Text style={styles.toastBtnText}>Geri al</Text>
            </Pressable>
          </Animated.View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            onPress={() => commit(tesbihatUndo(s))}
            disabled={done === 0 && !finished}
            accessibilityRole="button"
            accessibilityLabel="Bir geri al"
            style={({ pressed }) => [styles.pill, { opacity: done === 0 && !finished ? 0.4 : pressed ? 0.7 : 1 }]}
          >
            <Text style={styles.pillText}>−1</Text>
          </Pressable>
          <Pressable
            onPress={() => setHint('Baştan başlamak için basılı tut')}
            onLongPress={() => { setUndoReset(s); commit(tesbihatReset(s)); vibrate(s.settings.haptics, 'step'); }}
            delayLongPress={900}
            disabled={done === 0 || finished}
            accessibilityRole="button"
            accessibilityLabel="Baştan başla"
            accessibilityHint="Basılı tut"
            style={({ pressed }) => [styles.pill, { flex: 1, opacity: done === 0 || finished ? 0.4 : pressed ? 0.7 : 1 }]}
          >
            <Text style={styles.pillText}>Baştan başla · basılı tut</Text>
          </Pressable>
        </View>
      </View>

      <CupModal cup={cup} onClose={closeCup} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12 },
  glassBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: GLASS, borderWidth: 1, borderColor: GLASS_LINE, alignItems: 'center', justifyContent: 'center' },
  glassIcon: { color: INK, fontSize: 30, lineHeight: 32, fontFamily: FONT.bold, marginTop: -3 },
  title: { color: INK, fontFamily: FONT.black, fontSize: 18, letterSpacing: 0.3 },
  subtitle: { color: SOFT, fontFamily: FONT.bold, fontSize: 12, marginTop: 2 },
  steps: { flexDirection: 'row', gap: 10, paddingHorizontal: 22, marginTop: 18 },
  stepLabel: { color: SOFT, fontFamily: FONT.extrabold, fontSize: 12, textAlign: 'center' },
  track: { height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  arabic: { color: GOLD, fontFamily: 'Amiri_700Bold', fontSize: 46, lineHeight: 84, textAlign: 'center', textShadowRadius: 24, textShadowOffset: { width: 0, height: 0 } },
  name: { color: INK, fontFamily: FONT.black, fontSize: 20, marginTop: -6 },
  meaning: { color: SOFT, fontFamily: FONT.regular, fontSize: 14, marginTop: 4, textAlign: 'center' },
  countWrap: { marginTop: 46, alignItems: 'center', justifyContent: 'center', minWidth: 180, minHeight: 150 },
  ripple: { position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 2 },
  float: { position: 'absolute', top: -14, fontFamily: FONT.black, fontSize: 22, letterSpacing: 0.4 },
  count: { color: INK, fontFamily: FONT.black, fontSize: 96, lineHeight: 104, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  of: { color: SOFT, fontFamily: FONT.extrabold, fontSize: 16, marginTop: -4 },
  bead: {
    position: 'absolute', top: 0, left: 0, width: BEAD, height: BEAD, borderRadius: BEAD / 2, borderWidth: 1.5,
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  beadShine: { position: 'absolute', top: 5, left: 7, width: 9, height: 6, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.55)', transform: [{ rotate: '-25deg' }] },
  marker: { position: 'absolute', width: 10, height: 10, backgroundColor: GOLD, transform: [{ rotate: '45deg' }], borderRadius: 2 },
  hint: { color: SOFT, fontFamily: FONT.bold, fontSize: 12, marginTop: 2, marginBottom: 6 },
  bottom: { paddingHorizontal: 20, gap: 10 },
  pill: { minHeight: 50, minWidth: 64, borderRadius: 25, paddingHorizontal: 18, backgroundColor: GLASS, borderWidth: 1, borderColor: GLASS_LINE, alignItems: 'center', justifyContent: 'center' },
  pillText: { color: INK, fontFamily: FONT.extrabold, fontSize: 15 },
  toast: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 16, paddingVertical: 8, paddingLeft: 16, paddingRight: 8, gap: 10 },
  toastText: { color: INK, fontFamily: FONT.bold, flex: 1 },
  toastBtn: { backgroundColor: GOLD, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  toastBtnText: { color: '#1A1204', fontFamily: FONT.black },
  doneRing: { width: 132, height: 132, borderRadius: 66, borderWidth: 3, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(231,190,85,0.12)', shadowColor: GOLD, shadowOpacity: 0.6, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } },
  doneCheck: { color: GOLD, fontSize: 64, lineHeight: 72, fontFamily: FONT.black },
  doneTitle: { color: INK, fontFamily: DISPLAY, fontSize: 34, lineHeight: 44, marginTop: 18 },
});
