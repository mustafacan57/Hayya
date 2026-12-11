/**
 * Zikirmatik: saf mantık (ekran ve kayıt ayrı).
 * - Her zikrin kendi sayacı, hedefi ve tur sayısı var; uygulama kapansa da kaldığı yerden devam eder.
 * - Ömür boyu toplam ayrı tutulur: bir zikri silmek ya da sıfırlamak kazanılmış kupaları geri almaz.
 * - Yanlış dokunma koruması: çok hızlı ikinci dokunuş (sekme) ve iki parmakla dokunuş sayılmaz.
 */

export interface ZikirCounter {
  id: string;
  name: string;
  /** Turu tamamlayan sayı; 0 = hedefsiz (sonsuz sayar) */
  target: number;
  /** İçinde bulunulan turdaki sayı */
  count: number;
  /** Tamamlanan tur */
  laps: number;
  /** Bu zikir için toplam (sıfırlamada düşmez) */
  total: number;
  custom?: boolean;
  updatedAt: number;
}

export interface ZikirSettings {
  haptics: boolean;
  /** Kilitliyken yalnızca büyük sayaç çalışır: zikir değiştirme, geri alma ve sıfırlama gizlenir. */
  locked: boolean;
  /** İki dokunuş arası en kısa süre (ms). Daha kısası parmak sekmesi sayılır. */
  minGapMs: number;
}

export interface ZikirState {
  version: 1;
  counters: ZikirCounter[];
  activeId: string;
  /** Tüm zikirlerin ömür boyu toplamı: kupalar buna göre */
  lifetime: number;
  settings: ZikirSettings;
  /** Namaz sonrası tesbihat: Sübhanallah → Elhamdülillah → Allahu ekber, her biri 33 */
  tesbihat: TesbihatProgress;
}

export interface TesbihatProgress {
  /** 0, 1, 2: sıradaki zikir; 3: tamamlandı */
  phase: number;
  count: number;
  /** Tamamlanan tesbihat sayısı */
  rounds: number;
}

/** Hazır zikirler. Hedefler yaygın tesbihat sayılarıdır; istenirse değiştirilebilir (kontrol edilmeli). */
// Sübhanallah / Elhamdülillah / Allahu ekber zikirmatikte değil, ayrı Tesbihat ekranında art arda sayılır.
export const PRESET_ZIKIRS: { id: string; name: string; target: number }[] = [
  { id: 'tevhid', name: 'Lâ ilâhe illallah', target: 100 },
  { id: 'istigfar', name: 'Estağfirullah', target: 100 },
  { id: 'salavat', name: 'Salavat-ı şerife', target: 100 },
];

export const TARGET_OPTIONS = [33, 99, 100, 500, 1000, 0];
/** Özel zikir adı için üst sınır: uzun tevhid/dua cümleleri de sığsın. */
export const ZIKIR_NAME_MAX = 200;

export const DEFAULT_ZIKIR_SETTINGS: ZikirSettings = { haptics: true, locked: false, minGapMs: 90 };

export function initialZikirState(now: number): ZikirState {
  return {
    version: 1,
    counters: PRESET_ZIKIRS.map((p) => ({ ...p, count: 0, laps: 0, total: 0, updatedAt: now })),
    activeId: PRESET_ZIKIRS[0].id,
    lifetime: 0,
    settings: { ...DEFAULT_ZIKIR_SETTINGS },
    tesbihat: { phase: 0, count: 0, rounds: 0 },
  };
}

/** Kayıttan gelen veriyi güvenli hale getirir (eksik alanlar, bozuk sayılar). */
export function normalizeZikirState(raw: unknown, now: number): ZikirState {
  const base = initialZikirState(now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ZikirState>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const counters = Array.isArray(r.counters)
    ? r.counters
        .filter((c): c is ZikirCounter => !!c && typeof c.id === 'string' && typeof c.name === 'string')
        // Eski sürümdeki tesbihat zikirleri artık Tesbihat ekranında; toplamları ömür boyu toplamda kalır
        .filter((c) => c.custom || !TESBIHAT_IDS.includes(c.id))
        .map((c) => ({ ...c, target: num(c.target), count: num(c.count), laps: num(c.laps), total: num(c.total), updatedAt: num(c.updatedAt) }))
    : base.counters;
  const list = counters.length ? counters : base.counters;
  const activeId = list.some((c) => c.id === r.activeId) ? (r.activeId as string) : list[0].id;
  const sumTotals = Array.isArray(r.counters) ? r.counters.reduce((s, c) => s + num(c?.total), 0) : 0;
  const tb = (r.tesbihat ?? {}) as Partial<TesbihatProgress>;
  const phase = Math.min(TESBIHAT.length, num(tb.phase));
  return {
    version: 1,
    counters: list,
    activeId,
    // Ömür boyu toplam, zikirlerin toplamından az olamaz
    lifetime: Math.max(num(r.lifetime), sumTotals),
    settings: { ...DEFAULT_ZIKIR_SETTINGS, ...(r.settings ?? {}) },
    tesbihat: { phase, count: phase < TESBIHAT.length ? Math.min(num(tb.count), TESBIHAT[phase].target - 1) : 0, rounds: num(tb.rounds) },
  };
}

export function activeCounter(s: ZikirState): ZikirCounter {
  return s.counters.find((c) => c.id === s.activeId) ?? s.counters[0];
}

function updateActive(s: ZikirState, fn: (c: ZikirCounter) => ZikirCounter): ZikirState {
  return { ...s, counters: s.counters.map((c) => (c.id === s.activeId ? fn(c) : c)) };
}

export interface TapResult {
  state: ZikirState;
  /** Bu dokunuşla tur tamamlandı */
  lapCompleted: boolean;
  /** Bu dokunuşla geçilen kupa eşikleri */
  milestones: ZikirMilestone[];
}

/** Bir dokunuş: sayaç +1; hedefe ulaşınca tur +1 ve sayaç sıfırdan devam eder. */
export function tap(s: ZikirState, now: number): TapResult {
  let lapCompleted = false;
  const next = updateActive(s, (c) => {
    let count = c.count + 1;
    let laps = c.laps;
    if (c.target > 0 && count >= c.target) {
      count = 0;
      laps++;
      lapCompleted = true;
    }
    return { ...c, count, laps, total: c.total + 1, updatedAt: now };
  });
  const lifetime = s.lifetime + 1;
  return { state: { ...next, lifetime }, lapCompleted, milestones: crossedMilestones(s.lifetime, lifetime) };
}

/** Son dokunuşu geri alır (yanlışlıkla sayılan için). Ömür boyu toplam da 1 düşer; kazanılmış kupa geri alınmaz. */
export function undo(s: ZikirState, now: number): ZikirState {
  const c = activeCounter(s);
  if (c.count === 0 && (c.laps === 0 || c.target === 0)) return s;
  const next = updateActive(s, (x) => {
    if (x.count > 0) return { ...x, count: x.count - 1, total: Math.max(0, x.total - 1), updatedAt: now };
    return { ...x, laps: x.laps - 1, count: x.target - 1, total: Math.max(0, x.total - 1), updatedAt: now };
  });
  return { ...next, lifetime: Math.max(0, s.lifetime - 1) };
}

/** Sayaç ve turları sıfırlar; zikrin toplamı ve ömür boyu toplam korunur. Geri almak için önceki durum saklanır. */
export function resetActive(s: ZikirState, now: number): ZikirState {
  return updateActive(s, (c) => ({ ...c, count: 0, laps: 0, updatedAt: now }));
}

export function setActive(s: ZikirState, id: string): ZikirState {
  return s.counters.some((c) => c.id === id) ? { ...s, activeId: id } : s;
}

export function setTarget(s: ZikirState, target: number, now: number): ZikirState {
  const t = Math.max(0, Math.floor(target));
  return updateActive(s, (c) => ({ ...c, target: t, count: t > 0 ? c.count % t : c.count, updatedAt: now }));
}

export function addCustom(s: ZikirState, name: string, target: number, now: number): ZikirState {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, ZIKIR_NAME_MAX);
  if (!clean) return s;
  const id = `ozel-${now.toString(36)}`;
  return {
    ...s,
    counters: [...s.counters, { id, name: clean, target: Math.max(0, Math.floor(target)), count: 0, laps: 0, total: 0, custom: true, updatedAt: now }],
    activeId: id,
  };
}

/** Yalnızca kullanıcının eklediği zikirler silinir; ömür boyu toplam korunur. */
export function removeCustom(s: ZikirState, id: string): ZikirState {
  const target = s.counters.find((c) => c.id === id);
  if (!target?.custom) return s;
  const counters = s.counters.filter((c) => c.id !== id);
  return { ...s, counters, activeId: s.activeId === id ? counters[0].id : s.activeId };
}

/**
 * Yanlış dokunma koruması. Kabul edilmezse sayılmaz:
 * - aynı anda birden fazla parmak (avuç, iki parmak),
 * - bir önceki kabul edilen dokunuştan minGapMs'den kısa süre sonra gelen (sekme, çift algılama).
 */
export function acceptTap(lastAcceptedAt: number, now: number, touches: number, minGapMs: number): boolean {
  if (touches > 1) return false;
  return now - lastAcceptedAt >= minGapMs;
}

// ---------- Tesbihat ----------

/** Namaz sonrası tesbihat sırası (yaygın uygulama: 33'er; kontrol edilmeli). */
export const TESBIHAT: { id: string; name: string; target: number; arabic: string; meaning: string }[] = [
  { id: 'subhanallah', name: 'Sübhanallah', target: 33, arabic: 'سُبْحَانَ اللّٰهِ', meaning: "Allah her türlü eksiklikten uzaktır" },
  { id: 'elhamdulillah', name: 'Elhamdülillah', target: 33, arabic: 'اَلْحَمْدُ لِلّٰهِ', meaning: "Hamd Allah'a mahsustur" },
  { id: 'allahuekber', name: 'Allahu ekber', target: 33, arabic: 'اَللّٰهُ أَكْبَرُ', meaning: 'Allah en büyüktür' },
];
const TESBIHAT_IDS = TESBIHAT.map((x) => x.id);

export interface TesbihatTapResult {
  state: ZikirState;
  /** Bu dokunuşta söylenen zikir (ekranda kısaca belirir) */
  said: string;
  /** Bu dokunuşla bir zikrin 33'ü bitti, sıradakine geçildi */
  phaseCompleted: boolean;
  /** Üçü de bitti */
  finished: boolean;
  milestones: ZikirMilestone[];
}

/** Tesbihatta bir dokunuş. Her dokunuş zikir toplamına (kupalara) da sayılır. Tamamlandıysa yeni tura başlar. */
export function tesbihatTap(s: ZikirState): TesbihatTapResult {
  let { phase, count, rounds } = s.tesbihat;
  if (phase >= TESBIHAT.length) {
    phase = 0;
    count = 0;
  }
  const said = TESBIHAT[phase].name;
  count++;
  let phaseCompleted = false;
  let finished = false;
  if (count >= TESBIHAT[phase].target) {
    phaseCompleted = true;
    phase++;
    count = 0;
    if (phase >= TESBIHAT.length) {
      finished = true;
      rounds++;
    }
  }
  const lifetime = s.lifetime + 1;
  return {
    state: { ...s, lifetime, tesbihat: { phase, count, rounds } },
    said, phaseCompleted, finished,
    milestones: crossedMilestones(s.lifetime, lifetime),
  };
}

/** Tesbihatta son dokunuşu geri alır (önceki zikre geri dönebilir). */
export function tesbihatUndo(s: ZikirState): ZikirState {
  let { phase, count, rounds } = s.tesbihat;
  if (phase === 0 && count === 0) return s;
  if (phase >= TESBIHAT.length) {
    phase = TESBIHAT.length - 1;
    count = TESBIHAT[phase].target - 1;
    rounds = Math.max(0, rounds - 1);
  } else if (count > 0) count--;
  else {
    phase--;
    count = TESBIHAT[phase].target - 1;
  }
  return { ...s, lifetime: Math.max(0, s.lifetime - 1), tesbihat: { phase, count, rounds } };
}

export function tesbihatReset(s: ZikirState): ZikirState {
  return { ...s, tesbihat: { ...s.tesbihat, phase: 0, count: 0 } };
}

/** 0..99 arası: tesbihatın toplam ilerlemesi */
export function tesbihatDone(p: TesbihatProgress): number {
  if (p.phase >= TESBIHAT.length) return TESBIHAT.reduce((a, x) => a + x.target, 0);
  return TESBIHAT.slice(0, p.phase).reduce((a, x) => a + x.target, 0) + p.count;
}

// ---------- Kupalar ----------

export interface ZikirMilestone {
  code: string;
  at: number;
  name: string;
  cup: 'bronz' | 'gumus' | 'altin' | 'elmas';
  color: string;
}

/** Kupa eşikleri. Tasarım ve isimler İrfan'dan gelecek; şimdilik yer tutucu. */
export const ZIKIR_MILESTONES: ZikirMilestone[] = [
  { code: 'zikir_1000', at: 1_000, name: 'Bin Zikir', cup: 'bronz', color: '#C98A4B' },
  { code: 'zikir_10000', at: 10_000, name: 'On Bin Zikir', cup: 'gumus', color: '#A9B4C2' },
  { code: 'zikir_100000', at: 100_000, name: 'Yüz Bin Zikir', cup: 'altin', color: '#E7BE55' },
  { code: 'zikir_1000000', at: 1_000_000, name: 'Bir Milyon Zikir', cup: 'elmas', color: '#7FD3E6' },
];

export const CUP_LABEL: Record<ZikirMilestone['cup'], string> = { bronz: 'Bronz kupa', gumus: 'Gümüş kupa', altin: 'Altın kupa', elmas: 'Elmas kupa' };

export function crossedMilestones(before: number, after: number): ZikirMilestone[] {
  return ZIKIR_MILESTONES.filter((m) => before < m.at && after >= m.at);
}

/** Toplamın ulaşabileceği, henüz kazanılmamış ilk kupa ve ilerleme. */
export function nextMilestone(lifetime: number): { milestone: ZikirMilestone; progress: number } | null {
  const m = ZIKIR_MILESTONES.find((x) => lifetime < x.at);
  if (!m) return null;
  const idx = ZIKIR_MILESTONES.indexOf(m);
  const from = idx === 0 ? 0 : ZIKIR_MILESTONES[idx - 1].at;
  return { milestone: m, progress: (lifetime - from) / (m.at - from) };
}

/** Kayıt geri yüklenince ya da geri almadan sonra: ömür boyu toplamın geçtiği ama kazanılmamış kupalar. */
export function missingMilestones(lifetime: number, earned: Set<string>): ZikirMilestone[] {
  return ZIKIR_MILESTONES.filter((m) => lifetime >= m.at && !earned.has(m.code));
}

export function formatCount(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
