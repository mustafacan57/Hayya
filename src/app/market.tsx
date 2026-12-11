import { router } from 'expo-router';
import React, { useState } from 'react';
import { Card, Note, Screen, Txt, Button } from '../components/ui';
import { kvGet } from '../data/db';
import { dateKey } from '../domain/time';
import { MAX_FREEZES } from '../domain/streak';
import { XP } from '../domain/xp';
import { adsAvailable, showRewarded } from '../services/ads';
import { isPremiumCached } from '../services/purchases';
import { ensureSession, serverEnabled } from '../services/supabase';
import { AD_DAILY_LIMIT, useApp } from '../state/AppContext';
import { useFocusData, useMountTime } from '../state/useAsync';
import { useTheme } from '../theme';

/** P3: Market. Dondurucu XP ile ya da isteğe bağlı ödüllü reklamla. */
export default function Market() {
  const t = useTheme();
  const { snapshot: s, buyFreeze, adReward } = useApp();
  const mountTime = useMountTime();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const owned = s?.streakState.freezesOwned ?? 0;
  const xp = s?.xp ?? 0;
  const today = dateKey(s?.now ?? mountTime);
  const { data, reload } = useFocusData(async () => {
    const [freeze, xpAds, premium] = await Promise.all([
      kvGet<number>(`adCount:${today}:freeze`, 0),
      kvGet<number>(`adCount:${today}:xp`, 0),
      isPremiumCached(),
    ]);
    return { freeze, xpAds, premium };
  }, [today]);

  const watch = async (kind: 'freeze' | 'xp') => {
    setBusy(kind);
    setMsg(null);
    try {
      const uid = serverEnabled ? await ensureSession().catch(() => null) : null;
      const outcome = await showRewarded(kind, uid);
      if (outcome === 'earned') {
        const r = await adReward(kind);
        setMsg(r.ok ? (kind === 'freeze' ? 'Dondurucu envanterine eklendi.' : `+${XP.adReward} XP eklendi.`) : r.reason ?? 'Eklenemedi.');
      } else if (outcome === 'closed') setMsg('Reklam bitmeden kapandı; ödül verilmedi.');
      else if (outcome === 'unavailable') setMsg('Reklamlar bu sürümde kapalı.');
      else setMsg('Şu an reklam bulunamadı. Biraz sonra tekrar dene.');
    } finally {
      setBusy(null);
      reload();
    }
  };

  const freezeLeft = AD_DAILY_LIMIT.freeze - (data?.freeze ?? 0);
  const xpLeft = AD_DAILY_LIMIT.xp - (data?.xpAds ?? 0);
  const ads = adsAvailable();

  return (
    <Screen edges={['bottom']}>
      <Card tone="ice">
        <Txt weight="black" size={17}>Seri dondurucu</Txt>
        <Txt>Envanter: {owned}/{MAX_FREEZES} · Bakiyen: {xp} XP</Txt>
        <Button
          label={`${XP.freezeCost} XP ile al`}
          variant="ice"
          loading={busy === 'buy'}
          disabled={owned >= MAX_FREEZES || xp < XP.freezeCost || !!busy}
          onPress={async () => {
            setBusy('buy');
            const r = await buyFreeze();
            setBusy(null);
            setMsg(r.ok ? 'Dondurucu envanterine eklendi.' : r.reason ?? 'Alınamadı.');
          }}
        />
        <Button
          label={freezeLeft > 0 ? 'Reklam izle, +1 dondurucu (günde 1)' : 'Bugünkü reklam hakkı kullanıldı'}
          variant="secondary"
          loading={busy === 'freeze'}
          disabled={!ads || freezeLeft <= 0 || owned >= MAX_FREEZES || !!busy}
          onPress={() => watch('freeze')}
        />
        {msg ? <Txt size={14} color={t.iceDeep} weight="bold">{msg}</Txt> : null}
      </Card>
      <Card>
        <Txt weight="black" size={17}>Ödüllü reklam</Txt>
        <Txt muted>İstersen kısa bir reklam izleyip {XP.adReward} XP kazanabilirsin (günde {AD_DAILY_LIMIT.xp} kez). Reklam XP'si Namaz Yıldızları puanına sayılmaz.</Txt>
        <Button
          label={xpLeft > 0 ? `Reklam izle, +${XP.adReward} XP (${xpLeft} hak)` : 'Bugünkü hakların bitti'}
          variant="secondary"
          loading={busy === 'xp'}
          disabled={!ads || xpLeft <= 0 || !!busy}
          onPress={() => watch('xp')}
        />
        {!ads ? <Txt size={13} muted>Reklamlar uygulamanın mağaza sürümünde açılır (bu sürümde kapalı).</Txt> : null}
      </Card>
      <Card>
        <Txt weight="black">Premium</Txt>
        <Txt muted>{data?.premium ? 'Premium üyesin: her ay 2 dondurucu hesabına eklenir.' : 'Reklamsız kullanım ve her ay 2 dondurucu.'}</Txt>
        <Button small variant="gold" label={data?.premium ? 'Premium ayrıntıları' : 'Premium\'a bak'} onPress={() => router.push('/premium')} />
      </Card>
      <Card>
        <Txt weight="black">Miraç kıyafetleri</Txt>
        <Txt muted>Yakında. Seccadenin kendisine dokunmayan, saygılı kozmetikler (takke renkleri, terlik desenleri).</Txt>
      </Card>
      <Note>Reklamlar kişiselleştirilmez ve yalnızca bu ekranda ve yarışma sonucunda gösterilir; namaz takibi ekranlarında reklam yoktur. Ödülü sunucu doğrular.</Note>
    </Screen>
  );
}
