import { Amiri_700Bold } from '@expo-google-fonts/amiri';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import { AnimatedSplash, useSplashReady } from '../components/AnimatedSplash';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '../components/Toast';
import { AppProvider, useApp } from '../state/AppContext';
import { DISPLAY, ThemeProvider, useTheme } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 180 });

function Inner() {
  const t = useTheme();
  const { loading } = useApp();
  // Açılış animasyonu veriler yüklenince ve en kısa süre dolunca kendiliğinden kapanır
  useSplashReady(!loading);
  if (loading) return null;
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.bg },
          headerTintColor: t.ink,
          headerTitleStyle: { fontFamily: DISPLAY, fontSize: 21 },
          animation: 'slide_from_right',
          animationDuration: 280,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.bg },
          headerBackTitle: 'Geri',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="kible" options={{ title: 'Kıble', presentation: 'modal' }} />
        <Stack.Screen name="mazeret" options={{ title: 'Mazeret modu', presentation: 'modal' }} />
        <Stack.Screen name="istatistik" options={{ title: 'İstatistikler' }} />
        <Stack.Screen name="seri" options={{ title: 'Seri ve dondurucu' }} />
        <Stack.Screen name="dini-gunler" options={{ title: 'Dini günler' }} />
        <Stack.Screen name="tesbihat" options={{ headerShown: false, contentStyle: { backgroundColor: '#07291F' } }} />
        <Stack.Screen name="zikirmatik" options={{ title: 'Zikirmatik' }} />
        <Stack.Screen name="rapor" options={{ title: 'Raporlar' }} />
        <Stack.Screen name="yarisma-oyna" options={{ title: 'Yarışma', headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="arkadas-ekle" options={{ title: 'Arkadaş ekle', presentation: 'modal' }} />
        <Stack.Screen name="ortak-seri" options={{ title: 'Ortak seri' }} />
        <Stack.Screen name="yeni-ortak-seri" options={{ title: 'Yeni ortak seri', presentation: 'modal' }} />
        <Stack.Screen name="davet/[code]" options={{ title: 'Davet', presentation: 'modal' }} />
        <Stack.Screen name="seccade-kanit" options={{ title: 'Seccade kanıtı', presentation: 'fullScreenModal' }} />
        <Stack.Screen name="cami-checkin" options={{ title: 'Cami check-in', presentation: 'modal' }} />
        <Stack.Screen name="rozetler" options={{ title: 'Rozetler' }} />
        <Stack.Screen name="market" options={{ title: 'Market' }} />
        <Stack.Screen name="seffaflik" options={{ title: 'Şeffaflık' }} />
        <Stack.Screen name="premium" options={{ title: 'Premium', presentation: 'modal' }} />
        <Stack.Screen name="ayarlar/index" options={{ title: 'Ayarlar' }} />
        <Stack.Screen name="ayarlar/konum" options={{ title: 'Konum' }} />
        <Stack.Screen name="ayarlar/bildirimler" options={{ title: 'Bildirimler' }} />
        <Stack.Screen name="ayarlar/alarm" options={{ title: 'Sabah alarmı' }} />
        <Stack.Screen name="ayarlar/gizlilik" options={{ title: 'Gizlilik' }} />
        <Stack.Screen name="ayarlar/hesap" options={{ title: 'Hesap' }} />
        <Stack.Screen name="ayarlar/yasal" options={{ title: 'Yasal metinler' }} />
      </Stack>
    </>
  );
}

function Themed() {
  const { settings } = useApp();
  return (
    <ThemeProvider pref={settings.theme}>
      <ToastProvider>
        <Inner />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Amiri_700Bold,
  });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AnimatedSplash>
        {fontsLoaded ? (
          <SafeAreaProvider>
            <AppProvider>
              <Themed />
            </AppProvider>
          </SafeAreaProvider>
        ) : null}
      </AnimatedSplash>
    </GestureHandlerRootView>
  );
}
