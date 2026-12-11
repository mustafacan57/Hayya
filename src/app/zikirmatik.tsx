import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { Easing, Keyframe, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, ProgressBar, Screen, Segmented, ToggleRow, Txt, Loading } from '../components/ui';
import { CupModal, KeepAwake, useZikirStore, vibrate } from '../components/zikirKit';
import {
  acceptTap, activeCounter, addCustom, CUP_LABEL, formatCount, nextMilestone, removeCustom, resetActive,
  setActive, setTarget, tap, TARGET_OPTIONS, undo, ZIKIR_NAME_MAX, ZikirState,
} from '../domain/zikir';
import { FONT, useTheme } from '../theme';

const RING = 248;
const STROKE = 14;

/** Bu uzunluğu aşan zikirlerde yuvarlak sayaç yerine metnin tamamını gösteren dikdörtgen buton. */
const LONG_NAME = 24;

/** Tesbihat ekranındaki gibi: her dokunuşta zikrin yazısı süzülerek çıkar ve geri iner. */
const floatWord = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 16 }, { scale: 0.86 }] },
  35: { opacity: 1, transform: [{ translateY: -22 }, { scale: 1.06 }], easing: Easing.out(Easing.cubic) },
  100: { opacity: 0, transform: [{ translateY: 0 }, { scale: 0.94 }], easing: Easing.in(Easing.cubic) },
}).duration(760);

type Floating = { id: number; text: string };

const targetLabel = (n: number) => (n === 0 ? '∞' : formatCount(n));

/**
 * Zikirmatik. Sayı her dokunuşta kaydedilir (en geç 0,4 sn içinde, çıkışta hemen), uygulama kapansa da kaldığı yerden sürer.
 * Yanlış dokunmaya karşı: sekme/çift algılama ve iki parmak sayılmaz, kaydırırken sayılmaz, sıfırlama ve kilit açma
 * basılı tutmayla, sıfırlamadan sonra 6 sn "Geri al", kilitliyken yalnızca büyük sayaç çalışır.
 */
export default function Zikirmatik() {
  const t = useTheme();
  const { state: s, ref: stateRef, commit, celebrate, cup, closeCup } = useZikirStore();
  const [undoReset, setUndoReset] = useState<ZikirState | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('33');
  const lastTap = useRef(0);
  const touches = useRef(1);
  const floatId = useRef(0);
  const [floats, setFloats] = useState<Floating[]>([]);
  // Uzun zikirde metnin kendisi her dokunuşta yükselip yeşile döner ve yerine iner
  const lift = useSharedValue(0);
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -14 * lift.value }, { scale: 1 + 0.04 * lift.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: lift.value }));

  useEffect(() => {
    if (!undoReset) return;
    const id = setTimeout(() => setUndoReset(null), 6000);
    return () => clearTimeout(id);
  }, [undoReset]);

  const onPressIn = (e: GestureResponderEvent) => {
    touches.current = e.nativeEvent.touches?.length ?? 1;
  };

  const onTap = () => {
    const cur = stateRef.current;
    if (!cur) return;
    const now = Date.now();
    if (!acceptTap(lastTap.current, now, touches.current, cur.settings.minGapMs)) return;
    lastTap.current = now;
    const r = tap(cur, now);
    commit(r.state);
    const id = ++floatId.current;
    const text = activeCounter(cur).name;
    if (text.length > LONG_NAME) {
      lift.set(withSequence(withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) }), withTiming(0, { duration: 520, easing: Easing.inOut(Easing.cubic) })));
    } else {
      setFloats((f) => [...f.slice(-2), { id, text }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 820);
    }
    vibrate(cur.settings.haptics, r.milestones.length ? 'done' : r.lapCompleted ? 'step' : 'tap');
    celebrate(r.milestones);
  };

  if (!s) return <Screen edges={['bottom']}><Loading /></Screen>;

  const c = activeCounter(s);
  const locked = s.settings.locked;
  const progress = c.target > 0 ? c.count / c.target : 0;
  const r = (RING - STROKE) / 2;
  const circ = 2 * Math.PI * r;
  const next = nextMilestone(s.lifetime);
  const long = c.name.length > LONG_NAME;
  const titleSize = c.name.length > 90 ? 16 : 18;
  const titleLine = c.name.length > 90 ? 23 : 26;
  const floating = floats.map((f) => (
    <Animated.Text
      key={f.id}
      entering={floatWord}
      pointerEvents="none"
      numberOfLines={1}
      style={{ position: 'absolute', top: 34, left: 16, right: 16, textAlign: 'center', color: t.green, fontFamily: FONT.black, fontSize: 20, lineHeight: 26 }}
    >
      {f.text}
    </Animated.Text>
  ));



  return (
    <Screen edges={['bottom']}>
      <KeepAwake />

      {locked ? (
        <Txt weight="black" size={18} center numberOfLines={3}>{c.name}</Txt>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {s.counters.map((x) => {
            const on = x.id === s.activeId;
            return (
              <Pressable
                key={x.id}
                onPress={() => commit(setActive(s, x.id))}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? t.green : t.card, borderWidth: 1, borderColor: on ? t.green : t.line }}
              >
                <Txt weight="extrabold" size={14} color={on ? '#FFFFFF' : t.ink} numberOfLines={1} style={{ maxWidth: 170 }}>{x.name}</Txt>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel="Zikir ekle" style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: t.muted }}>
            <Txt weight="extrabold" size={14} muted>+ Ekle</Txt>
          </Pressable>
        </ScrollView>
      )}

      <View style={{ alignItems: 'center', gap: 6 }}>
        {long ? (
          <Pressable
            onPressIn={onPressIn}
            onPress={onTap}
            accessibilityRole="button"
            accessibilityLabel={`${c.name}, ${c.count}${c.target ? ` / ${c.target}` : ''}`}
            accessibilityHint="Saymak için dokun"
            style={({ pressed }) => ({
              alignSelf: 'stretch',
              minHeight: 300,
              borderRadius: 28,
              backgroundColor: t.card,
              borderWidth: 2,
              borderColor: t.line,
              borderBottomWidth: pressed ? 2 : 6,
              borderBottomColor: pressed ? t.line : t.greenDark,
              paddingHorizontal: 20,
              paddingTop: 22,
              paddingBottom: 18,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              overflow: 'hidden',
              transform: [{ translateY: pressed ? 3 : 0 }, { scale: pressed ? 0.985 : 1 }],
            })}
          >
            <Animated.View style={[{ alignSelf: 'stretch', marginTop: 10 }, liftStyle]}>
              <Txt size={titleSize} weight="extrabold" center style={{ lineHeight: titleLine }}>{c.name}</Txt>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0 }, glowStyle]}>
                <Txt size={titleSize} weight="extrabold" center color={t.green} style={{ lineHeight: titleLine }}>{c.name}</Txt>
              </Animated.View>
            </Animated.View>
            <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 110, alignSelf: 'stretch' }}>
              <Txt size={72} weight="black" style={{ lineHeight: 80 }}>{formatCount(c.count)}</Txt>
              <Txt weight="bold" muted>{c.target ? `/ ${formatCount(c.target)}` : 'hedefsiz'}</Txt>
              {c.laps ? <Txt weight="extrabold" color={t.gold}>{c.laps}. tur tamam</Txt> : null}
            </View>
            {c.target > 0 ? <View style={{ alignSelf: 'stretch' }}><ProgressBar value={progress} /></View> : null}
          </Pressable>
        ) : (
          <Pressable
            onPressIn={onPressIn}
            onPress={onTap}
            accessibilityRole="button"
            accessibilityLabel={`${c.name}, ${c.count}${c.target ? ` / ${c.target}` : ''}`}
            accessibilityHint="Saymak için dokun"
            style={({ pressed }) => ({ width: RING, height: RING, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}
          >
            <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
              <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={t.line} strokeWidth={STROKE} fill={t.card} />
              {c.target > 0 ? (
                <Circle
                  cx={RING / 2} cy={RING / 2} r={r} stroke={t.green} strokeWidth={STROKE} fill="none" strokeLinecap="round"
                  strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - progress)} rotation={-90} origin={`${RING / 2}, ${RING / 2}`}
                />
              ) : null}
            </Svg>
            {floating}
            <Txt size={72} weight="black" style={{ lineHeight: 80 }}>{formatCount(c.count)}</Txt>
            <Txt weight="bold" muted>{c.target ? `/ ${formatCount(c.target)}` : 'hedefsiz'}</Txt>
            {c.laps ? <Txt weight="extrabold" color={t.gold}>{c.laps}. tur tamam</Txt> : null}
          </Pressable>
        )}
        <Txt size={12} muted center>Ortaya dokun. Kaydırırken ya da iki parmakla dokununca sayılmaz.</Txt>
      </View>

      {undoReset ? (
        <Card tone="ice" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt style={{ flex: 1 }}>Sayaç sıfırlandı.</Txt>
          <Button small label="Geri al" variant="secondary" onPress={() => { commit(undoReset); setUndoReset(null); }} />
        </Card>
      ) : null}

      {locked ? (
        <Button
          label="Kilidi açmak için basılı tut"
          variant="secondary"
          delayLongPress={800}
          onLongPress={() => commit({ ...s, settings: { ...s.settings, locked: false } })}
          accessibilityHint="Basılı tutunca diğer düğmeler açılır"
        />
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small label="−1" accessibilityLabel="Bir geri al" variant="secondary" style={{ flex: 1 }} onPress={() => commit(undo(s, Date.now()))} disabled={c.count === 0 && (c.laps === 0 || c.target === 0)} />
          <Button small label="Kilitle" variant="secondary" style={{ flex: 1 }} onPress={() => commit({ ...s, settings: { ...s.settings, locked: true } })} />
          <Button
            small
            label="Sıfırla"
            accessibilityHint="Sıfırlamak için basılı tut"
            variant="danger"
            style={{ flex: 1 }}
            delayLongPress={1000}
            disabled={c.count === 0 && c.laps === 0}
            onLongPress={() => { setUndoReset(s); commit(resetActive(s, Date.now())); }}
          />
        </View>
      )}

      {!locked ? <Txt size={12} muted center>Sıfırlamak için düğmeyi 1 saniye basılı tut.</Txt> : null}

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt weight="extrabold">Toplam zikrin</Txt>
          <Txt weight="black">{formatCount(s.lifetime)}</Txt>
        </View>
        {next ? (
          <>
            <ProgressBar value={next.progress} color={next.milestone.color} />
            <Txt size={13} muted>Sıradaki: {next.milestone.name} ({CUP_LABEL[next.milestone.cup].toLowerCase()}), {formatCount(next.milestone.at - s.lifetime)} kaldı.</Txt>
          </>
        ) : <Txt size={13} muted>Bütün kupaları topladın.</Txt>}
        <Button small label="Kupalarım" variant="ghost" onPress={() => router.push('/rozetler')} />
      </Card>

      {!locked ? (
        <>
          <Txt weight="black" size={16} numberOfLines={1}>{long ? 'Hedef' : `${c.name} · hedef`}</Txt>
          <Segmented
            options={TARGET_OPTIONS.map((n) => ({ value: String(n), label: targetLabel(n) }))}
            value={String(TARGET_OPTIONS.includes(c.target) ? c.target : 0)}
            onChange={(v) => commit(setTarget(s, Number(v), Date.now()))}
          />
          <Card style={{ padding: 0 }}>
            <ToggleRow title="Titreşim" subtitle="Her dokunuşta hafif, tur bitince güçlü" value={s.settings.haptics} onChange={(v) => commit({ ...s, settings: { ...s.settings, haptics: v } })} />
          </Card>
          {c.custom ? <Button small label={long ? "Bu zikri kaldır" : `"${c.name}" zikrini kaldır`} variant="ghost" delayLongPress={800} onLongPress={() => commit(removeCustom(s, c.id))} accessibilityHint="Basılı tutunca kaldırılır, toplamın korunur" /> : null}
          <Txt size={12} muted center>Sayıların yalnızca bu telefonda saklanır. Hedef sayıları yaygın tesbihat sayılarıdır (kontrol edilmeli).</Txt>
        </>
      ) : null}

      <Modal visible={adding} transparent animationType="fade" onRequestClose={() => setAdding(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(6,28,21,0.6)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: t.bg, borderRadius: 24, padding: 20, gap: 12 }}>
            <Txt weight="black" size={20}>Zikir ekle</Txt>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Ör. Hasbünallah"
              placeholderTextColor={t.muted}
              maxLength={ZIKIR_NAME_MAX}
              multiline
              accessibilityLabel="Zikrin adı"
              style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 14, color: t.ink, backgroundColor: t.card, fontSize: 16, minHeight: 56, maxHeight: 150, textAlignVertical: 'top' }}
            />
            <Txt size={12} muted style={{ marginTop: -6 }}>
              {newName.length > LONG_NAME ? 'Uzun zikirler dikdörtgen sayaçta tam metniyle görünür. ' : ''}{newName.length}/{ZIKIR_NAME_MAX}
            </Txt>
            <Txt weight="bold">Hedef</Txt>
            <Segmented options={TARGET_OPTIONS.map((n) => ({ value: String(n), label: targetLabel(n) }))} value={newTarget} onChange={setNewTarget} />
            <Button label="Ekle" disabled={!newName.trim()} onPress={() => { commit(addCustom(s, newName, Number(newTarget), Date.now())); setNewName(''); setAdding(false); }} />
            <Button label="Vazgeç" variant="ghost" onPress={() => setAdding(false)} />
          </View>
        </View>
      </Modal>

      <CupModal cup={cup} onClose={closeCup} />
    </Screen>
  );
}
