/** Seviye n'e giriş için toplam XP = 75 × n × (n − 1). */
export function xpForLevel(n: number): number {
  return 75 * n * (n - 1);
}

export function levelFromXp(xp: number): number {
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  return n;
}

export function levelTitle(level: number): string {
  if (level <= 4) return 'Kıvılcım';
  if (level <= 9) return 'Mum';
  if (level <= 14) return 'Kandil';
  if (level <= 19) return 'Fener';
  return 'Yıldız';
}

export function levelProgress(xp: number): { level: number; title: string; into: number; needed: number; pct: number } {
  const level = levelFromXp(xp);
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const into = xp - base;
  const needed = next - base;
  return { level, title: levelTitle(level), into, needed, pct: needed > 0 ? into / needed : 0 };
}
