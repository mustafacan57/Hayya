import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, GestureResponderEvent, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, ProgressBar, Screen, Segmented, ToggleRow, Txt } from '../components/ui';
import * as repo from '../data/repo';
import { createZikirSaver, loadZikir } from '../data/zikir';
import {
  acceptTap, activeCounter, addCustom, CUP_LABEL, formatCount, missingMilestones, nextMilestone, removeCustom, resetActive,
  setActive, setTarget, tap, TARGET_OPTIONS, undo, ZikirMilestone, ZikirState,
} from '../domain/zikir';
import { notifyNow } from '../services/notifications';
import { useTheme } from '../theme';

const RING = 248;
const STROKE = 14;

function KeepAwake() {
  useKeepAwake('zikirmatik');
  return null;
}

const vibrate = (on: boolean, kind: 'tap' | 'lap' | 'cup') => {
  if (!on || Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

const targetLabel = (n: number) => (n === 0 ? '∞' : formatCount(n));

/**
 * Zikirmatik. Sayı her dokunuşta kaydedilir (en geç 0,4 sn içinde, çıkışta hemen), uygulama kapansa da kaldığı yerden sürer.
 * Yanlış dokunmaya karşı: sekme/çift algılama ve iki parmak sayılmaz, kaydırırken sayılmaz, sıfırlama ve kilit açma
 * basılı tutmayla, sıfırlamadan sonra 6 sn "Geri al", kilitliyken yalnızca büyük sayaç çalışır.
 */
export default function Zikirmatik() {
  const t = useTheme();
  const [s, setS] = useState<ZikirState | null>(null);
  const [cup, setCup] = useState<ZikirMilestone | null>(null);
  const [undoReset, setUndoReset] = useState<ZikirState | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('33');
  const saver = useMemo(() => createZikirSaver(), []);
  const lastTap = useRef(0);
  const touches = useRef(1);
  const stateRef = useRef<ZikirState | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const loaded = await loadZikir(Date.now());
      // Kayıt geri yüklendiyse geçilmiş ama işlenmemiş kupaları sessizce ekle
      const earned = new Set(Object.keys(await repo.earnedBadges()));
      for (const m of missingMilestones(loaded.lifetime, earned)) await repo.addBadge(m.code, Date.now());
      if (alive) setS(loaded);
    })();
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') saver.flush();
    });
    return () => {
      alive = false;
      sub.remove();
      saver.flush();
    };
  }, [saver]);

  useEffect(() => {
    if (!undoReset) return;
    const id = setTimeout(() => setUndoReset(null), 6000);
    return () => clearTimeout(id);
  }, [undoReset]);

  const commit = useCallback((next: ZikirState) => {
    stateRef.current = next;
    setS(next);
    saver.schedule(next);
  }, [saver]);

  useEffect(() => {
    stateRef.current = s;
  }, [s]);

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
    if (r.milestones.length) {
      const m = r.milestones[r.milestones.length - 1];
      vibrate(cur.settings.haptics, 'cup');
      setCup(m);
      saver.flush();
      for (const x of r.milestones) repo.addBadge(x.code, now).catch(() => {});
      notifyNow(`${CUP_LABEL[m.cup]}: ${m.name}`, `Toplam ${formatCount(m.at)} zikre ulaştın. Allah kabul etsin.`);
    } else vibrate(cur.settings.haptics, r.lapCompleted ? 'lap' : 'tap');
  };

  if (!s) return <Screen edges={['bottom']}><Txt muted>Yükleniyor...</Txt></Screen>;

  const c = activeCounter(s);
  const locked = s.settings.locked;
  const progress = c.target > 0 ? c.count / c.target : 0;
  const r = (RING - STROKE) / 2;
  const circ = 2 * Math.PI * r;
  const next = nextMilestone(s.lifetime);

  return (
    <Screen edges={['bottom']}>
      {Platform.OS !== 'web' ? <KeepAwake /> : null}

      {locked ? (
        <Txt weight="black" size={18} center>{c.name}</Txt>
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
                <Txt weight="extrabold" size={14} color={on ? '#FFFFFF' : t.ink}>{x.name}</Txt>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel="Zikir ekle" style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: t.muted }}>
            <Txt weight="extrabold" size={14} muted>+ Ekle</Txt>
          </Pressable>
        </ScrollView>
      )}

      <View style={{ alignItems: 'center', gap: 6 }}>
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
          <Txt size={72} weight="black" style={{ lineHeight: 80 }}>{formatCount(c.count)}</Txt>
          <Txt weight="bold" muted>{c.target ? `/ ${formatCount(c.target)}` : 'hedefsiz'}</Txt>
          {c.laps ? <Txt weight="extrabold" color={t.gold}>{c.laps}. tur tamam</Txt> : null}
        </Pressable>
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
          <Button small label="−1 Geri al" variant="secondary" style={{ flex: 1 }} onPress={() => commit(undo(s, Date.now()))} disabled={c.count === 0 && (c.laps === 0 || c.target === 0)} />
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
          <Txt weight="black" size={16}>{c.name} · hedef</Txt>
          <Segmented
            options={TARGET_OPTIONS.map((n) => ({ value: String(n), label: targetLabel(n) }))}
            value={String(TARGET_OPTIONS.includes(c.target) ? c.target : 0)}
            onChange={(v) => commit(setTarget(s, Number(v), Date.now()))}
          />
          <Card style={{ padding: 0 }}>
            <ToggleRow title="Titreşim" subtitle="Her dokunuşta hafif, tur bitince güçlü" value={s.settings.haptics} onChange={(v) => commit({ ...s, settings: { ...s.settings, haptics: v } })} />
          </Card>
          {c.custom ? <Button small label={`"${c.name}" zikrini kaldır`} variant="ghost" delayLongPress={800} onLongPress={() => commit(removeCustom(s, c.id))} accessibilityHint="Basılı tutunca kaldırılır, toplamın korunur" /> : null}
          <Txt size={12} muted center>Sayıların yalnızca bu telefonda saklanır. Hedef sayıları yaygın tesbihat sayılarıdır (kontrol edilmeli).</Txt>
        </>
      ) : null}

      <Modal visible={adding} transparent animationType="fade" onRequestClose={() => setAdding(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(11,18,38,0.6)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: t.bg, borderRadius: 24, padding: 20, gap: 12 }}>
            <Txt weight="black" size={20}>Zikir ekle</Txt>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Ör. Hasbünallah"
              placeholderTextColor={t.muted}
              maxLength={40}
              accessibilityLabel="Zikrin adı"
              style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 14, color: t.ink, backgroundColor: t.card, fontSize: 16 }}
            />
            <Txt weight="bold">Hedef</Txt>
            <Segmented options={TARGET_OPTIONS.map((n) => ({ value: String(n), label: targetLabel(n) }))} value={newTarget} onChange={setNewTarget} />
            <Button label="Ekle" disabled={!newName.trim()} onPress={() => { commit(addCustom(s, newName, Number(newTarget), Date.now())); setNewName(''); setAdding(false); }} />
            <Button label="Vazgeç" variant="ghost" onPress={() => setAdding(false)} />
          </View>
        </View>
      </Modal>

      <Modal visible={!!cup} transparent animationType="fade" onRequestClose={() => setCup(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(11,18,38,0.72)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          {cup ? (
            <View style={{ backgroundColor: t.bg, borderRadius: 28, padding: 24, gap: 10, alignItems: 'center', width: '100%', maxWidth: 380 }} accessibilityViewIsModal>
              <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: cup.color, alignItems: 'center', justifyContent: 'center' }}>
                <Txt size={48}>🏆</Txt>
              </View>
              <Txt weight="black" size={24} center>{cup.name}</Txt>
              <Txt weight="extrabold" color={t.gold}>{CUP_LABEL[cup.cup]}</Txt>
              <Txt center muted>Toplam {formatCount(cup.at)} zikre ulaştın. Allah kabul etsin.</Txt>
              <Button label="Devam et" onPress={() => setCup(null)} style={{ alignSelf: 'stretch' }} />
            </View>
          ) : null}
        </View>
      </Modal>
    </Screen>
  );
}
