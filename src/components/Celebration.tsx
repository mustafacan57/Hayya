import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, View } from 'react-native';
import { Celebration as C } from '../state/AppContext';
import { DISPLAY, useTheme } from '../theme';
import { Mascot } from './Mascot';
import { Button, Txt } from './ui';

const COLORS = ['#E9B949', '#6FBF8F', '#F08C1A', '#9CC9EC', '#F7F1E3'];

function Confetti() {
  const { width, height } = Dimensions.get('window');
  const pieces = useMemo(
    () => Array.from({ length: 24 }, (_, i) => ({ left: ((i * 37) % 100) / 100 * width, w: 6 + (i % 3) * 3, h: 10 + (i % 2) * 6, color: COLORS[i % 5], dur: 2400 + (i % 4) * 500, delay: (i % 6) * 250 })),
    [width],
  );
  const [vals] = useState(() => pieces.map(() => new Animated.Value(0)));
  useEffect(() => {
    const anims = vals.map((v, i) =>
      Animated.loop(Animated.sequence([Animated.delay(pieces[i].delay), Animated.timing(v, { toValue: 1, duration: pieces[i].dur, easing: Easing.linear, useNativeDriver: true })])),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [vals, pieces]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: -40,
            left: p.left,
            width: p.w,
            height: p.h,
            borderRadius: 2,
            backgroundColor: p.color,
            transform: [
              { translateY: vals[i].interpolate({ inputRange: [0, 1], outputRange: [0, height + 80] }) },
              { rotate: vals[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** B3: Gün tamam kutlaması. */
export function Celebration({ data, onClose }: { data: C | null; onClose: () => void }) {
  const t = useTheme();
  if (!data) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(6,28,21,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Confetti />
        <View style={{ backgroundColor: t.bg, borderRadius: 28, padding: 24, alignItems: 'center', gap: 10, width: '100%', maxWidth: 380 }} accessibilityViewIsModal>
          <Mascot mood="excited" size={150} />
          <Txt size={34} center style={{ fontFamily: DISPLAY, lineHeight: 44 }}>Beşte beş!</Txt>
          <Txt center muted>
            {data.perfect ? 'Bugünün 5 vaktini de vaktinde kıldın.' : 'Bugünün 5 vakti tamam.'} Serin {data.streak} gün oldu, Miraç terlikleriyle havaya zıpladı.
          </Txt>
          <Txt size={18} weight="black" color={t.gold}>+{data.xp} XP</Txt>
          <Button label="Devam" onPress={onClose} style={{ alignSelf: 'stretch' }} />
        </View>
      </View>
    </Modal>
  );
}
