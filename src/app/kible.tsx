import * as Location from 'expo-location';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Card, Screen, Txt } from '../components/ui';
import { distanceToKaabaKm, qiblaBearing } from '../domain/qibla';
import { useApp } from '../state/AppContext';
import { useTheme } from '../theme';

/** B4: Kıble pusulası. Pusula yönü cihazın manyetometresinden (expo-location heading) gelir. */
export default function Qibla() {
  const t = useTheme();
  const { settings } = useApp();
  const place = settings.place;
  const [heading, setHeading] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number>(3);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) {
          setErr('Pusula için konum izni gerekiyor. Aşağıdaki açıyı bir pusulayla kullanabilirsin.');
          return;
        }
        sub = await Location.watchHeadingAsync((h) => {
          setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading);
          setAccuracy(h.accuracy);
        });
      } catch {
        setErr('Bu cihazda pusula kullanılamıyor.');
      }
    })();
    return () => sub?.remove();
  }, []);

  if (!place) return <Screen><Txt>Önce konum seç.</Txt></Screen>;
  const bearing = qiblaBearing(place.lat, place.lng);
  const km = distanceToKaabaKm(place.lat, place.lng);
  const rel = heading == null ? bearing : (bearing - heading + 360) % 360;
  const aligned = heading != null && (rel < 4 || rel > 356);
  const size = 280;
  const c = size / 2;

  return (
    <Screen edges={['bottom']}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Svg width={size} height={size}>
          <Circle cx={c} cy={c} r={c - 6} fill={t.card} stroke={aligned ? t.green : t.line} strokeWidth={aligned ? 6 : 3} />
          <G rotation={heading == null ? 0 : -heading} originX={c} originY={c}>
            {Array.from({ length: 72 }, (_, i) => {
              const a = (i * 5 * Math.PI) / 180;
              const major = i % 6 === 0;
              const r1 = c - 10;
              const r2 = r1 - (major ? 10 : 5);
              return (
                <Line key={`t${i}`} x1={c + r1 * Math.sin(a)} y1={c - r1 * Math.cos(a)} x2={c + r2 * Math.sin(a)} y2={c - r2 * Math.cos(a)} stroke={major ? t.gold : t.line} strokeWidth={major ? 2 : 1} strokeLinecap="round" />
              );
            })}
            {['K', 'D', 'G', 'B'].map((l, i) => {
              // Harfler kadranla döner ama her zaman dik okunur
              const a = (i * Math.PI) / 2;
              const r = c - 38;
              const x = c + r * Math.sin(a);
              const y = c - r * Math.cos(a);
              return (
                <SvgText key={l} x={x} y={y + 6} fill={i === 0 ? t.red : t.muted} fontSize={18} fontWeight="bold" textAnchor="middle" rotation={heading ?? 0} originX={x} originY={y}>
                  {l}
                </SvgText>
              );
            })}
          </G>
          <G rotation={rel} originX={c} originY={c}>
            <Line x1={c} y1={c} x2={c} y2={44} stroke={t.green} strokeWidth={6} strokeLinecap="round" />
            <Rect x={c - 14} y={34} width={28} height={28} fill="#1D1D1F" />
            <Rect x={c - 14} y={41} width={28} height={5} fill="#D4A53C" />
          </G>
          <Circle cx={c} cy={c} r={8} fill={t.gold} />
          <Path d={`M${c} 8 l-8 14 h16 z`} fill={t.ink} />
        </Svg>
        <Txt size={22} weight="black">{aligned ? 'Kıbleye dönüksün' : `Kıble ${Math.round(bearing)}°`}</Txt>
        <Txt muted center>Telefonu yere paralel tut ve üstteki işaret Kâbe simgesiyle hizalanana kadar dön.</Txt>
      </View>
      {err ? <Txt color={t.red}>{err}</Txt> : null}
      {accuracy < 2 && heading != null ? (
        <Card tone="ice">
          <Txt weight="bold">Pusula kalibrasyonu zayıf</Txt>
          <Txt size={14}>Telefonu havada birkaç kez 8 çizerek çevir. Metal eşyalardan ve mıknatıslı kılıflardan uzak dur.</Txt>
        </Card>
      ) : null}
      <Card>
        <Txt>Konum: {place.label}</Txt>
        <Txt>Kâbe'ye mesafe: {Math.round(km).toLocaleString('tr-TR')} km</Txt>
        <Txt>Kıble açısı (kuzeyden saat yönünde): {bearing.toFixed(1)}°</Txt>
      </Card>
    </Screen>
  );
}
