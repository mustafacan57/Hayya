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
}

/** Hazır zikirler. Hedefler yaygın tesbihat sayılarıdır; istenirse değiştirilebilir (kontrol edilmeli). */
export const PRESET_ZIKIRS: { id: string; name: string; target: number }[] = [
  { id: 'subhanallah', name: 'Sübhanallah', target: 33 },
  { id: 'elhamdulillah', name: 'Elhamdülillah', target: 33 },
  { id: 'allahuekber', name: 'Allahu ekber', target: 33 },
  { id: 'tevhid', name: 'Lâ ilâhe illallah', target: 100 },
  { id: 'istigfar', name: 'Estağfirullah', target: 100 },
  { id: 'salavat', name: 'Salavat-ı şerife', target: 100 },
];

export const TARGET_OPTIONS = [33, 99, 100, 500, 1000, 0];

export const DEFAULT_ZIKIR_SETTINGS: ZikirSettings = { haptics: true, locked: false, minGapMs: 90 };

export function initialZikirState(now: number): ZikirState {
  return {
    version: 1,
    counters: PRESET_ZIKIRS.map((p) => ({ ...p, count: 0, laps: 0, total: 0, updatedAt: now })),
    activeId: PRESET_ZIKIRS[0].id,
    lifetime: 0,
    settings: { ...DEFAULT_ZIKIR_SETTINGS },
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
        .map((c) => ({ ...c, target: num(c.target), count: num(c.count), laps: num(c.laps), total: num(c.total), updatedAt: num(c.updatedAt) }))
    : base.counters;
  const list = counters.length ? counters : base.counters;
  const activeId = list.some((c) => c.id === r.activeId) ? (r.activeId as string) : list[0].id;
  const sumTotals = list.reduce((s, c) => s + c.total, 0);
  return {
    version: 1,
    counters: list,
    activeId,
    // Ömür boyu toplam, zikirlerin toplamından az olamaz
    lifetime: Math.max(num(r.lifetime), sumTotals),
    settings: { ...DEFAULT_ZIKIR_SETTINGS, ...(r.settings ?? {}) },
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
  const clean = name.trim().slice(0, 40);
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
