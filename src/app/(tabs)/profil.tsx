import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { StarIcon } from '../../components/icons';
import { Button, Card, ListRow, ProgressBar, Screen, Txt } from '../../components/ui';
import * as repo from '../../data/repo';
import { BADGES } from '../../domain/badges';
import { levelProgress } from '../../domain/levels';
import { useApp } from '../../state/AppContext';
import { Medallion } from '../../components/geo';
import { useFocusData } from '../../state/useAsync';
import { useTheme } from '../../theme';

/** P1: Profil + bağış şeffaflık kartı. */
export default function Profile() {
  const t = useTheme();
  const { snapshot: s, settings } = useApp();
  const xp = s?.xp ?? 0;
  const lv = levelProgress(xp);
  const { data } = useFocusData(async () => {
    const [earned, logs] = await Promise.all([repo.earnedBadges(), repo.allLogs()]);
    return { earned, logs };
  }, [xp]);
  const earnedList = BADGES.filter((b) => data?.earned[b.code]).sort((a, b) => (data!.earned[b.code] ?? 0) - (data!.earned[a.code] ?? 0));
  const name = settings.profile.nickname || 'Sen';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: t.goldBright, alignItems: 'center', justifyContent: 'center' }}>
          <Txt size={26} weight="black" color="#10291F">{name[0].toUpperCase()}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={22} weight="black">{name}</Txt>
          <Txt muted>{settings.profile.username ? '@' + settings.profile.username + ' · ' : ''}misafir hesap</Txt>
        </View>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt weight="black" size={17}>Seviye {lv.level} · {lv.title}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <StarIcon />
            <Txt weight="black">{xp} XP</Txt>
          </View>
        </View>
        <ProgressBar value={lv.pct} color={t.goldBright} />
        <Txt size={13} muted>Sonraki seviyeye {lv.needed - lv.into} XP</Txt>
      </Card>

      <Card>
        <Txt weight="black">Özet</Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[
            ['Seri', String(s?.streak ?? 0)],
            ['En uzun', String(Math.max(s?.streakState.longest ?? 0, s?.streak ?? 0))],
            ['Vakit', String(data?.logs.length ?? 0)],
            ['Rozet', String(earnedList.length)],
          ].map(([k, v]) => (
            <View key={k} style={{ alignItems: 'center', flex: 1 }}>
              <Txt size={22} weight="black">{v}</Txt>
              <Txt size={12} muted>{k}</Txt>
            </View>
          ))}
        </View>
        <Txt size={12} muted>Rozetlerin ve istatistiklerin varsayılan olarak yalnızca sana görünür.</Txt>
      </Card>

      {earnedList.length ? (
        <Card>
          <Txt weight="black">Son rozetler</Txt>
          {earnedList.slice(0, 3).map((b) => (
            <View key={b.code} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Medallion size={30} earned tint="#C59B27" center={t.dark ? '#0A3629' : '#0F4C3A'} />
              <Txt weight="bold">{b.name}</Txt>
            </View>
          ))}
        </Card>
      ) : null}

      <Card tone="hero">
        <Txt size={18} weight="black" color={t.heroInk}>Hayya'nın net kârının %80'i Gazze'ye</Txt>
        <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden' }}>
          <View style={{ flex: 80, backgroundColor: t.green }} />
          <View style={{ flex: 20, backgroundColor: t.goldBright }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt size={13} color={t.heroMuted}>%80 Gazze bağışı</Txt>
          <Txt size={13} color={t.heroMuted}>%20 geliştirme</Txt>
        </View>
        <Txt size={14} color={t.heroMuted}>
          Reklam ve premium gelirinden giderler ve vergiler düşüldükten sonra kalan net kârın %80'i her ay yetkili bir yardım kuruluşu aracılığıyla bağışlanır. Dekontlar, makbuzlar ve saha raporları burada yayınlanır.
        </Txt>
        <Button label="Şeffaflık raporları" variant="gold" onPress={() => router.push('/seffaflik')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <ListRow title="Rozetler" subtitle={`${earnedList.length}/${BADGES.length - BADGES.filter((b) => b.secret).length}+ kazanıldı`} onPress={() => router.push('/rozetler')} />
        <ListRow title="Zikirmatik" subtitle="Kaldığın yerden devam, zikir kupaları" onPress={() => router.push('/zikirmatik')} />
        <ListRow title="Market" subtitle="Seri dondurucu, ödüllü reklam" onPress={() => router.push('/market')} />
        <ListRow title="Premium" subtitle="Reklamsız, ayda 2 dondurucu" onPress={() => router.push('/premium')} />
        <ListRow title="İstatistikler" onPress={() => router.push('/istatistik')} />
        <ListRow title="Ayarlar" subtitle="Konum, tema, bildirimler, gizlilik" onPress={() => router.push('/ayarlar')} />
      </Card>
    </Screen>
  );
}
