import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, MOTION, useTheme } from '../theme';
import { CheckIcon } from './icons';

export type ToastTone = 'success' | 'info' | 'error';
export interface ToastInput {
  text: string;
  tone?: ToastTone;
  action?: { label: string; onPress: () => void };
  /** Aynı anahtarlı eski bildirim yenisiyle değişir (ör. "kaydedildi" yerine "geri alındı"). */
  key?: string;
  /** ms; varsayılan 2600, eylemli bildirimlerde 5000 */
  duration?: number;
}
interface Item extends ToastInput {
  id: number;
}

const Ctx = createContext<(t: ToastInput) => void>(() => {});

/** Ekranın altında, sekme çubuğunun üstünde kısa ve nazik geri bildirim. Aynı anda en fazla 2 tane. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((x) => x.filter((i) => i.id !== id));
    const tm = timers.current.get(id);
    if (tm) clearTimeout(tm);
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (t: ToastInput) => {
      const id = ++seq.current;
      setItems((x) => {
        const stale = x.filter((i) => i.text === t.text || (t.key != null && i.key === t.key));
        stale.forEach((i) => {
          const tm = timers.current.get(i.id);
          if (tm) clearTimeout(tm);
          timers.current.delete(i.id);
        });
        return [...x.filter((i) => !stale.includes(i)).slice(-1), { ...t, id }];
      });
      timers.current.set(id, setTimeout(() => dismiss(id), t.duration ?? (t.action ? 5000 : 2600)));
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((tm) => clearTimeout(tm));
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      <ToastStack items={items} onDismiss={dismiss} />
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);

function ToastStack({ items, onDismiss }: { items: Item[]; onDismiss: (id: number) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const entering = useMemo(() => FadeInDown.duration(MOTION.base).easing(Easing.out(Easing.cubic)), []);
  const exiting = useMemo(() => FadeOutDown.duration(MOTION.fast), []);
  if (!items.length) return null;
  return (
    <View pointerEvents="box-none" style={[styles.stack, { bottom: Math.max(insets.bottom, 12) + 74 }]}>
      {items.map((i) => {
        const accent = i.tone === 'error' ? t.red : i.tone === 'info' ? t.goldBright : '#5FCB95';
        return (
          <Animated.View key={i.id} entering={entering} exiting={exiting} layout={LinearTransition.duration(MOTION.base)} style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <View style={[styles.dot, { backgroundColor: accent }]}>
              {i.tone === 'error' ? <Text style={styles.bang}>!</Text> : i.tone === 'info' ? <Text style={styles.bang}>i</Text> : <CheckIcon size={13} color="#0A3629" />}
            </View>
            <Text style={styles.text}>{i.text}</Text>
            {i.action ? (
              <Pressable
                onPress={() => {
                  i.action?.onPress();
                  onDismiss(i.id);
                }}
                hitSlop={10}
                accessibilityRole="button"
                style={styles.action}
              >
                <Text style={[styles.actionText, { color: t.goldBright }]}>{i.action.label}</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { position: 'absolute', left: 16, right: 16, gap: 8, alignItems: 'center' },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 520, alignSelf: 'stretch',
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#0A3629',
    borderWidth: 1, borderColor: 'rgba(224,182,74,0.28)',
    shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  bang: { color: '#0A3629', fontFamily: FONT.black, fontSize: 13, lineHeight: 16 },
  text: { flex: 1, color: '#F7F4EC', fontFamily: FONT.semibold, fontSize: 14, lineHeight: 19 },
  action: { paddingHorizontal: 6, minHeight: 32, justifyContent: 'center' },
  actionText: { fontFamily: FONT.black, fontSize: 14 },
});
