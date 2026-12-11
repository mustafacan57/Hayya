import Animated, { ZoomIn } from 'react-native-reanimated';
import { Medallion } from './geo';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Modal, Platform, View } from 'react-native';
import * as repo from '../data/repo';
import { createZikirSaver, loadZikir } from '../data/zikir';
import { CUP_LABEL, formatCount, missingMilestones, ZikirMilestone, ZikirState } from '../domain/zikir';
import { notifyNow } from '../services/notifications';
import { useTheme, DISPLAY } from '../theme';
import { Button, Txt } from './ui';

/** Sayarken ekran kapanmasın (yalnızca telefonda). */
function KeepAwakeInner() {
  useKeepAwake('zikir');
  return null;
}
export function KeepAwake() {
  return Platform.OS !== 'web' ? <KeepAwakeInner /> : null;
}

export const vibrate = (on: boolean, kind: 'tap' | 'step' | 'done') => {
  if (!on || Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  else if (kind === 'step') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

/**
 * Zikir kaydı: açılışta yükler, değişikliği en geç 0,4 sn'de, arka plana geçerken ve ekrandan çıkarken hemen yazar.
 * Kupa eşiği geçilince rozeti kaydeder, bildirim gönderir ve kutlama için `cup` döner.
 */
export function useZikirStore() {
  const [state, setState] = useState<ZikirState | null>(null);
  const [cup, setCup] = useState<ZikirMilestone | null>(null);
  const saver = useMemo(() => createZikirSaver(), []);
  const ref = useRef<ZikirState | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const loaded = await loadZikir(Date.now());
      // Geçilmiş ama işlenmemiş kupalar (ör. kayıt geri yüklendiyse) sessizce eklenir
      const earned = new Set(Object.keys(await repo.earnedBadges()));
      for (const m of missingMilestones(loaded.lifetime, earned)) await repo.addBadge(m.code, Date.now());
      ref.current = loaded;
      if (alive) setState(loaded);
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

  const commit = useCallback((next: ZikirState) => {
    ref.current = next;
    setState(next);
    saver.schedule(next);
  }, [saver]);

  const celebrate = useCallback((ms: ZikirMilestone[]) => {
    if (!ms.length) return;
    const now = Date.now();
    const m = ms[ms.length - 1];
    saver.flush();
    for (const x of ms) repo.addBadge(x.code, now).catch(() => {});
    setCup(m);
    notifyNow(`${CUP_LABEL[m.cup]}: ${m.name}`, `Toplam ${formatCount(m.at)} zikre ulaştın. Allah kabul etsin.`);
  }, [saver]);

  return { state, ref, commit, celebrate, cup, closeCup: () => setCup(null) };
}

export function CupModal({ cup, onClose }: { cup: ZikirMilestone | null; onClose: () => void }) {
  const t = useTheme();
  return (
    <Modal visible={!!cup} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(6,28,21,0.72)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        {cup ? (
          <View style={{ backgroundColor: t.bg, borderRadius: 28, padding: 24, gap: 10, alignItems: 'center', width: '100%', maxWidth: 380 }} accessibilityViewIsModal>
            <Animated.View entering={ZoomIn.springify().damping(14)}>
              <Medallion size={112} earned glyph="cup" tint={cup.color} />
            </Animated.View>
            <Txt size={28} center style={{ fontFamily: DISPLAY, lineHeight: 36 }}>{cup.name}</Txt>
            <Txt weight="extrabold" color={t.gold}>{CUP_LABEL[cup.cup]}</Txt>
            <Txt center muted>Toplam {formatCount(cup.at)} zikre ulaştın. Allah kabul etsin.</Txt>
            <Button label="Devam et" onPress={onClose} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
