import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { PROOF_TTL_MS } from '../domain/proof';
import { PrayerKey } from '../domain/types';
import { getDb, kvGet, kvSet } from './db';
import { enqueue } from './repo';

export interface ProofPhoto {
  id: string;
  prayerDay: string;
  prayer: PrayerKey;
  uri: string;
  takenAt: number;
  expiresAt: number;
}

const dir = () => new Directory(Paths.document, 'proofs');

/** Kameradan gelen geçici dosyayı uygulamanın kendi klasörüne taşır ve kaydeder. Galeriye yazılmaz. */
export async function saveProof(tempUri: string, prayerDay: string, prayer: PrayerKey, now: number): Promise<ProofPhoto> {
  const d = dir();
  d.create({ idempotent: true, intermediates: true });
  const id = randomUUID();
  const src = new File(tempUri);
  const dest = new File(d, `${id}.jpg`);
  await src.move(dest);
  const db = await getDb();
  const old = await db.getFirstAsync<{ uri: string }>('SELECT uri FROM proof_photos WHERE prayer_day = ? AND prayer = ?', prayerDay, prayer);
  if (old) safeDelete(old.uri);
  const p: ProofPhoto = { id, prayerDay, prayer, uri: dest.uri, takenAt: now, expiresAt: now + PROOF_TTL_MS };
  await db.runAsync(
    'INSERT OR REPLACE INTO proof_photos (id, prayer_day, prayer, uri, taken_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    p.id, p.prayerDay, p.prayer, p.uri, p.takenAt, p.expiresAt,
  );
  await enqueue('proof_photo.upload', { id, prayer_day: prayerDay, prayer, taken_at: new Date(now).toISOString(), expires_at: new Date(p.expiresAt).toISOString() });
  return p;
}

function safeDelete(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // dosya zaten yoksa sorun değil
  }
}

/** Süresi dolan (24 saat) fotoğrafları hem diskten hem veritabanından siler. */
export async function purgeExpired(now: number): Promise<number> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; uri: string }>('SELECT id, uri FROM proof_photos WHERE expires_at <= ?', now);
  for (const r of rows) safeDelete(r.uri);
  await db.runAsync('DELETE FROM proof_photos WHERE expires_at <= ?', now);
  return rows.length;
}

export async function activeProofs(now: number): Promise<ProofPhoto[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; prayer_day: string; prayer: PrayerKey; uri: string; taken_at: number; expires_at: number }>(
    'SELECT * FROM proof_photos WHERE expires_at > ? ORDER BY taken_at DESC', now,
  );
  return rows.map((r) => ({ id: r.id, prayerDay: r.prayer_day, prayer: r.prayer, uri: r.uri, takenAt: r.taken_at, expiresAt: r.expires_at }));
}

export async function deleteAllProofs(): Promise<void> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ uri: string }>('SELECT uri FROM proof_photos');
  for (const r of rows) safeDelete(r.uri);
  await db.runAsync('DELETE FROM proof_photos');
}

/** Kullanıcının bu ortak seri için kanıt tercihi (grup üyelerininki 5. aşamada sunucudan gelir). */
export async function getProofOptIn(groupId: string): Promise<boolean> {
  return kvGet<boolean>(`proofOptIn:${groupId}`, false);
}

export async function setProofOptIn(groupId: string, on: boolean): Promise<void> {
  await kvSet(`proofOptIn:${groupId}`, on);
  await enqueue('friend_streak.proof_opt_in', { streak_id: groupId, opt_in: on });
  if (!on) await deleteAllProofs();
}

export async function addMosqueCheckin(prayerDay: string, prayer: PrayerKey, lat: number, lng: number, accuracy: number | null, now: number): Promise<void> {
  const db = await getDb();
  const id = randomUUID();
  await db.runAsync(
    'INSERT OR REPLACE INTO mosque_checkins (id, prayer_day, prayer, lat, lng, accuracy, checked_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id, prayerDay, prayer, lat, lng, accuracy, now, 'pending',
  );
  // Konum yalnızca doğrulama için gönderilecek ve doğrulamadan sonra sunucuda tutulmayacak (5. aşama).
  await enqueue('mosque_checkin.verify', { id, prayer_day: prayerDay, prayer, lat, lng, accuracy, checked_at: new Date(now).toISOString() });
}

/** Sunucu sonucu gelince durumu yazar ve konumu cihazdan da siler (konum yalnızca doğrulama için kullanılır). */
export async function settleMosqueCheckin(id: string, verified: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE mosque_checkins SET status = ?, lat = 0, lng = 0, accuracy = NULL WHERE id = ?', verified ? 'verified' : 'unverified', id);
}

export async function proofFile(id: string): Promise<{ uri: string; prayerDay: string; prayer: PrayerKey } | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<{ uri: string; prayer_day: string; prayer: PrayerKey }>('SELECT uri, prayer_day, prayer FROM proof_photos WHERE id = ?', id);
  return r ? { uri: r.uri, prayerDay: r.prayer_day, prayer: r.prayer } : null;
}

export async function checkinsForDay(prayerDay: string): Promise<{ prayer: PrayerKey; status: string }[]> {
  const db = await getDb();
  return db.getAllAsync('SELECT prayer, status FROM mosque_checkins WHERE prayer_day = ?', prayerDay);
}
