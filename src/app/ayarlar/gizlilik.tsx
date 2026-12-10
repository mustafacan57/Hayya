import { serverEnabled, supabase } from '../../services/supabase';
import React, { useState } from 'react';
import { Alert, Share } from 'react-native';
import { Button, Card, Screen, ToggleRow, Txt } from '../../components/ui';
import { kvGet } from '../../data/db';
import * as repo from '../../data/repo';
import { useApp } from '../../state/AppContext';

/** S3: Gizlilik. */
export default function Privacy() {
  const { settings, updateSettings, resetAll } = useApp();
  const deleteEverything = async () => {
    if (supabase) {
      const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
      if (error) {
        Alert.alert('Silinemedi', 'Sunucudaki verilerin silinemedi. İnternet bağlantını kontrol edip tekrar dene.');
        return;
      }
      await supabase.auth.signOut().catch(() => {});
    }
    await resetAll();
  };
  const p = settings.privacy;
  const [busy, setBusy] = useState(false);

  const exportData = async () => {
    setBusy(true);
    try {
      const [logs, excused, attempts, badges, xp, streak] = await Promise.all([
        repo.allLogs(),
        repo.excusedDays(),
        repo.allAttempts(),
        repo.earnedBadges(),
        repo.totalXp(),
        kvGet('streak', null),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        profile: settings.profile,
        place: settings.place ? { label: settings.place.label } : null,
        consents: settings.consents,
        prayer_logs: logs,
        excused_days: [...excused],
        streak,
        xp_total: xp,
        quiz_attempts: attempts,
        badges,
      };
      await Share.share({ title: 'Hayya verilerim', message: JSON.stringify(payload, null, 2) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ paddingVertical: 4 }}>
        <ToggleRow
          title="İstatistiklerimi arkadaşlarım görsün"
          subtitle="Kapalıyken yalnızca ortak serideki 'günü kapattı' bilgisi paylaşılır"
          value={p.statsVisibility === 'friends'}
          onChange={(v) => updateSettings({ privacy: { ...p, statsVisibility: v ? 'friends' : 'private' } })}
        />
        <ToggleRow title="Yarışma sıralamasına katıl" value={p.leaderboardOptIn} onChange={(v) => updateSettings({ privacy: { ...p, leaderboardOptIn: v } })} />
        <ToggleRow title="Namaz Yıldızları'na katıl" subtitle="6 aylık dönem, hediye programı (v2)" value={p.starsOptIn} onChange={(v) => updateSettings({ privacy: { ...p, starsOptIn: v } })} />
      </Card>
      <Txt muted size={13}>Mazeret sebebin hiçbir zaman sunucuya gönderilmez. Konumun saklanmaz; yalnızca cami check-in'inde bir kez kontrol edilip silinir.</Txt>
      <Button label="Verilerimi indir (JSON)" variant="secondary" loading={busy} onPress={exportData} />
      <Button
        label="Tüm verilerimi sil"
        variant="danger"
        onPress={() =>
          Alert.alert('Tüm veriler silinsin mi?', serverEnabled ? 'Namaz kayıtların, serin, XP, arkadaşlıkların ve ayarların bu telefondan ve sunucudan kalıcı olarak silinir. Bu işlem geri alınamaz.' : 'Namaz kayıtların, serin, XP ve ayarların bu telefondan kalıcı olarak silinir. Bu işlem geri alınamaz.', [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Sil', style: 'destructive', onPress: () => deleteEverything() },
          ])
        }
      />
    </Screen>
  );
}
