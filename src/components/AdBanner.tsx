import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { bannerUnitId, gma, initAds } from '../services/ads';
import { isPremiumCached } from '../services/purchases';
import { Txt } from './ui';

/**
 * Tek reklam alanı: yalnızca yarışma sonuç ekranında. Premium'da, web'de ve Expo Go'da görünmez.
 * Namaz takibiyle ilgili ekranlarda kullanılmaz.
 */
export function ResultAdBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!gma() || (await isPremiumCached())) return;
      if (await initAds()) alive && setShow(true);
    })();
    return () => {
      alive = false;
    };
  }, []);
  const g = gma();
  const id = bannerUnitId();
  if (!show || !g || !id) return null;
  const { BannerAd, BannerAdSize } = g;
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Txt size={11} muted>Reklam</Txt>
      <BannerAd unitId={id} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} requestOptions={{ requestNonPersonalizedAdsOnly: true }} />
    </View>
  );
}
