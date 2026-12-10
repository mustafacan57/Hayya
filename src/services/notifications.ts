import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { PlannedNotification } from '../domain/notificationPlan';

const CHANNEL = 'vakit';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Namaz vakitleri',
    // eslint-disable-next-line import/namespace -- enum, tip dosyasından yeniden dışa aktarılıyor
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#2E9E62',
  });
}

export async function hasPermission(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

export async function requestPermission(): Promise<boolean> {
  await ensureChannel();
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/**
 * Bildirimler tamamen yerel zamanlanır. Her yeniden planlamada eskiler silinip yenileri kurulur
 * (iOS en fazla 64 bekleyen bildirime izin verir; plan 48 ile sınırlı).
 */
export async function scheduleAll(items: PlannedNotification[]): Promise<number> {
  if (!(await hasPermission())) return 0;
  await ensureChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();
  let n = 0;
  for (const it of items) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: it.id,
        content: { title: it.title, body: it.body, data: { kind: it.kind, day: it.day, prayer: it.prayer ?? null } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.at, channelId: CHANNEL },
      });
      n++;
    } catch {
      // tek bir bildirim kurulamazsa diğerlerine devam
    }
  }
  return n;
}

export async function cancelAll(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Onboarding'deki önizleme: 3 sn sonra örnek bir bildirim. */
export async function sendPreview(title: string, body: string): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL },
  });
}
