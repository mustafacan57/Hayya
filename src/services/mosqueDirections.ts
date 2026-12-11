import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import { Coords, MapPlatform, mosqueFallbackUrl, mosqueSearchUrl } from '../domain/mosqueMaps';

/**
 * Konum izni varsa (ya da şimdi verilirse) haritayı kişinin konumunda "cami" aramasıyla açar;
 * harita uygulaması en yakın camiyi gösterir ve yol tarifi tek dokunuştur. Konum uygulamada saklanmaz.
 */
export async function openNearestMosque(): Promise<void> {
  let at: Coords | null = null;
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.granted) {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
      const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      at = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    }
  } catch {
    at = null;
  }
  const platform: MapPlatform = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
  const url = mosqueSearchUrl(platform, at);
  try {
    await Linking.openURL(url);
  } catch {
    await Linking.openURL(mosqueFallbackUrl(at));
  }
}
