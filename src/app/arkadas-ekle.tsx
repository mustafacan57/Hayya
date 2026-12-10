import React, { useState } from 'react';
import { Share, TextInput } from 'react-native';
import { Button, Card, Note, Screen, Txt } from '../components/ui';
import { kvGet, kvSet } from '../data/db';
import * as social from '../services/social';
import { serverEnabled } from '../services/supabase';
import { useApp } from '../state/AppContext';
import { useFocusData } from '../state/useAsync';
import { useTheme } from '../theme';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A2: Arkadaş ekle: kullanıcı adıyla istek ya da davet linki. */
export default function AddFriend() {
  const t = useTheme();
  const { settings } = useApp();
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const { data: code } = useFocusData(async () => {
    if (serverEnabled) return social.createInvite().catch(() => null);
    let c = await kvGet<string | null>('inviteCode', null);
    if (!c) {
      c = Array.from({ length: 8 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
      await kvSet('inviteCode', c);
    }
    return c;
  }, []);
  const link = code ? `hayya://davet/${code}` : '';

  const search = async () => {
    const name = q.trim().toLowerCase();
    if (!name) return;
    try {
      const r = await social.requestFriend(name);
      setMsg(r.ok ? `${name} kullanıcısına arkadaşlık isteği gönderildi.` : 'Bu kullanıcı adıyla kimse bulunamadı.');
    } catch {
      setMsg('İstek gönderilemedi. İnternet bağlantını kontrol et.');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Txt weight="bold">Kullanıcı adıyla ekle</Txt>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="örn. zeynep.k"
        placeholderTextColor={t.muted}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={search}
        accessibilityLabel="Kullanıcı adı"
        style={{ minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 14, color: t.ink, fontSize: 16 }}
      />
      {serverEnabled ? <Button label="İstek gönder" disabled={!q.trim()} onPress={search} /> : <Txt size={13} muted>Arama sunucu bağlantısı ayarlanınca çalışır.</Txt>}
      {msg ? <Txt>{msg}</Txt> : null}
      <Card>
        <Txt weight="black">Davet linkin</Txt>
        <Txt selectable>{link || 'Hazırlanıyor...'}</Txt>
        <Button
          label="Davet linkini paylaş"
          disabled={!link}
          onPress={() =>
            Share.share({
              message: `${settings.profile.nickname || 'Bir arkadaşın'} seni Hayya'ya çağırıyor! Birlikte namaz serisi tutalım: ${link}`,
            })
          }
        />
        <Txt size={12} muted>Linke dokunan arkadaşın onay verince doğrudan arkadaş olursunuz. Link 14 gün geçerli.</Txt>
      </Card>
      <Note>Arkadaşların yalnızca adını görür; namaz istatistiklerin gizli kalır.</Note>
    </Screen>
  );
}
