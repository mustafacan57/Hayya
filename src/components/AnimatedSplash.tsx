import * as SplashScreen from 'expo-splash-screen';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, useColorScheme, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Hayya açılış sekansı. Koreografi (ms, açılıştan itibaren):
 *
 *   0    amblem   opacity 0→1 (640, EASE_OUT_EXPO), scale 0.92→1 (760, EASE_OUT_EXPO)
 *   0    hale     opacity 0→0.55 (900, EASE_OUT_EXPO)
 *   160  yazı     opacity 0→1 + translateY 10→0 (620, EASE_OUT_EXPO)   ← kademeli giriş
 *   320  slogan   opacity 0→0.85 (520, EASE_OUT_EXPO)
 *   760→ nefes    amblem scale 1↔1.022 ve hale 0.55↔0.3 (1600'lük yarım döngü, EASE_BREATH, sonsuz)
 *   900→ ışıltı   amblemin köşesindeki yıldız 2400'de bir parlar (0→1→0)
 *   2600 bekleme  veri hâlâ gelmediyse ince bir yükleme çizgisi sakin bir şekilde belirir
 *
 *   çıkış (en erken MIN_MS'de ve uygulama hazırsa):
 *     splash   opacity 1→0 (560, EASE_IN_OUT), logo grubu scale 1→1.06 + translateY 0→-18 (560, EASE_IN_OUT)  ← içe/yukarı süzülme
 *     uygulama opacity 0→1 + scale 0.985→1 + translateY 12→0 (620, 80 ms gecikmeyle, EASE_OUT_EXPO)  ← paralaks yerleşme
 *
 * Erişilebilirlik: "Hareketi azalt" açıksa ölçek/paralaks yok, yalnızca 280 ms çapraz geçiş.
 * Yerel splash ekranı aynı arka plan renginde ve boştur; bu bileşen ilk karesini çizince gizlenir (atlama olmaz).
 */
const EASE_OUT_EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN_OUT = Easing.bezier(0.4, 0, 0.2, 1);
const EASE_BREATH = Easing.inOut(Easing.sin);
const MIN_MS = 1700;

const PALETTE = {
  light: { bg: '#F7F4EC', glow: '#C59B27', tagline: '#B88B28', word: require('../../assets/splash-yazi.png') },
  dark: { bg: '#072A1F', glow: '#C59B27', tagline: '#D9B65A', word: require('../../assets/splash-yazi-altin.png') },
};

const ReadyContext = createContext<(ready: boolean) => void>(() => {});

/** Uygulama içinden "hazırım" demek için: veri ve oturum yüklenince true verin. */
export function useSplashReady(ready: boolean) {
  const set = useContext(ReadyContext);
  useEffect(() => {
    set(ready);
  }, [ready, set]);
}

export function AnimatedSplash({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const pal = scheme === 'dark' ? PALETTE.dark : PALETTE.light;
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [minDone, setMinDone] = useState(false);
  const [gone, setGone] = useState(false);
  const [slow, setSlow] = useState(false);
  const hidNative = useRef(false);

  // Paylaşılan değerler: hepsi UI iş parçacığında akar, JS meşgulken de takılmaz
  const mark = useSharedValue(0);
  const markScale = useSharedValue(0.92);
  const word = useSharedValue(0);
  const tagline = useSharedValue(0);
  const glow = useSharedValue(0);
  const breath = useSharedValue(0);
  const twinkle = useSharedValue(0);
  const exit = useSharedValue(0);
  const reveal = useSharedValue(0);
  const loader = useSharedValue(0);

  useEffect(() => {
    if (reduce) {
      mark.value = withTiming(1, { duration: 280 });
      markScale.value = 1;
      word.value = withTiming(1, { duration: 280 });
      tagline.value = withTiming(0.85, { duration: 280 });
      glow.value = withTiming(0.4, { duration: 280 });
    } else {
      mark.value = withTiming(1, { duration: 640, easing: EASE_OUT_EXPO });
      markScale.value = withTiming(1, { duration: 760, easing: EASE_OUT_EXPO });
      glow.value = withTiming(0.55, { duration: 900, easing: EASE_OUT_EXPO });
      word.value = withDelay(160, withTiming(1, { duration: 620, easing: EASE_OUT_EXPO }));
      tagline.value = withDelay(320, withTiming(0.85, { duration: 520, easing: EASE_OUT_EXPO }));
      breath.value = withDelay(760, withRepeat(withTiming(1, { duration: 1600, easing: EASE_BREATH }), -1, true));
      twinkle.value = withDelay(900, withRepeat(withSequence(
        withTiming(1, { duration: 520, easing: EASE_OUT_EXPO }),
        withTiming(0, { duration: 900, easing: EASE_IN_OUT }),
        withTiming(0, { duration: 980 }),
      ), -1));
    }
    const t1 = setTimeout(() => setMinDone(true), reduce ? 600 : MIN_MS);
    const t2 = setTimeout(() => setSlow(true), 2600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [reduce, mark, markScale, word, tagline, glow, breath, twinkle]);

  // Veri uzun sürerse: ince yükleme çizgisi yavaşça belirir ve soldan sağa akar
  useEffect(() => {
    if (!slow || ready) return;
    loader.value = withRepeat(withTiming(1, { duration: 1400, easing: EASE_IN_OUT }), -1, false);
  }, [slow, ready, loader]);

  const finish = useCallback(() => {
    cancelAnimation(breath);
    cancelAnimation(twinkle);
    cancelAnimation(loader);
    setGone(true);
  }, [breath, twinkle, loader]);

  // Çıkış: hem en kısa süre dolmuş hem uygulama hazır olmalı
  useEffect(() => {
    if (!ready || !minDone || gone) return;
    const d = reduce ? 280 : 560;
    reveal.value = withDelay(reduce ? 0 : 80, withTiming(1, { duration: reduce ? 280 : 620, easing: EASE_OUT_EXPO }));
    exit.value = withTiming(1, { duration: d, easing: EASE_IN_OUT }, (fin) => {
      if (fin) runOnJS(finish)();
    });
  }, [ready, minDone, gone, reduce, exit, reveal, finish]);

  const onFirstFrame = () => {
    if (hidNative.current) return;
    hidNative.current = true;
    SplashScreen.hideAsync().catch(() => {});
  };

  const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const groupStyle = useAnimatedStyle(() => (reduce ? {} : {
    transform: [{ translateY: -18 * exit.value }, { scale: 1 + 0.06 * exit.value }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: mark.value,
    transform: [{ scale: markScale.value * (1 + 0.022 * breath.value) }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * (1 - 0.45 * breath.value),
    transform: [{ scale: 0.9 + 0.12 * breath.value }],
  }));
  const twinkleStyle = useAnimatedStyle(() => ({
    opacity: twinkle.value,
    transform: [{ scale: 0.5 + 0.7 * twinkle.value }, { rotate: `${18 * twinkle.value}deg` }],
  }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: word.value, transform: [{ translateY: 10 * (1 - word.value) }] }));
  const taglineStyle = useAnimatedStyle(() => ({ opacity: tagline.value }));
  const loaderStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -60 + 180 * loader.value }], opacity: slow ? 0.7 : 0 }));
  const appStyle = useAnimatedStyle(() => (gone ? {} : {
    opacity: reveal.value,
    transform: reduce ? [] : [{ translateY: 12 * (1 - reveal.value) }, { scale: 0.985 + 0.015 * reveal.value }],
  }));

  const ctx = useMemo(() => (r: boolean) => setReady(r), []);

  return (
    <ReadyContext.Provider value={ctx}>
      <Animated.View style={[{ flex: 1 }, appStyle]}>{children}</Animated.View>
      {gone ? null : (
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: pal.bg, alignItems: 'center', justifyContent: 'center' }, overlayStyle]}
          onLayout={onFirstFrame}
          pointerEvents={ready && minDone ? 'none' : 'auto'}
          accessible
          accessibilityLabel="Hayya açılıyor"
        >
          <Animated.View style={[{ alignItems: 'center' }, groupStyle]}>
            <View style={styles.markBox}>
              <Animated.View style={[styles.glow, glowStyle]} pointerEvents="none">
                <Svg width={300} height={300}>
                  <Defs>
                    <RadialGradient id="hale" cx="50%" cy="50%" r="50%">
                      <Stop offset="0" stopColor={pal.glow} stopOpacity={0.55} />
                      <Stop offset="0.55" stopColor={pal.glow} stopOpacity={0.14} />
                      <Stop offset="1" stopColor={pal.glow} stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  <Rect width={300} height={300} fill="url(#hale)" />
                </Svg>
              </Animated.View>
              <Animated.View style={markStyle}>
                <Image source={require('../../assets/splash-amblem.png')} style={{ width: 168, height: 168 }} />
                <Animated.View style={[styles.twinkle, twinkleStyle]} pointerEvents="none">
                  <Svg width={26} height={26} viewBox="-12 -12 24 24">
                    <Path d="M0,-10 C1,-2 2,-1 10,0 C2,1 1,2 0,10 C-1,2 -2,1 -10,0 C-2,-1 -1,-2 0,-10Z" fill="#F6DC8A" />
                  </Svg>
                </Animated.View>
              </Animated.View>
            </View>
            <Animated.View style={wordStyle}>
              <Image source={pal.word} style={{ width: 184, height: 62, marginTop: 6 }} resizeMode="contain" accessibilityLabel="Hayya" />
            </Animated.View>
            <Animated.Text style={[styles.tagline, { color: pal.tagline }, taglineStyle]}>HAYDİ NAMAZA</Animated.Text>
            <View style={styles.loaderTrack}>
              <Animated.View style={[styles.loaderBar, { backgroundColor: pal.glow }, loaderStyle]} />
            </View>
          </Animated.View>
        </Animated.View>
      )}
    </ReadyContext.Provider>
  );
}

const styles = StyleSheet.create({
  markBox: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 300, height: 300 },
  twinkle: { position: 'absolute', top: 12, left: 133 },
  tagline: { marginTop: 10, fontSize: 11, letterSpacing: 4.2, fontWeight: '700' },
  loaderTrack: { marginTop: 22, width: 60, height: 2, borderRadius: 1, overflow: 'hidden' },
  loaderBar: { width: 60, height: 2, borderRadius: 1 },
});
