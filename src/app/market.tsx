import React, { useState } from 'react';
import { Card, Screen, Txt, Button } from '../components/ui';
import { MAX_FREEZES } from '../domain/streak';
import { XP } from '../domain/xp';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

/** P3: Market. Ödüllü reklam 6. aşamada (AdMob + sunucu doğrulaması). */
export default function Market() {
  const t = useTheme();
  const { snapshot: s, buyFreeze } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const owned = s?.streakState.freezesOwned ?? 0;
  const xp = s?.xp ?? 0;
  return (
    <Screen edges={['bottom']}>
      <Card tone="ice">
        <Txt weight="black" size={17}>Seri dondurucu</Txt>
        <Txt>Envanter: {owned}/{MAX_FREEZES} · Bakiyen: {xp} XP</Txt>
        <Button
          label={`${XP.freezeCost} XP ile al`}
          variant="ice"
          loading={busy}
          disabled={owned >= MAX_FREEZES || xp < XP.freezeCost}
          onPress={async () => {
            setBusy(true);
            const r = await buyFreeze();
            setBusy(false);
            setMsg(r.ok ? 'Dondurucu envanterine eklendi.' : r.reason ?? 'Alınamadı.');
          }}
        />
        <Button label="Reklam izle, +1 (yakında, isteğe bağlı)" variant="secondary" disabled />
        {msg ? <Txt size={14} color={t.iceDeep} weight="bold">{msg}</Txt> : null}
      </Card>
      <Card>
        <Txt weight="black">Miraç kıyafetleri</Txt>
        <Txt muted>Yakında. Seccadenin kendisine dokunmayan, saygılı kozmetikler (takke renkleri, terlik desenleri).</Txt>
      </Card>
    </Screen>
  );
}
