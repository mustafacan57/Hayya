import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Platform } from 'react-native';
import { TabIcon } from '../../components/icons';
import { useApp } from '../../state/AppContext';
import { FONT, useTheme } from '../../theme';

export default function TabsLayout() {
  const t = useTheme();
  const { settings } = useApp();
  if (!settings.onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Sekmeler arası yumuşak geçiş (opaklık; GPU dostu)
        animation: 'fade',
        tabBarActiveTintColor: t.dark ? '#8FD9B0' : t.green,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line, elevation: 0, ...(Platform.OS === 'web' ? { height: 68, paddingTop: 4, paddingBottom: 6 } : null) },
        tabBarLabelStyle: { fontFamily: FONT.extrabold, fontSize: 11, lineHeight: 14 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Bugün', tabBarIcon: ({ color }) => <TabIcon name="today" color={String(color)} /> }} />
      <Tabs.Screen name="takvim" options={{ title: 'Takvim', tabBarIcon: ({ color }) => <TabIcon name="calendar" color={String(color)} /> }} />
      <Tabs.Screen name="yarisma" options={{ title: 'Yarışma', tabBarIcon: ({ color }) => <TabIcon name="quiz" color={String(color)} /> }} />
      <Tabs.Screen name="arkadaslar" options={{ title: 'Arkadaşlar', tabBarIcon: ({ color }) => <TabIcon name="friends" color={String(color)} /> }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: ({ color }) => <TabIcon name="profile" color={String(color)} /> }} />
    </Tabs>
  );
}
