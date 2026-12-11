import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, GestureResponderEvent, Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, Screen, ToggleRow, Txt } from '../components/ui';
import { CupModal, KeepAwake, useZikirStore, vibrate } from '../components/zikirKit';
import { acceptTap, formatCount, TESBIHAT, tesbihatDone, tesbihatReset, tesbihatTap, tesbihatUndo, ZikirState } from '../domain/zikir';
import { useTheme } from '../theme';

const RING = 260;
const STROKE = 14;
const TOTAL = TESBIHAT.reduce((a, x) => a + x.target, 0);

/**
 * Namaz sonrası tesbihat: 33 Sübhanallah, 33 Elhamdülillah, 33 Allahu ekber art arda.
 * Her dokunuşta söylenen zikir kısaca büyüyüp belirir ve geri çekilir; sayı hep altında görünür.
 * Kaldığı yerden devam eder; zikirmatikteki yanlış dokunma korumaları burada da geçerli.
 */
export default function Tesbihat() {
  const t = useTheme();
  const { state: s, ref, commit, celebrate, cup, closeCup } = useZikirStore();
  const [said, setSaid] = useState<string | null>(null);
  const [undoReset, setUndoReset] = useState<ZikirState | null>(null);
  const [pop] = useState(() => new Animated.Value(0));
  const lastTap = useRef(0);
  const touches = useRef(1);

  useEffect(() => {
    if (!undoReset) return;
    const id = setTimeout(() => setUndoReset(null), 6000);
    return () => clearTimeout(id);
  }, [undoReset]);

  const onPressIn = (e: GestureResponderEvent) => {
    touches.current = e.nativeEvent.touches?.length ?? 1;
  };

  const onTap = () => {
    const cur = ref.current;
    if (!cur) return;
    const now = Date.now();
    if (!acceptTap(lastTap.current, now, touches.current, cur.settings.minGapMs)) return;
    lastTap.current = now;
    const r = tesbihatTap(cur);
    commit(r.state);
    setSaid(r.said);
    // Zikir yazısı çıkar ve geri gider
    pop.stopAnimation();
    pop.setValue(0);
    Animated.sequence([
      Animated.timing(pop, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(pop, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    vibrate(cur.settings.haptics, r.milestones.length || r.finished ? 'done' : r.phaseCompleted ? 'step' : 'tap');
    celebrate(r.milestones);
  };

  if (!s) return <Screen edges={['bottom']}><Txt muted>Yükleniyor...</Txt></Screen>;

  const p = s.tesbihat;
  const finished = p.phase >= TESBIHAT.length;
  const current = finished ? null : TESBIHAT[p.phase];
  const done = tesbihatDone(p);
  const r = (RING - STROKE) / 2;
  const circ = 2 * Math.PI * r;
  const phaseProgress = current ? p.count / current.target : 1;

  return (
    <Screen edges={['bottom']}>
      <KeepAwake />

      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="progressbar" accessibilityLabel={`Tesbihat ${done}/${TOTAL}`}>
        {TESBIHAT.map((x, i) => {
          const state = finished || i < p.phase ? 'done' : i === p.phase ? 'now' : 'next';
          return (
            <View key={x.id} style={{ flex: 1, padding: 10, borderRadius: 14, alignItems: 'center', backgroundColor: state === 'done' ? t.greenSoft : state === 'now' ? t.card : 'transparent', borderWidth: 1, borderColor: state === 'now' ? t.green : t.line }}>
              <Txt size={13} weight="extrabold" color={state === 'next' ? t.muted : t.ink} numberOfLines={1}>{x.name}</Txt>
              <Txt size={12} weight="bold" color={state === 'done' ? t.green : t.muted}>
                {state === 'done' ? `${x.target} ✓` : state === 'now' ? `${p.count}/${x.target}` : x.target}
              </Txt>
            </View>
          );
        })}
      </View>

      <View style={{ alignItems: 'center', gap: 6 }}>
        <Pressable
          onPressIn={onPressIn}
          onPress={onTap}
          accessibilityRole="button"
          accessibilityLabel={current ? `${current.name}, ${p.count} / ${current.target}` : 'Tesbihat tamam, yeniden başlamak için dokun'}
          accessibilityHint="Saymak için dokun"
          style={({ pressed }) => ({ width: RING, height: RING, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}
        >
          <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
            <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={t.line} strokeWidth={STROKE} fill={t.card} />
            <Circle
              cx={RING / 2} cy={RING / 2} r={r} stroke={finished ? t.goldBright : t.green} strokeWidth={STROKE} fill="none" strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - phaseProgress)} rotation={-90} origin={`${RING / 2}, ${RING / 2}`}
            />
          </Svg>
          {/* Her dokunuşta söylenen zikir: belirir, büyür ve geri çekilir */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute', top: 44, left: 0, right: 0, alignItems: 'center',
              opacity: pop,
              transform: [
                { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [14, -6] }) },
                { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.12] }) },
              ],
            }}
          >
            <Txt size={24} weight="black" color={t.green}>{said ?? ''}</Txt>
          </Animated.View>
          {finished ? (
            <>
              <Txt size={30} weight="black" center>Tesbihat tamam</Txt>
              <Txt weight="bold" muted center>Allah kabul etsin.{'\n'}Yeniden başlamak için dokun.</Txt>
            </>
          ) : (
            <>
              <Txt size={72} weight="black" style={{ lineHeight: 80, marginTop: 20 }}>{p.count}</Txt>
              <Txt weight="bold" muted>/ {current!.target} · {current!.name}</Txt>
            </>
          )}
        </Pressable>
        <Txt size={13} weight="bold" muted>Toplam {done}/{TOTAL}{p.rounds ? ` · ${formatCount(p.rounds)} kez tamamlandı` : ''}</Txt>
      </View>

      {undoReset ? (
        <Card tone="ice" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt style={{ flex: 1 }}>Tesbihat baştan başladı.</Txt>
          <Button small label="Geri al" variant="secondary" onPress={() => { commit(undoReset); setUndoReset(null); }} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small label="−1 Geri al" variant="secondary" style={{ flex: 1 }} disabled={done === 0 && !finished} onPress={() => commit(tesbihatUndo(s))} />
        <Button
          small
          label="Baştan başla"
          variant="danger"
          style={{ flex: 1 }}
          delayLongPress={1000}
          accessibilityHint="Baştan başlamak için basılı tut"
          disabled={done === 0 || finished}
          onLongPress={() => { setUndoReset(s); commit(tesbihatReset(s)); }}
        />
      </View>
      <Txt size={12} muted center>Baştan başlamak için düğmeyi 1 saniye basılı tut. İki parmakla ya da kaydırırken yapılan dokunuş sayılmaz.</Txt>

      <Card style={{ padding: 0 }}>
        <ToggleRow title="Titreşim" subtitle="Her dokunuşta hafif, sıradaki zikre geçerken güçlü" value={s.settings.haptics} onChange={(v) => commit({ ...s, settings: { ...s.settings, haptics: v } })} />
      </Card>
      <Txt size={12} muted center>Tesbihat zikir toplamına ve kupalara sayılır. 33'er sayı yaygın uygulamadır (kontrol edilmeli).</Txt>

      <CupModal cup={cup} onClose={closeCup} />
    </Screen>
  );
}
