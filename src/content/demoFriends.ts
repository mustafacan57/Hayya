// Arkadaş ve ortak seri özellikleri 5. aşamada Supabase'e bağlanacak.
// O zamana kadar ekranlar bu örnek verilerle çalışır ve "örnek veri" etiketi gösterir.
import { seededShuffle } from '../domain/quiz';

export interface DemoFriend {
  id: string;
  name: string;
  username: string;
  initial: string;
  color: string;
}

export const DEMO_FRIENDS: DemoFriend[] = [
  { id: 'f1', name: 'Zeynep', username: 'zeynep.k', initial: 'Z', color: '#6FBF8F' },
  { id: 'f2', name: 'Ahmet', username: 'ahmet_34', initial: 'A', color: '#F2B48C' },
  { id: 'f3', name: 'Elif', username: 'elif.y', initial: 'E', color: '#9CC9EC' },
];

/** Gün bazında deterministik örnek değerler. */
export function demoQuizScore(friendId: string, day: string): number {
  const [v] = seededShuffle([22, 33, 41, 48, 57, 63, 71, 85], friendId + day);
  return v;
}

export function demoClosedToday(friendId: string, day: string): boolean {
  const [v] = seededShuffle([true, true, false], 'closed' + friendId + day);
  return v;
}

export function demoWeeklyPct(friendId: string, week: string): number {
  const [v] = seededShuffle([74, 81, 86, 90, 93, 97, 100], 'pct' + friendId + week);
  return v;
}

/** Örnek ortak seri grubunun kimliği (5. aşamada friend_streaks.id). */
export const DEMO_GROUP_ID = 'demo-cuma-ekibi';
