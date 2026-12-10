import { Window } from './prayerDay';

/**
 * Ortak seride isteğe bağlı "seccade kanıtı" kuralları (Can'ın onayı, 2026-12-10).
 * - Yalnızca gruptaki HERKES açarsa etkin olur; biri kapatınca herkes için kapanır.
 * - Yalnızca canlı kamera (galeri yok), vakit penceresi içinde ve namaz işaretlendikten sonra.
 * - Fotoğrafta saat ve vakit damgası, seccade çerçeve rehberi.
 * - Yalnızca grup görür, 24 saatte silinir; beğeni/yorum yok, sadece "Kıldı ✓".
 * - Puan VERİLMEZ: kanıt bir güven aracı, yarış ödülü değil (riya hassasiyeti).
 */
export const PROOF_TTL_MS = 24 * 3600 * 1000;

export function proofActive(memberOptIns: boolean[]): boolean {
  return memberOptIns.length >= 2 && memberOptIns.every(Boolean);
}

/** "Kıldım" işaretinden sonra fotoğraf çekilebilecek süre. */
export const PROOF_CAPTURE_WINDOW_MS = 15 * 60 * 1000;

export function canTakeProof(opts: {
  active: boolean;
  marked: boolean;
  markedOnTime: boolean;
  markedAt?: number;
  window: Window;
  now: number;
}): { ok: boolean; reason?: string } {
  if (!opts.active) return { ok: false, reason: 'Seccade kanıtı yalnızca gruptaki herkes onay verdiğinde kullanılabilir.' };
  if (!opts.marked) return { ok: false, reason: 'Önce bu vakti "Kıldım" olarak işaretle.' };
  if (!opts.markedOnTime) return { ok: false, reason: 'Kaza işaretlerinde fotoğraf yoktur.' };
  if (opts.now < opts.window.start || opts.now >= opts.window.end) return { ok: false, reason: 'Fotoğraf yalnızca vakit içindeyken çekilebilir.' };
  if (opts.markedAt != null && opts.now - opts.markedAt > PROOF_CAPTURE_WINDOW_MS) {
    return { ok: false, reason: 'Fotoğraf "Kıldım" işaretinden sonraki 15 dakika içinde çekilebilir.' };
  }
  return { ok: true };
}

export function isExpired(expiresAt: number, now: number): boolean {
  return now >= expiresAt;
}

/** Cami check-in: en yakın camiye (OpenStreetMap) yaklaşık 75 m. Doğrulama 5. aşamada sunucuda. */
export const MOSQUE_RADIUS_M = 75;
export const MOSQUE_MAX_ACCURACY_M = 50;
/** Doğrulama ek puanı: vaktinde 10 + cemaat 5 + doğrulama 5 = 20 XP. Namaz Yıldızları'na sayılmaz. */
export const MOSQUE_CHECKIN_XP = 5;
