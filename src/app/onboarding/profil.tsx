import { router } from 'expo-router';
import React, { useState } from 'react';
import { TextInput } from 'react-native';
import { Steps } from '../../components/Steps';
import { Button, Screen, Segmented, Title, Txt } from '../../components/ui';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../../theme';

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

/** O4: Takma ad, kullanıcı adı; cinsiyet isteğe bağlı ve atlanabilir. */
export default function ProfileStep() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [nickname, setNickname] = useState(settings.profile.nickname);
  const [username, setUsername] = useState(settings.profile.username);
  const [gender, setGender] = useState<'female' | 'male' | 'skip'>(settings.profile.gender ?? 'skip');
  const userOk = username === '' || USERNAME_RE.test(username);
  const input = { minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 14, color: t.ink, fontSize: 16 } as const;

  return (
    <Screen>
      <Steps step={4} />
      <Title>Seni nasıl çağıralım?</Title>
      <Txt weight="bold">Takma ad</Txt>
      <TextInput value={nickname} onChangeText={setNickname} placeholder="örn. Can" placeholderTextColor={t.muted} maxLength={24} style={input} accessibilityLabel="Takma ad" />
      <Txt weight="bold">Kullanıcı adı</Txt>
      <TextInput
        value={username}
        onChangeText={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))}
        placeholder="örn. can_57"
        placeholderTextColor={t.muted}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        style={input}
        accessibilityLabel="Kullanıcı adı"
      />
      <Txt size={12} color={userOk ? t.muted : t.red}>3–20 karakter; küçük harf, rakam, alt çizgi ve nokta. Arkadaşların seni bununla bulur.</Txt>
      <Txt weight="bold">Cinsiyet (isteğe bağlı)</Txt>
      <Segmented
        options={[
          { value: 'skip', label: 'Belirtmeyeyim' },
          { value: 'female', label: 'Kadın' },
          { value: 'male', label: 'Erkek' },
        ]}
        value={gender}
        onChange={setGender}
      />
      <Txt size={12} muted>Yalnızca metinleri sana göre ayarlamak için. Kimseyle paylaşılmaz.</Txt>
      <Button
        label="Devam"
        disabled={!nickname.trim() || !userOk}
        onPress={async () => {
          await updateSettings({ profile: { nickname: nickname.trim(), username, gender: gender === 'skip' ? null : gender } });
          router.push('/onboarding/hesap');
        }}
      />
    </Screen>
  );
}
