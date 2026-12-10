import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';

export function Steps({ step, total = 5 }: { step: number; total?: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Adım ${step}/${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < step ? t.green : t.line }} />
      ))}
    </View>
  );
}
