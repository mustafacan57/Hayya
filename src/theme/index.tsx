import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { ThemePref } from '../state/settings';

export interface Palette {
  dark: boolean;
  bg: string;
  card: string;
  ink: string;
  muted: string;
  line: string;
  gold: string;
  goldBright: string;
  green: string;
  greenDark: string;
  greenSoft: string;
  greenLight: string;
  red: string;
  redSoft: string;
  ice: string;
  iceDeep: string;
  flame: string;
  hero: string;
  heroInk: string;
  heroMuted: string;
}

export const LIGHT: Palette = {
  dark: false,
  bg: '#FBF7EF',
  card: '#FFFFFF',
  ink: '#14213D',
  muted: '#5B6478',
  line: '#E8E1D3',
  gold: '#9A6A0A',
  goldBright: '#E9B949',
  green: '#2E9E62',
  greenDark: '#1C6B41',
  greenSoft: '#E3F3E9',
  greenLight: '#7CC59B',
  red: '#B4463A',
  redSoft: '#FBE4E4',
  ice: '#9CC9EC',
  iceDeep: '#2C6FA8',
  flame: '#F08C1A',
  hero: '#14213D',
  heroInk: '#F7F1E3',
  heroMuted: '#D9DEEA',
};

export const DARK: Palette = {
  ...LIGHT,
  dark: true,
  bg: '#0F1830',
  card: '#18233F',
  ink: '#F4EFE4',
  muted: '#A9B3C7',
  line: '#2A3656',
  gold: '#E9B949',
  greenSoft: '#1E3A31',
  redSoft: '#3D2430',
  hero: '#18233F',
};

export const FONT = {
  regular: 'PlusJakartaSans_400Regular',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  black: 'PlusJakartaSans_800ExtraBold',
};

const ThemeCtx = createContext<Palette>(LIGHT);

export function ThemeProvider({ pref, children }: { pref: ThemePref; children: React.ReactNode }) {
  const scheme = useColorScheme();
  const dark = pref === 'dark' || (pref === 'system' && scheme === 'dark');
  return <ThemeCtx.Provider value={dark ? DARK : LIGHT}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
