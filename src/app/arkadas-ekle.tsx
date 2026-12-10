import React, { useState } from 'react';
import { Share, TextInput } from 'react-native';
import { Button, Card, Screen, Txt } from '../components/ui';
import { kvGet, kvSet } from '../data/db';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A2: Arkadaş ekle. Arama ve davet kabulü sunucu gerektirir (5. aşama); davet linki şimdiden paylaşılabilir. */
export default function AddFriend() {
  const t = useTheme();
  const { settings } = useApp();
  const [q, setQ] = useState('');
  const { data: code } = useFocusData(async () => {
    let c = await kvGet<string | null>('inviteCode', null);
    if (!c) {
      c = Array.from({ length: 8 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
      await kvSet('inviteCode', c);
    }
    return c;
  }, []);
  const link = code ? `hayya://davet/${code}` : '';

  return (
    <Screen edges={['bottom']}>
      <Txt weight="bold">Kullanıcı adıyla ara</Txt>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="örn. zeynep.k"
        placeholderTextColor={t.muted}
        autoCapitalize="none"
        style={{ minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 14, color: t.ink, fontSize: 16 }}
      />
      <Txt size={13} muted>Arama, hesap bağlandıktan sonra çalışacak (5. aşama).</Txt>
      <Card>
        <Txt weight="black">Davet linkin</Txt>
        <Txt selectable>{link}</Txt>
        <Button
          label="Davet linkini paylaş"
          onPress={() =>
            Share.share({
              message: `${settings.profile.nickname || 'Bir arkadaşın'} seni Hayya'ya çağırıyor! Birlikte namaz serisi tutalım: ${link}`,
            })
          }
        />
        <Txt size={12} muted>Linkle gelen arkadaşın onboarding sonunda sana otomatik istek gönderecek. QR kod da sonraki sürümde.</Txt>
      </Card>
    </Screen>
  );
}
