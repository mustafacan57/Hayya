import { router } from 'expo-router';
import Constants from 'expo-constants';
import React from 'react';
import { Card, ListRow, Screen, Segmented, Txt } from '../../components/ui';
import { DIYANET_METHOD } from '../../domain/aladhan';
import { ThemePref } from '../../state/settings';
import { useApp } from '../../state/AppContext';

/** S1: Ayarlar. */
export default function SettingsScreen() {
  const { settings, updateSettings } = useApp();
  return (
    <Screen edges={['bottom']}>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow title="Konum" subtitle={settings.place?.label ?? 'Seçilmedi'} onPress={() => router.push('/ayarlar/konum')} />
        <ListRow title="Hesaplama yöntemi" subtitle={`Diyanet İşleri Başkanlığı (Aladhan yöntem ${DIYANET_METHOD})`} />
        <ListRow title="Bildirimler" subtitle={settings.notifications.enabled ? 'Açık' : 'Kapalı'} onPress={() => router.push('/ayarlar/bildirimler')} />
        <ListRow title="Sabah alarmı" subtitle={settings.fajrAlarm.enabled ? `${settings.fajrAlarm.time}${settings.fajrAlarm.follow ? ' · vakitle kayar' : ''}` : 'Kapalı'} onPress={() => router.push('/ayarlar/alarm')} />
        <ListRow title="Hesap" subtitle="Misafir hesap, e-posta bağlama" onPress={() => router.push('/ayarlar/hesap')} />
        <ListRow title="Gizlilik" subtitle="İstatistikler, sıralama, verilerim" onPress={() => router.push('/ayarlar/gizlilik')} />
        <ListRow title="Yasal metinler" subtitle="KVKK aydınlatma, açık rıza, kullanım şartları" onPress={() => router.push('/ayarlar/yasal')} />
      </Card>
      <Txt weight="black">Tema</Txt>
      <Segmented<ThemePref>
        options={[
          { value: 'system', label: 'Sistem' },
          { value: 'light', label: 'Açık' },
          { value: 'dark', label: 'Koyu' },
        ]}
        value={settings.theme}
        onChange={(v) => updateSettings({ theme: v })}
      />
      <Txt weight="black">Dil</Txt>
      <Txt muted>Türkçe (İngilizce ve Arapça sonraki sürümlerde)</Txt>
      <Txt size={12} muted center>Hayya {Constants.expoConfig?.version ?? ''}</Txt>
    </Screen>
  );
}
