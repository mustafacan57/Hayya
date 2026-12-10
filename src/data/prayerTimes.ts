import { aladhanCalendarUrl, computeLocal, DIYANET_METHOD, parseAladhanCalendar } from '../domain/aladhan';
import { addDays, parseDateKey } from '../domain/time';
import { DayTimes } from '../domain/types';
import { cachedTimes, putTimes } from './repo';

export interface Place {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'city';
}

export const locKey = (p: Place) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}:${DIYANET_METHOD}`;

const REFETCH_LOCAL_AFTER = 6 * 3600 * 1000;

async function fetchMonth(year: number, month: number, p: Place): Promise<DayTimes[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(aladhanCalendarUrl(year, month, p.lat, p.lng), { signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return parseAladhanCalendar(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

/**
 * from gününden itibaren count günün vakitlerini döndürür.
 * Önce önbellek; eksik aylar Aladhan'dan (Diyanet, method 13) çekilir; internet yoksa adhan-js ile yerel hesap yapılır.
 * Yerel hesaplanan günler, internet gelince yeniden Aladhan'dan çekilir.
 */
export async function ensureTimes(from: string, count: number, place: Place, now = Date.now()): Promise<DayTimes[]> {
  const to = addDays(from, count - 1);
  const key = locKey(place);
  const cached = await cachedTimes(from, to, key);
  const have = new Map(cached.map((c) => [c.date, c]));
  const missing: string[] = [];
  for (let i = 0; i < count; i++) {
    const day = addDays(from, i);
    const c = have.get(day);
    if (!c || (c.source === 'adhan-js' && now - c.fetchedAt > REFETCH_LOCAL_AFTER)) missing.push(day);
  }
  if (missing.length) {
    const months = new Map<string, { y: number; m: number }>();
    for (const day of missing) {
      const d = parseDateKey(day);
      months.set(`${d.getFullYear()}-${d.getMonth() + 1}`, { y: d.getFullYear(), m: d.getMonth() + 1 });
    }
    const fetched: DayTimes[] = [];
    let offline = false;
    for (const { y, m } of months.values()) {
      if (offline) break;
      try {
        fetched.push(...(await fetchMonth(y, m, place)));
      } catch {
        offline = true;
      }
    }
    const fetchedMap = new Map(fetched.map((f) => [f.date, f]));
    const toStore: DayTimes[] = [...fetched];
    for (const day of missing) {
      if (fetchedMap.has(day)) continue;
      if (have.has(day)) continue; // eski yerel hesap kalsın
      toStore.push(computeLocal(day, place.lat, place.lng));
    }
    await putTimes(toStore, key, DIYANET_METHOD, now);
    for (const t of toStore) have.set(t.date, { ...t, fetchedAt: now });
  }
  const out: DayTimes[] = [];
  for (let i = 0; i < count; i++) {
    const day = addDays(from, i);
    out.push(have.get(day) ?? computeLocal(day, place.lat, place.lng));
  }
  return out;
}
