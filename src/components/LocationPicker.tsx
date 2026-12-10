import * as Location from 'expo-location';
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { CITIES } from '../content/cities';
import { Place } from '../data/prayerTimes';
import { useTheme } from '../theme';
import { Button, Txt } from './ui';

const norm = (s: string) => s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

/** O2 / Ayarlar: konum izni ya da elle il seçimi. Hassas koordinat yalnızca cihazda tutulur. */
export function LocationPicker({ value, onPick }: { value: Place | null; onPick: (p: Place) => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const list = useMemo(() => {
    const n = norm(q.trim());
    return (n ? CITIES.filter((c) => norm(c.name).includes(n)) : CITIES).slice(0, n ? 20 : 81);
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
      {value ? <Txt size={13} muted>Seçili: {value.label}</Txt> : null}
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="İl ara (örn. Konya)"
        placeholderTextColor={t.muted}
        accessibilityLabel="İl ara"
        style={{ minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 14, color: t.ink, fontSize: 16 }}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {list.map((c) => {
          const on = value?.source === 'city' && value.label === c.name;
          return (
            <Pressable
              key={c.name}
              onPress={() => onPick({ lat: c.lat, lng: c.lng, label: c.name, source: 'city' })}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? t.green : t.card, borderWidth: 1, borderColor: on ? t.green : t.line }}
            >
              <Txt weight="bold" size={14} color={on ? '#FFFFFF' : t.ink}>{c.name}</Txt>
            </Pressable>
          );
        })}
      </View>
      <Txt size={12} muted>İl merkezleri yaklaşık koordinatla hesaplanır. İlçe düzeyinde doğruluk için konum iznini kullan.</Txt>
    </View>
  );
}
