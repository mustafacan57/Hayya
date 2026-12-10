import { canTakeProof, isExpired, proofActive, PROOF_TTL_MS } from '../proof';

const w = { start: 1000, end: 5000 };

test('kanıt yalnızca herkes açarsa etkin', () => {
  expect(proofActive([true, true, true])).toBe(true);
  expect(proofActive([true, false, true])).toBe(false);
  expect(proofActive([true])).toBe(false);
});

test('kanıt yalnızca vaktinde işaretlenmiş namaz için ve vakit içinde', () => {
  const base = { active: true, marked: true, markedOnTime: true, window: w, now: 2000 };
  expect(canTakeProof(base).ok).toBe(true);
  expect(canTakeProof({ ...base, active: false }).ok).toBe(false);
  expect(canTakeProof({ ...base, marked: false }).ok).toBe(false);
  expect(canTakeProof({ ...base, markedOnTime: false }).ok).toBe(false);
  expect(canTakeProof({ ...base, now: 6000 }).ok).toBe(false);
});

test('24 saat sonra süresi dolar', () => {
  expect(isExpired(PROOF_TTL_MS, PROOF_TTL_MS - 1)).toBe(false);
  expect(isExpired(PROOF_TTL_MS, PROOF_TTL_MS)).toBe(true);
});

test('fotoğraf Kıldım işaretinden sonraki 15 dakikada çekilebilir', () => {
  const base = { active: true, marked: true, markedOnTime: true, window: { start: 0, end: 3600000 }, markedAt: 0 };
  expect(canTakeProof({ ...base, now: 14 * 60000 }).ok).toBe(true);
  expect(canTakeProof({ ...base, now: 16 * 60000 }).ok).toBe(false);
});
