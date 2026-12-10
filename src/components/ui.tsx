import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FONT, useTheme } from '../theme';

type Weight = keyof typeof FONT;

export function Txt({
  size = 15,
  weight = 'regular',
  color,
  muted,
  style,
  center,
  ...rest
}: TextProps & { size?: number; weight?: Weight; color?: string; muted?: boolean; center?: boolean }) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[{ fontFamily: FONT[weight], fontSize: size, color: color ?? (muted ? t.muted : t.ink), lineHeight: Math.round(size * 1.35) }, center && { textAlign: 'center' }, style]}
    />
  );
}

export function Title({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Txt size={26} weight="black" style={[{ letterSpacing: -0.5 }, style]} accessibilityRole="header">
      {children}
    </Txt>
  );
}

export function Screen({ children, scroll = true, padded = true, edges }: { children: React.ReactNode; scroll?: boolean; padded?: boolean; edges?: ('top' | 'bottom')[] }) {
  const t = useTheme();
  const inner = <View style={[padded && { padding: 20, paddingBottom: 32 }, { gap: 16 }]}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={edges ?? ['top']}>
      {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">{inner}</ScrollView> : <View style={{ flex: 1 }}>{inner}</View>}
    </SafeAreaView>
  );
}

export function Card({ children, style, tone }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'green' | 'hero' | 'ice' | 'plain' }) {
  const t = useTheme();
  const bg = tone === 'green' ? t.greenSoft : tone === 'hero' ? t.hero : tone === 'ice' ? (t.dark ? '#1A2C46' : '#EAF3FB') : t.card;
  return <View style={[{ backgroundColor: bg, borderRadius: 20, padding: 16, borderWidth: tone === 'hero' ? 0 : 1, borderColor: t.line, gap: 10 }, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
  small,
  ...rest
}: Omit<PressableProps, 'style'> & { label: string; variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'ice' | 'gold'; loading?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const t = useTheme();
  const map = {
    primary: { bg: t.green, fg: '#FFFFFF', border: 'transparent', shadow: t.greenDark },
    secondary: { bg: t.card, fg: t.ink, border: t.line, shadow: 'transparent' },
    ghost: { bg: 'transparent', fg: t.muted, border: t.line, shadow: 'transparent' },
    danger: { bg: 'transparent', fg: t.red, border: t.red, shadow: 'transparent' },
    ice: { bg: t.iceDeep, fg: '#FFFFFF', border: 'transparent', shadow: '#1D4E78' },
    gold: { bg: t.goldBright, fg: '#14213D', border: 'transparent', shadow: '#B8831E' },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: small ? 40 : 50,
          paddingHorizontal: small ? 14 : 18,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: off && variant !== 'ghost' && variant !== 'secondary' ? t.line : map.bg,
          borderWidth: map.border === 'transparent' ? 0 : 1.5,
          borderColor: map.border,
          borderBottomWidth: map.shadow !== 'transparent' && !off ? (pressed ? 0 : 3) : map.border === 'transparent' ? 0 : 1.5,
          borderBottomColor: map.shadow !== 'transparent' ? map.shadow : map.border,
          transform: [{ translateY: pressed && map.shadow !== 'transparent' ? 2 : 0 }],
          opacity: pressed ? 0.9 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={map.fg} /> : <Txt weight="black" size={small ? 14 : 16} color={off && variant !== 'ghost' && variant !== 'secondary' ? t.muted : map.fg}>{label}</Txt>}
    </Pressable>
  );
}

export function ProgressBar({ value, color, height = 10 }: { value: number; color?: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: 999, backgroundColor: t.line, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={{ height: '100%', width: `${Math.max(0, Math.min(1, value)) * 100}%`, backgroundColor: color ?? t.green, borderRadius: 999 }} />
    </View>
  );
}

export function Pill({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: t.card, borderWidth: 1, borderColor: t.line }, style]}>{children}</View>;
}

export function ListRow({ title, subtitle, right, onPress }: { title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10, gap: 12, opacity: pressed ? 0.7 : 1, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line })}>
      <View style={{ flex: 1 }}>
        <Txt weight="bold" size={16}>{title}</Txt>
        {subtitle ? <Txt size={13} muted>{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress ? <Txt size={20} muted>›</Txt> : null)}
    </Pressable>
  );
}

export function ToggleRow({ title, subtitle, value, onChange }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return <ListRow title={title} subtitle={subtitle} right={<Switch value={value} onValueChange={onChange} trackColor={{ true: t.green, false: t.line }} thumbColor="#FFFFFF" accessibilityLabel={title} />} />;
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.line, borderRadius: 14, padding: 4, gap: 4 }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.card : 'transparent' }}>
            <Txt weight={on ? 'black' : 'bold'} size={14} muted={!on}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <Txt size={12} muted center>{children}</Txt>;
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt weight="black" size={17}>{title}</Txt>
        {right}
      </View>
      {children}
    </View>
  );
}
