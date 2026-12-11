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
  overlay: string;
  iceSoft: string;
}

/**
 * Hayya renk sistemi: derin zümrüt (#0F4C3A), sıcak altın (#C59B27 / #B88B28), krem/fildişi (#F7F4EC / #FAF8F3).
 * Metin renkleri zemin üzerinde en az 4.5:1 (WCAG AA), büyük başlıklar ve ikonlar en az 3:1 kontrastla seçildi.
 */
export const BRAND = {
  emerald: '#0F4C3A',
  emeraldDeep: '#0A3629',
  gold: '#C59B27',
  goldDeep: '#B88B28',
  ivory: '#F7F4EC',
  ivoryLight: '#FAF8F3',
};

export const LIGHT: Palette = {
  dark: false,
  bg: '#F7F4EC',
  card: '#FFFDF8',
  ink: '#10291F',
  muted: '#56655D',
  line: '#E6DECD',
  gold: '#8A6412',
  goldBright: '#E0B64A',
  green: '#1E7A55',
  greenDark: '#0F4C3A',
  greenSoft: '#E3EFE6',
  greenLight: '#79BC97',
  red: '#A8402F',
  redSoft: '#F8E4DF',
  ice: '#9CC9EC',
  iceDeep: '#2B6C8F',
  flame: '#E8841A',
  hero: '#0F4C3A',
  heroInk: '#F7F4EC',
  heroMuted: '#CFE0D6',
  overlay: 'rgba(6,28,21,0.55)',
  iceSoft: '#E7F1F3',
};

export const DARK: Palette = {
  ...LIGHT,
  dark: true,
  bg: '#071D16',
  card: '#0E2B22',
  ink: '#F3EEDF',
  muted: '#A5B9AE',
  line: '#21443A',
  gold: '#E0B64A',
  green: '#2A9468',
  greenDark: '#145C43',
  greenSoft: '#163C30',
  greenLight: '#5FA983',
  red: '#E07A66',
  redSoft: '#3B2520',
  iceDeep: '#3C83A8',
  hero: '#0F4C3A',
  heroMuted: '#C2D8CB',
  overlay: 'rgba(2,12,9,0.7)',
  iceSoft: '#11333B',
};

/** Boşluk ritmi (4 pt taban) ve köşe yarıçapları. */
export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const RADIUS = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };

/**
 * Hareket sistemi. Girişler ease-out (hızlı başlar, yumuşak oturur), çıkışlar daha kısa ease-in.
 * Yalnızca transform ve opacity canlandırılır; "hareketi azalt" açıkken Reanimated bunları atlar.
 */
export const MOTION = { fast: 160, base: 240, slow: 360, stagger: 40 };

export const FONT = {
  regular: 'PlusJakartaSans_400Regular',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  black: 'PlusJakartaSans_800ExtraBold',
};

/** Başlıklar için karakterli, dolgun serif (logo ile aynı aile hissi). */
export const DISPLAY = 'Amiri_700Bold';

const ThemeCtx = createContext<Palette>(LIGHT);

export function ThemeProvider({ pref, children }: { pref: ThemePref; children: React.ReactNode }) {
  const scheme = useColorScheme();
  const dark = pref === 'dark' || (pref === 'system' && scheme === 'dark');
  return <ThemeCtx.Provider value={dark ? DARK : LIGHT}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
