import { router } from 'expo-router';
import React from 'react';
import { LocationPicker } from '../../components/LocationPicker';
import { Screen, Txt } from '../../components/ui';
import { useApp } from '../../state/AppContext';

export default function LocationSettings() {
  const { settings, updateSettings } = useApp();
  return (
    <Screen edges={['bottom']}>
      <Txt muted>Konum değişince vakitler ve bildirimler yeniden hesaplanır.</Txt>
      <LocationPicker
        value={settings.place}
        onPick={async (p) => {
          await updateSettings({ place: p });
          router.back();
        }}
      />
    </Screen>
  );
}
