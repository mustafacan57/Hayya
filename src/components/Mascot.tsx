import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/**
 * Miraç: yeşil, altın kenarlı, takkeli seccade maskot (2. aşama prototipindeki SVG'den taşındı).
 * Kural: mizahın hedefi asla seccadenin kendisi olmaz; ters çevirme, yere atma gibi hareketler yok.
 */
export type MascotMood = 'happy' | 'sad' | 'excited';

const AG = Animated.createAnimatedComponent(G);

function useLoop(duration: number, run = true) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!run) return;
    v.setValue(0);
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: false }));
    a.start();
    return () => a.stop();
  }, [v, duration, run]);
  return v;
}

export function Mascot({ mood = 'happy', size = 120, onPress, label }: { mood?: MascotMood; size?: number; onPress?: () => void; label?: string }) {
  const sad = mood === 'sad';
  const excited = mood === 'excited';
  const happy = !sad && !excited;

  const bobDur = excited ? 900 : sad ? 3400 : 2400;
  const bob = useLoop(bobDur);
  const blink = useLoop(4500, !excited);
  const wave = useLoop(excited ? 700 : 2600, !sad);
  const sway = useLoop(2400);
  const needle = useLoop(3200);
  const tear = useLoop(2200, sad);
  const sparkle = useLoop(1300, excited);
  const beads = useLoop(1600, !sad);

  const bobAmp = excited ? -9 : sad ? 1.5 : -3;
  const translateY = bob.interpolate({ inputRange: [0, 0.33, 0.66, 1], outputRange: [0, bobAmp * (size / 260), 0, 0] });

  const eyeScale = blink.interpolate({ inputRange: [0, 0.93, 0.965, 1], outputRange: [1, 1, 0.08, 1] });
  const waveRot = excited
    ? wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-14, 16, -14] })
    : wave.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -16, 0, -16, 0, 0] });
  const tasselRot = sway.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 4, 0, -4, 0] });
  const tasselX = sway.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 1.2, 0, -1.2, 0] });
  const needleRot = needle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [-25, 20, -10, 8, -25] });
  const tearY = tear.interpolate({ inputRange: [0, 0.8, 1], outputRange: [-3, 6, 6] });
  const tearOp = tear.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 0] });
  const spark1 = sparkle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.2, 1, 0.2] });
  const spark2 = sparkle.interpolate({ inputRange: [0, 0.35, 0.85, 1], outputRange: [1, 0.2, 1, 0.6] });
  const beadRot = beads.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-6, 8, -6] });

  const leftArm = excited ? 'M60 120q-14-4-24-22' : sad ? 'M60 124q-10 12-12 30' : 'M60 122q-14 2-24 10';
  const compass = excited ? { x: 32, y: 84, r: -12 } : sad ? { x: 46, y: 166, r: 0 } : { x: 30, y: 128, r: 0 };
  const irisY = sad ? 121 : 119;
  const ariaLabel = label ?? 'Miraç, seccade maskot, ' + (sad ? 'üzgün' : excited ? 'heyecanlı' : 'mutlu');

  const body = useMemo(
    () => (
      <>
        {/* bacaklar ve terlikler */}
        <Rect x={92} y={198} width={8} height={34} rx={4} fill="#F1C6A2" />
        <Rect x={120} y={198} width={8} height={34} rx={4} fill="#F1C6A2" />
        <Path d="M80 236c0-6 7-9 15-9s14 3 14 8c0 3-3 4-6 4H84c-3 0-4-1-4-3z" fill="#C9955A" />
        <Path d="M111 236c0-5 6-8 14-8s15 3 15 9c0 2-1 3-4 3h-19c-3 0-6-1-6-4z" fill="#C9955A" />
        <Path d="M86 233c4-3 12-3 17 0M117 233c5-3 13-3 17 0" stroke="#A8743C" strokeWidth={2} fill="none" strokeLinecap="round" />
        {/* gövde: seccade */}
        <Rect x={58} y={46} width={104} height={156} rx={6} fill="url(#sc-edge)" />
        <Rect x={63} y={51} width={94} height={146} rx={3} fill="#F3E3BE" />
        <Rect x={68} y={56} width={84} height={136} fill="none" stroke="#D9624A" strokeWidth={4} strokeDasharray="0 12" strokeLinecap="round" />
        <Rect x={68} y={56} width={84} height={136} fill="none" stroke="#2F9C85" strokeWidth={3.4} strokeDasharray="0 12" strokeDashoffset={6} strokeLinecap="round" />
        <Rect x={74} y={62} width={72} height={124} rx={2} fill="url(#sc-panel)" stroke="#D4A53C" strokeWidth={1.6} />
        <Path d="M82 180V102c0-12 8-18 16-21 7-3 12-8 12-15 0 7 5 12 12 15 8 3 16 9 16 21v78z" fill="#5CC2A3" opacity={0.5} stroke="#E2B751" strokeWidth={1.3} />
        <Path d="M86 176c6-6 10-6 14 0M120 176c4-6 8-6 14 0" stroke="#E2B751" strokeWidth={1.2} fill="none" opacity={0.8} />
        <Ellipse cx={88} cy={84} rx={7} ry={3} fill="#FFFFFF" opacity={0.18} transform="rotate(-30 88 84)" />
        {/* kıvrık sağ üst köşe */}
        <Path d="M140 46c10-8 26-8 30 4 3 9-3 16-10 16v-6c3 0 5-3 4-7-2-6-12-6-20-1z" fill="#2B8670" />
        <Path d="M146 46c8-4 17-3 20 3" stroke="#F3E3BE" strokeWidth={2} fill="none" strokeLinecap="round" />
      </>
    ),
    [],
  );

  const svg = (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY }] }}>
      <Svg width="100%" height="100%" viewBox="0 0 220 260">
        <Defs>
          <LinearGradient id="sc-panel" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4DB596" />
            <Stop offset="1" stopColor="#2A8A70" />
          </LinearGradient>
          <LinearGradient id="sc-edge" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1F6E5C" />
            <Stop offset="0.5" stopColor="#2B8670" />
            <Stop offset="1" stopColor="#1F6E5C" />
          </LinearGradient>
          <LinearGradient id="sc-gold" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F3D27A" />
            <Stop offset="1" stopColor="#C08A22" />
          </LinearGradient>
        </Defs>

        <Ellipse cx={110} cy={244} rx={excited ? 40 : 46} ry={6} fill="#0B1226" opacity={0.16} />

        <G rotation={sad ? -3 : 0} originX={110} originY={200}>
          {/* sol kol ve kıble pusulası */}
          <Path d={leftArm} stroke="#F1C6A2" strokeWidth={7} fill="none" strokeLinecap="round" />
          <G x={compass.x} y={compass.y} rotation={compass.r}>
            <Circle cx={0} cy={-22} r={4.5} fill="none" stroke="url(#sc-gold)" strokeWidth={2.4} />
            <Circle cx={0} cy={0} r={18} fill="url(#sc-gold)" />
            <Circle cx={0} cy={0} r={14} fill="#FFF8E6" stroke="#B8831E" strokeWidth={1} />
            <Path d="M0-12v3M0 9v3M-12 0h3M9 0h3" stroke="#B8831E" strokeWidth={1.2} />
            <AG rotation={needleRot as unknown as number} originX={0} originY={0}>
              <Path d="M0-11l2.2 11H-2.2z" fill="#C0392B" />
              <Path d="M0 11l2.2-11H-2.2z" fill="#9AA3AF" />
            </AG>
            {/* Kâbe */}
            <Rect x={-4.5} y={-4.5} width={9} height={9} fill="#1D1D1F" />
            <Rect x={-4.5} y={-2.6} width={9} height={1.6} fill="#D4A53C" />
            <Circle cx={0} cy={0} r={1.2} fill="#B8831E" />
            <Path d="M-8 20c0-5 3.6-8 8-8s8 3 8 8c0 4.6-3.6 7.4-8 7.4s-8-2.8-8-7.4z" fill="#FFFFFF" stroke="#D9D9DE" strokeWidth={1} />
          </G>

          {body}

          {/* köşe püskülleri */}
          <AG rotation={tasselRot as unknown as number} originX={165} originY={66}>
            <Path d="M158 66v5M164 66v5M170 64v5" stroke="#C08A22" strokeWidth={1.4} />
            <Ellipse cx={158} cy={75} rx={2.4} ry={4.2} fill="url(#sc-gold)" />
            <Ellipse cx={164} cy={75} rx={2.4} ry={4.2} fill="url(#sc-gold)" />
            <Ellipse cx={170} cy={73} rx={2.4} ry={4.2} fill="url(#sc-gold)" />
          </AG>

          {/* alt püsküller */}
          <AG x={tasselX as unknown as number}>
            <Path d="M64 202v6M75 202v6M86 202v6M97 202v6M108 202v6M119 202v6M130 202v6M141 202v6M152 202v6" stroke="#C08A22" strokeWidth={1.4} />
            {[64, 75, 86, 97, 108, 119, 130, 141, 152].map((cx) => (
              <Ellipse key={cx} cx={cx} cy={212} rx={2.6} ry={4.6} fill="url(#sc-gold)" />
            ))}
          </AG>

          {/* takke */}
          <G rotation={sad ? -6 : excited ? 4 : 0} originX={110} originY={50}>
            <Path d="M84 50c0-15 12-24 26-24s26 9 26 24z" fill="#FBFAF4" stroke="#D8D3C2" strokeWidth={1.2} />
            <Rect x={83} y={46} width={54} height={7} rx={3.5} fill="#F1EEE2" stroke="#D8D3C2" strokeWidth={1} />
            <Path d="M91 42c12-6 26-6 38 0M95 35c10-5 20-5 30 0" stroke="#CFC8B2" strokeWidth={1.2} strokeDasharray="2 3" fill="none" />
          </G>

          {/* yüz */}
          <Ellipse cx={92} cy={134} rx={6.5} ry={3.6} fill="#F08A7A" opacity={0.5} />
          <Ellipse cx={128} cy={134} rx={6.5} ry={3.6} fill="#F08A7A" opacity={0.5} />

          {!excited ? (
            <AG scaleY={eyeScale as unknown as number} originX={110} originY={118}>
              <Ellipse cx={98} cy={118} rx={8.5} ry={10} fill="#FFFFFF" stroke="#1F4A40" strokeWidth={1.2} />
              <Ellipse cx={122} cy={118} rx={8.5} ry={10} fill="#FFFFFF" stroke="#1F4A40" strokeWidth={1.2} />
              <Circle cx={99} cy={irisY} r={5.8} fill="#1F6B62" />
              <Circle cx={121} cy={irisY} r={5.8} fill="#1F6B62" />
              <Circle cx={99} cy={irisY} r={3.2} fill="#0F2E2A" />
              <Circle cx={121} cy={irisY} r={3.2} fill="#0F2E2A" />
              <Circle cx={97} cy={116} r={2} fill="#FFFFFF" />
              <Circle cx={119} cy={116} r={2} fill="#FFFFFF" />
            </AG>
          ) : null}

          {happy ? (
            <>
              <Path d="M89 103q8-5 16 0M115 103q8-5 16 0" stroke="#1F4A40" strokeWidth={2.4} fill="none" strokeLinecap="round" />
              <Path d="M101 137q9 8 18 0" stroke="#1F4A40" strokeWidth={2.6} fill="none" strokeLinecap="round" />
            </>
          ) : null}

          {sad ? (
            <>
              <Path d="M89 106l15-5M131 106l-15-5" stroke="#1F4A40" strokeWidth={2.4} fill="none" strokeLinecap="round" />
              <Path d="M102 142q8-7 16 0" stroke="#1F4A40" strokeWidth={2.6} fill="none" strokeLinecap="round" />
              <AG y={tearY as unknown as number} opacity={tearOp as unknown as number}>
                <Path d="M92 133c0 2.6-1.8 4.5-3.6 4.5s-3.6-1.9-3.6-4.5c0-2.3 3.6-6.6 3.6-6.6s3.6 4.3 3.6 6.6z" fill="#8FD0F5" />
              </AG>
              {/* aşağı sarkan kol ve tesbih */}
              <Path d="M160 124q10 14 10 34" stroke="#F1C6A2" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d="M170 160c-2 6-3 14-3 20" stroke="#7A4E22" strokeWidth={0.8} fill="none" />
              <Circle cx={169.6} cy={164} r={2.6} fill="#8A5A2B" />
              <Circle cx={168.8} cy={170} r={2.6} fill="#8A5A2B" />
              <Circle cx={168.2} cy={176} r={3.2} fill="#A86E35" />
              <Path d="M168.2 179l-3 9h6z" fill="#C08A22" />
              <Ellipse cx={170} cy={160} rx={7.5} ry={8.5} fill="#FFFFFF" stroke="#D9D9DE" strokeWidth={1} />
            </>
          ) : null}

          {excited ? (
            <>
              <Path d="M89 101q8-7 16-1M115 100q8-6 16 1" stroke="#1F4A40" strokeWidth={2.4} fill="none" strokeLinecap="round" />
              <Path d="M90 120q8-10 16 0M114 120q8-10 16 0" stroke="#1F4A40" strokeWidth={3} fill="none" strokeLinecap="round" />
              <Path d="M99 133h22c0 8-5 13-11 13s-11-5-11-13z" fill="#1F3B35" />
              <Ellipse cx={110} cy={142} rx={5} ry={2.6} fill="#F08A7A" />
              <AG opacity={spark1 as unknown as number}>
                <Path d="M30 60l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z" fill="#F3D27A" />
              </AG>
              <AG opacity={spark2 as unknown as number}>
                <Path d="M190 40l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z" fill="#F3D27A" />
                <Path d="M196 150l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3-3.3-1.2 3.3-1.2z" fill="#FFFFFF" />
              </AG>
            </>
          ) : null}

          {/* sağ kol: el sallıyor, tesbihli */}
          {!sad ? (
            <AG rotation={waveRot as unknown as number} originX={160} originY={122}>
              <Path d="M160 122q14-6 22-22" stroke="#F1C6A2" strokeWidth={7} fill="none" strokeLinecap="round" />
              <AG rotation={beadRot as unknown as number} originX={181} originY={104}>
                <Path d="M181 104c-2 8-4 16-4 24" stroke="#7A4E22" strokeWidth={0.8} fill="none" />
                <Circle cx={180.6} cy={108} r={2.6} fill="#8A5A2B" />
                <Circle cx={179.6} cy={114} r={2.6} fill="#8A5A2B" />
                <Circle cx={178.8} cy={120} r={2.6} fill="#8A5A2B" />
                <Circle cx={178.2} cy={126} r={2.6} fill="#8A5A2B" />
                <Circle cx={177.8} cy={132} r={3.2} fill="#A86E35" />
                <Path d="M177.8 135l-3 9h6z" fill="#C08A22" />
              </AG>
              <Path d="M178 96c-3-6-1-13 4-15l1-8c.4-2.6 4-2.3 4 .3v6l2-9c.6-2.5 4.2-1.8 3.8.8l-1.4 9 3.2-7c1-2.3 4.4-1 3.6 1.4l-3 8 3-3.6c1.7-2 4.6 0 3.2 2.2-3 5-6 10-11 13-4 2.4-9.6 2.4-12.4 1.9z" fill="#FFFFFF" stroke="#D9D9DE" strokeWidth={1} />
            </AG>
          ) : null}
        </G>
      </Svg>
    </Animated.View>
  );

  if (!onPress) return <Animated.View accessible accessibilityRole="image" accessibilityLabel={ariaLabel}>{svg}</Animated.View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="imagebutton" accessibilityLabel={ariaLabel}>
      {svg}
    </Pressable>
  );
}
