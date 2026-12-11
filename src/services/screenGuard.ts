import { usePreventScreenCapture } from 'expo-screen-capture';

/** Seccade kanıtı ve ortak seri ekranlarında ekran görüntüsünü engeller (iOS'ta kaydı bulanıklaştırır). */
export function useScreenGuard(): void {
  usePreventScreenCapture();
}
