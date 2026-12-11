import { CountdownPlan, Deadline } from '../domain/liveCountdown';

/** Canlı sayaç yalnızca iPhone'da var (liveCountdown.ios.ts). Diğer platformlarda hiçbir şey yapmaz. */
export async function applyCountdown(_plan: CountdownPlan): Promise<void> {}

/** Uygulama kapalıyken sayacı sunucunun başlatabilmesi için jeton ve bitiş saatlerini gönderir. */
export async function pushCountdownSchedule(_deadlines: Deadline[], _enabled: boolean): Promise<void> {}

export const liveCountdownSupported = false;
