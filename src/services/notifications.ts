import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { PlannedNotification } from '../domain/notificationPlan';

const CHANNEL = 'vakit';
const ALARM_CHANNEL = 'sabah-alarmi';
export const ALARM_SOUND = 'sabah_alarm.wav';

export interface AlarmNotification {
  id: string;
  at: number;
  title: string;
  body: string;
  day: string;
}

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
  await Notifications.setNotificationChannelAsync('sosyal', {
    name: 'Arkadaşlar ve ortak seri',
    // eslint-disable-next-line import/namespace -- enum, tip dosyasından yeniden dışa aktarılıyor
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#E9B949',
  });
  await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
    name: 'Sabah alarmı',
    // eslint-disable-next-line import/namespace -- enum, tip dosyasından yeniden dışa aktarılıyor
    importance: Notifications.AndroidImportance.MAX,
    sound: ALARM_SOUND,
    vibrationPattern: [0, 600, 400, 600, 400, 600],
    // eslint-disable-next-line import/namespace -- enum, tip dosyasından yeniden dışa aktarılıyor
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    // eslint-disable-next-line import/namespace -- enum, tip dosyasından yeniden dışa aktarılıyor
    audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
    lightColor: '#E7BE55',
  });
}

/**
 * Dürtme bildirimleri için Expo push token'ı sunucuya kaydeder.
 * EAS proje kimliği (app.json > extra.eas.projectId) yoksa sessizce atlar; 7. aşamada EAS kurulunca çalışır.
 */
export async function registerPushToken(): Promise<void> {
  const { supabase, ensureSession } = await import('./supabase');
  if (!supabase || Platform.OS === 'web') return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  const uid = await ensureSession();
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await supabase.from('push_tokens').upsert({ user_id: uid, expo_token: token, platform: Platform.OS, updated_at: new Date().toISOString() });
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
export async function scheduleAll(items: PlannedNotification[], alarms: AlarmNotification[] = []): Promise<number> {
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
  for (const a of alarms) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: a.id,
        content: { title: a.title, body: a.body, sound: ALARM_SOUND, interruptionLevel: 'timeSensitive', data: { kind: 'alarm', day: a.day, prayer: 'fajr' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.at, channelId: ALARM_CHANNEL },
      });
      n++;
    } catch {
      // diğer alarmlara devam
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

/** Alarm ayarında "Sesi dinle": 3 sn sonra alarm sesiyle örnek. */
export async function previewAlarm(): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Sabah namazı vakti', body: 'Haydi namaza. Alarm sesi böyle çalacak.', sound: ALARM_SOUND, interruptionLevel: 'timeSensitive' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: ALARM_CHANNEL },
  });
}

/** Hemen gösterilen bildirim (ör. zikir kupası). Web'de ya da izin yoksa sessizce geçer. */
export async function notifyNow(title: string, body: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
  } catch {
    // izin yok ya da desteklenmiyor
  }
}
