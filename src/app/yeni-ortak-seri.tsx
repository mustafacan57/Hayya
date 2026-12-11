import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { CheckIcon } from '../components/icons';
import { Button, Card, Note, Screen, Txt } from '../components/ui';
import * as social from '../services/social';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

const MAX_OTHERS = 4; // sen + 4 = 5 kişi

/** A4: Yeni ortak seri: ad ve 1–4 arkadaş seç. Davet edilenler katılmak için ayrıca onay verir. */
export default function NewGroup() {
  const t = useTheme();
  const { snapshot: s, settings } = useApp();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const day = s?.day.date ?? '';
  const { data } = useFocusData(
    () => social.loadFriendsTab(day, { name: settings.profile.nickname || 'Sen', closedToday: false, doneCount: 0 }),
    [day],
  );
  const friends = (data?.friends ?? []).filter((f) => f.status === 'accepted');

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_OTHERS ? p : [...p, id]));

  const create = async () => {
    setError(null);
    try {
      await social.createGroup(name.trim(), picked);
      router.back();
    } catch (e) {
      const m = String(e);
      setError(m.includes('too_many_groups') ? 'En fazla 5 ortak seride olabilirsin.' : 'Ortak seri oluşturulamadı. Tekrar dene.');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Txt weight="bold">Grubun adı</Txt>
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={40}
        placeholder="örn. Cuma ekibi"
        placeholderTextColor={t.muted}
        accessibilityLabel="Grubun adı"
        style={{ minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 14, color: t.ink, fontSize: 16 }}
      />
      <Txt weight="bold">Arkadaşlarını seç ({picked.length}/{MAX_OTHERS})</Txt>
      <Card>
        {friends.length === 0 ? <Txt muted>Önce arkadaş eklemelisin.</Txt> : null}
        {friends.map((f) => {
          const on = picked.includes(f.id);
          return (
            <Pressable
              key={f.id}
              onPress={() => toggle(f.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: f.color, alignItems: 'center', justifyContent: 'center' }}>
                <Txt weight="black" color="#10291F">{(f.name[0] ?? '?').toLocaleUpperCase('tr-TR')}</Txt>
              </View>
              <Txt weight="extrabold" style={{ flex: 1 }}>{f.name}</Txt>
              <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: on ? t.green : t.line, backgroundColor: on ? t.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <CheckIcon size={16} /> : null}
              </View>
            </Pressable>
          );
        })}
      </Card>
      {error ? <Txt color={t.red}>{error}</Txt> : null}
      <Button label="Ortak seriyi başlat" disabled={!name.trim() || picked.length === 0} onPress={create} />
      <Note>Seçtiğin arkadaşlara davet gider; en az bir kişi katılınca seri başlar. Herkes günü kapatınca seri +1 olur.</Note>
    </Screen>
  );
}
