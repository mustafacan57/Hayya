import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SHEET_IN } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAYER_NAMES, PrayerKey } from '../domain/types';
import { XP } from '../domain/xp';
import { MarkKind } from '../state/AppContext';
import { useTheme } from '../theme';
import { Txt } from './ui';

export interface SheetTarget {
  prayer: PrayerKey;
  mode: 'on_time' | 'qada';
  friday: boolean;
}

/** B2: "Kıldım" alt sayfası. Vaktinde / cemaatle (Cuma günü öğlede Cuma namazı) / kaza. */
export function MarkSheet({ target, onClose, onChoose }: { target: SheetTarget | null; onClose: () => void; onChoose: (k: MarkKind) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  if (!target) return null;
  const name = PRAYER_NAMES[target.prayer];
  const options: { kind: MarkKind; label: string; xp: number; hint?: string }[] =
    target.mode === 'qada'
      ? [{ kind: 'qada', label: 'Kaza olarak kıldım', xp: XP.qada }]
      : [
          { kind: 'on_time', label: 'Vaktinde kıldım', xp: XP.onTime },
          { kind: 'congregation', label: 'Cemaatle kıldım', xp: XP.onTime + XP.congregationBonus },
          { kind: 'mosque', label: 'Camide cemaatle kıldım', xp: XP.onTime + XP.congregationBonus, hint: 'Konumla doğrulanırsa +5 XP (fotoğraf gerekmez).' },
          ...(target.friday && target.prayer === 'dhuhr'
            ? [{ kind: 'friday' as MarkKind, label: 'Cuma namazını kıldım', xp: XP.onTime + XP.congregationBonus, hint: 'İsteğe bağlı; Cuma kılmayan kimse eksik gösterilmez.' }]
            : []),
        ];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(6,28,21,0.45)' }} onPress={onClose} accessibilityLabel="Kapat" />
      <Animated.View entering={SHEET_IN} style={{ backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 20 + insets.bottom, gap: 12 }}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: t.line }} />
        <Txt size={22} weight="black">{target.mode === 'qada' ? `${name} namazı · kaza` : `${name} namazını kıldın mı?`}</Txt>
        <Txt muted>
          {target.mode === 'qada'
            ? 'Vakit çıktı ama gün bitmedi. Kaza olarak işaretlersen serin korunur.'
            : 'Seçimini 10 dakika içinde geri alabilirsin.'}
        </Txt>
        {options.map((o) => (
          <Pressable
            key={o.kind}
            onPress={() => onChoose(o.kind)}
            accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 60, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: t.card, borderWidth: 2, borderColor: pressed ? t.green : t.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 })}
          >
            <View style={{ flex: 1 }}>
              <Txt size={17} weight="extrabold">{o.label}</Txt>
              {o.hint ? <Txt size={12} muted>{o.hint}</Txt> : null}
            </View>
            <Txt size={15} weight="black" color={t.gold}>+{o.xp} XP</Txt>
          </Pressable>
        ))}
        <Pressable onPress={onClose} accessibilityRole="button" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Txt weight="bold" muted>Vazgeç</Txt>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}
