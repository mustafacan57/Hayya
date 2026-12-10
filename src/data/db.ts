import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);

  -- Sunucudaki prayer_logs'un yerel kopyası + synced bayrağı
  CREATE TABLE IF NOT EXISTS local_prayer_logs (
    id TEXT PRIMARY KEY NOT NULL,
    prayer_day TEXT NOT NULL,
    prayer TEXT NOT NULL,
    status TEXT NOT NULL,
    congregation INTEGER NOT NULL DEFAULT 0,
    friday INTEGER NOT NULL DEFAULT 0,
    marked_at INTEGER NOT NULL,
    client_tz TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    synced INTEGER NOT NULL DEFAULT 0,
    UNIQUE (prayer_day, prayer)
  );

  -- Sunucuya gönderilmeyi bekleyen işler (5. aşamada Supabase'e upsert edilecek)
  CREATE TABLE IF NOT EXISTS outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS prayer_times_cache (
    day TEXT PRIMARY KEY NOT NULL,
    loc_key TEXT NOT NULL,
    method INTEGER NOT NULL,
    source TEXT NOT NULL,
    imsak INTEGER NOT NULL,
    sunrise INTEGER NOT NULL,
    dhuhr INTEGER NOT NULL,
    asr INTEGER NOT NULL,
    maghrib INTEGER NOT NULL,
    isha INTEGER NOT NULL,
    hijri_day INTEGER,
    hijri_month INTEGER,
    hijri_year INTEGER,
    fetched_at INTEGER NOT NULL
  );

  -- Mazeretli günler: sebep yok, sunucuya yalnızca "mazeretli" gider
  CREATE TABLE IF NOT EXISTS excused_days (day TEXT PRIMARY KEY NOT NULL);
  -- Mazeret sebebi (özel gün dahil): asla senkronize edilmez
  CREATE TABLE IF NOT EXISTS local_excuse_reason (day TEXT PRIMARY KEY NOT NULL, reason TEXT NOT NULL);

  CREATE TABLE IF NOT EXISTS day_summaries (
    day TEXT PRIMARY KEY NOT NULL,
    done_count INTEGER NOT NULL,
    on_time_count INTEGER NOT NULL,
    state TEXT NOT NULL
  );

  -- Yerel (iyimser) XP defteri. 5. aşamada gerçek defter sunucuda tutulacak.
  CREATE TABLE IF NOT EXISTS xp_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount INTEGER NOT NULL,
    source TEXT NOT NULL,
    ref TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS xp_ledger_ref ON xp_ledger (ref);

  CREATE TABLE IF NOT EXISTS freeze_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    source TEXT,
    day TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    day TEXT PRIMARY KEY NOT NULL,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    score INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    answers TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS earned_badges (code TEXT PRIMARY KEY NOT NULL, earned_at INTEGER NOT NULL);
  `,
  `
  -- Ortak seri "seccade kanıtı": yalnızca canlı kamerayla, vakit içinde çekilir; 24 saat sonra silinir.
  -- 5. aşamada Supabase Storage'a (yalnızca grup üyelerinin okuyabildiği, 24 saatlik TTL'li) yüklenecek.
  CREATE TABLE IF NOT EXISTS proof_photos (
    id TEXT PRIMARY KEY NOT NULL,
    prayer_day TEXT NOT NULL,
    prayer TEXT NOT NULL,
    uri TEXT NOT NULL,
    taken_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    UNIQUE (prayer_day, prayer)
  );
  -- Cami check-in: doğrulanınca "cemaatle" işareti güvenilir sayılır (doğrulama 5. aşamada sunucuda).
  CREATE TABLE IF NOT EXISTS mosque_checkins (
    id TEXT PRIMARY KEY NOT NULL,
    prayer_day TEXT NOT NULL,
    prayer TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    accuracy REAL,
    checked_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    UNIQUE (prayer_day, prayer)
  );
  `,
];

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  const d = await SQLite.openDatabaseAsync('hayya.db');
  await d.execAsync('PRAGMA journal_mode = WAL;');
  const row = await d.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let v = row?.user_version ?? 0;
  while (v < MIGRATIONS.length) {
    await d.execAsync(MIGRATIONS[v]);
    v++;
    await d.execAsync(`PRAGMA user_version = ${v}`);
  }
  db = d;
  return d;
}

export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const d = await getDb();
  const row = await d.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  const d = await getDb();
  await d.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}

/** Gizlilik ekranındaki "verilerimi sil": tüm yerel veriyi temizler. */
export async function wipeAll(): Promise<void> {
  const d = await getDb();
  await d.execAsync(`
    DELETE FROM kv; DELETE FROM local_prayer_logs; DELETE FROM outbox; DELETE FROM prayer_times_cache;
    DELETE FROM excused_days; DELETE FROM local_excuse_reason; DELETE FROM day_summaries; DELETE FROM xp_ledger;
    DELETE FROM freeze_events; DELETE FROM quiz_attempts; DELETE FROM earned_badges;
    DELETE FROM proof_photos; DELETE FROM mosque_checkins;
  `);
}
