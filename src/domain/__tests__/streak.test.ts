import { closeDay, displayStreak, initialStreak, StreakState } from '../streak';

const base: StreakState = { ...initialStreak('2026-12-07'), current: 5, longest: 5, freezesOwned: 1 };

test('5/5 seriyi artırır, en az biri kazaysa mükemmel sayılmaz', () => {
  const r = closeDay(base, { day: '2026-12-07', doneCount: 5, onTimeCount: 4, excused: false });
  expect(r.state.current).toBe(6);
  expect(r.result).toBe('complete');
  const p = closeDay(base, { day: '2026-12-07', doneCount: 5, onTimeCount: 5, excused: false });
  expect(p.result).toBe('perfect');
});

test('mazeret günü seriyi korur, dondurucu harcamaz', () => {
  const r = closeDay(base, { day: '2026-12-07', doneCount: 0, onTimeCount: 0, excused: true });
  expect(r.result).toBe('excused');
  expect(r.state.current).toBe(5);
  expect(r.state.freezesOwned).toBe(1);
});

test('eksik gün: dondurucu haftada en fazla 1 kez kullanılır', () => {
  const r1 = closeDay({ ...base, freezesOwned: 2 }, { day: '2026-12-08', doneCount: 3, onTimeCount: 3, excused: false });
  expect(r1.result).toBe('frozen');
  expect(r1.state.current).toBe(5);
  expect(r1.state.freezesOwned).toBe(1);
  // Aynı hafta (Pt 7 Aralık – Pz 13 Aralık) ikinci eksik gün: dondurucu var ama kullanılamaz
  const r2 = closeDay(r1.state, { day: '2026-12-10', doneCount: 4, onTimeCount: 4, excused: false });
  expect(r2.result).toBe('broken');
  expect(r2.state.current).toBe(0);
  expect(r2.state.longest).toBe(5);
  // Ertesi hafta tekrar kullanılabilir
  const r3 = closeDay({ ...r1.state, current: 3 }, { day: '2026-12-14', doneCount: 0, onTimeCount: 0, excused: false });
  expect(r3.result).toBe('frozen');
});

test('dondurucu yoksa seri sıfırlanır', () => {
  const r = closeDay({ ...base, freezesOwned: 0 }, { day: '2026-12-07', doneCount: 2, onTimeCount: 2, excused: false });
  expect(r.result).toBe('broken');
  expect(r.events[0]).toEqual({ type: 'broken', day: '2026-12-07', lost: 5 });
});

test('gösterilen seri bugün 5/5 olunca iyimser +1', () => {
  expect(displayStreak(base, 5, false)).toBe(6);
  expect(displayStreak(base, 4, false)).toBe(5);
  expect(displayStreak(base, 5, true)).toBe(5);
});
