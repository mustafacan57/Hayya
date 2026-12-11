import * as Location from 'expo-location';
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SHEET_IN } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CITIES } from '../content/cities';
import { Place } from '../data/prayerTimes';
import { useTheme } from '../theme';
import { CheckIcon } from './icons';
import { Button, Txt } from './ui';

const norm = (s: string) => s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

/** O2 / Ayarlar: konum izni ya da elle il seçimi. Hassas koordinat yalnızca cihazda tutulur. */
export function LocationPicker({ value, onPick }: { value: Place | null; onPick: (p: Place) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const list = useMemo(() => {
    const n = norm(q.trim());
    return n ? CITIES.filter((c) => norm(c.name).includes(n)) : CITIES;
  }, [q]);

  const useGps = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setMsg('Konum izni verilmedi. Listeden ilini seçebilirsin.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      let label = 'Bulunduğun konum';
      try {
        const [a] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        if (a) label = [a.subregion ?? a.district, a.region ?? a.city].filter(Boolean).join(', ') || label;
      } catch {
        // adres bulunamazsa genel etiket kalsın
      }
      onPick({ lat: pos.coords.latitude, lng: pos.coords.longitude, label, source: 'gps' });
    } catch {
      setMsg('Konum alınamadı. Listeden ilini seçebilirsin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Button label="Konumumu kullan" onPress={useGps} loading={busy} />
      {msg ? <Txt size={13} color={t.red}>{msg}</Txt> : null}
      <Txt size={13} weight="bold" muted>ya da listeden ilini seç</Txt>
      <Pressable
        onPress={() => { setQ(''); setOpen(true); }}
        accessibilityRole="button"
        accessibilityLabel="İl seç"
        style={({ pressed }) => ({ minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: pressed || open ? t.green : t.line, backgroundColor: t.card, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })}
      >
        <Txt size={16} weight={value ? 'extrabold' : 'regular'} color={value ? t.ink : t.muted}>{value ? value.label : 'İl seç'}</Txt>
        <Txt size={18} weight="black" color={t.muted}>⌄</Txt>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(6,28,21,0.45)' }} onPress={() => setOpen(false)} accessibilityLabel="Kapat" />
        <Animated.View entering={SHEET_IN} style={{ height: '72%', backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 12, paddingHorizontal: 20, paddingBottom: 12 + insets.bottom, gap: 12 }}>
          <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: t.line }} />
          <Txt size={22} weight="black">İlini seç</Txt>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="İl ara (örn. Konya)"
            placeholderTextColor={t.muted}
            accessibilityLabel="İl ara"
            style={{ minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 14, color: t.ink, fontSize: 16 }}
          />
          <FlatList
            data={list}
            keyExtractor={(c) => c.name}
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
            ListEmptyComponent={<Txt muted>Bu adla bir il bulunamadı.</Txt>}
            renderItem={({ item: c }) => {
              const on = value?.source === 'city' && value.label === c.name;
              return (
                <Pressable
                  onPress={() => { onPick({ lat: c.lat, lng: c.lng, label: c.name, source: 'city' }); setOpen(false); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={({ pressed }) => ({ minHeight: 50, paddingHorizontal: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: on ? t.green : pressed ? t.card : 'transparent' })}
                >
                  <Txt size={16} weight={on ? 'extrabold' : 'bold'} color={on ? '#FFFFFF' : t.ink}>{c.name}</Txt>
                  {on ? <CheckIcon size={20} /> : null}
                </Pressable>
              );
            }}
          />
        </Animated.View>
      </Modal>
      <Txt size={12} muted>İl merkezleri yaklaşık koordinatla hesaplanır. İlçe düzeyinde doğruluk için konum iznini kullan.</Txt>
    </View>
  );
}
