import { NotificationPrefs } from '../domain/notificationPlan';
import { Place } from '../data/prayerTimes';
import { DEFAULT_FAJR_ALARM, FajrAlarmPrefs } from '../domain/fajrAlarm';

export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  onboarded: boolean;
  installDay: string | null;
  place: Place | null;
  theme: ThemePref;
  notifications: NotificationPrefs;
  notificationsConfigured: boolean;
  profile: { nickname: string; username: string; gender: 'female' | 'male' | null };
  privacy: { statsVisibility: 'friends' | 'private'; leaderboardOptIn: boolean; starsOptIn: boolean };
  /** KVKK açık rıza kayıtları (yerel). 5. aşamada consents tablosuna gider. */
  consents: { type: string; version: string; granted: boolean; at: number }[];
  excuseMode: { on: boolean; since: string | null };
  fajrAlarm: FajrAlarmPrefs;
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  installDay: null,
  place: null,
  theme: 'system',
  notifications: {
    enabled: false,
    intensity: 'normal',
    humor: true,
    quietHours: null,
    perPrayer: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    quizReminder: true,
    liveCountdown: true,
  },
  notificationsConfigured: false,
  profile: { nickname: '', username: '', gender: null },
  privacy: { statsVisibility: 'private', leaderboardOptIn: false, starsOptIn: false },
  consents: [],
  excuseMode: { on: false, since: null },
  fajrAlarm: DEFAULT_FAJR_ALARM,
};

export function mergeSettings(s: Partial<Settings> | null): Settings {
  const base = DEFAULT_SETTINGS;
  if (!s) return base;
  return {
    ...base,
    ...s,
    notifications: { ...base.notifications, ...(s.notifications ?? {}), perPrayer: { ...base.notifications.perPrayer, ...(s.notifications?.perPrayer ?? {}) } },
    profile: { ...base.profile, ...(s.profile ?? {}) },
    privacy: { ...base.privacy, ...(s.privacy ?? {}) },
    excuseMode: { ...base.excuseMode, ...(s.excuseMode ?? {}) },
    fajrAlarm: { ...base.fajrAlarm, ...(s.fajrAlarm ?? {}) },
  };
}
