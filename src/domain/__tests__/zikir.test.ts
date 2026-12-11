import {
  acceptTap, activeCounter, addCustom, crossedMilestones, initialZikirState, missingMilestones, nextMilestone, normalizeZikirState,
  removeCustom, resetActive, setTarget, tap, tesbihatDone, tesbihatReset, tesbihatTap, tesbihatUndo, undo, ZikirState,
} from '../zikir';

const now = 1_000;
const tapN = (s: ZikirState, n: number) => {
  for (let i = 0; i < n; i++) s = tap(s, now + i).state;
  return s;
};

test('hedefe ulaşınca tur tamamlanır, sayaç sıfırdan sürer, toplam düşmez', () => {
  let s = setTarget(initialZikirState(now), 33, now);
  s = tapN(s, 32);
  const r = tap(s, now);
  expect(r.lapCompleted).toBe(true);
  const c = activeCounter(r.state);
  expect([c.count, c.laps, c.total, r.state.lifetime]).toEqual([0, 1, 33, 33]);
});

test('geri al: tur başındaysa önceki tura döner; sıfırla toplamı korur', () => {
  let s = tapN(setTarget(initialZikirState(now), 33, now), 34);
  s = undo(s, now);
  expect(activeCounter(s).count).toBe(0);
  s = undo(s, now);
  expect([activeCounter(s).laps, activeCounter(s).count, s.lifetime]).toEqual([0, 32, 32]);
  s = resetActive(s, now);
  expect([activeCounter(s).count, activeCounter(s).total, s.lifetime]).toEqual([0, 32, 32]);
  expect(undo(initialZikirState(now), now)).toEqual(initialZikirState(now));
});

test('yanlış dokunma: iki parmak ve çok hızlı ikinci dokunuş sayılmaz', () => {
  expect(acceptTap(0, 1000, 1, 90)).toBe(true);
  expect(acceptTap(1000, 1040, 1, 90)).toBe(false);
  expect(acceptTap(1000, 1100, 2, 90)).toBe(false);
  expect(acceptTap(1000, 1100, 1, 90)).toBe(true);
});

test('kupa eşikleri bir kez geçilir; sıradaki kupa ilerlemesi', () => {
  expect(crossedMilestones(999, 1000).map((m) => m.code)).toEqual(['zikir_1000']);
  expect(crossedMilestones(1000, 1001)).toEqual([]);
  expect(nextMilestone(5500)?.milestone.code).toBe('zikir_10000');
  expect(nextMilestone(5500)?.progress).toBeCloseTo(0.5);
  expect(missingMilestones(12000, new Set(['zikir_1000'])).map((m) => m.code)).toEqual(['zikir_10000']);
  let s = { ...initialZikirState(now), lifetime: 999 };
  expect(tap(s, now).milestones.map((m) => m.cup)).toEqual(['bronz']);
  s = { ...s, lifetime: 1_000_000 };
  expect(nextMilestone(s.lifetime)).toBeNull();
});

test('kayıttan geri yükleme bozuk veriye dayanır, özel zikir eklenip kaldırılır', () => {
  expect(normalizeZikirState('bozuk', now).counters.length).toBeGreaterThan(0);
  const r = normalizeZikirState({ counters: [{ id: 'x', name: 'X', target: 33, count: -4, laps: 1, total: 50 }], activeId: 'yok', lifetime: 10 }, now);
  expect(r.activeId).toBe('x');
  expect(activeCounter(r).count).toBe(0);
  expect(r.lifetime).toBe(50);
  let s = addCustom(initialZikirState(now), '  Hasbünallah ', 0, now);
  expect(activeCounter(s).name).toBe('Hasbünallah');
  s = tapN(s, 5);
  expect(activeCounter(s).laps).toBe(0);
  s = setTarget(s, 3, now);
  expect(activeCounter(s).count).toBe(2);
  const id = s.activeId;
  s = removeCustom(s, id);
  expect(s.counters.some((c) => c.id === id)).toBe(false);
  expect(s.lifetime).toBe(5);
  expect(removeCustom(s, 'tevhid')).toBe(s);
});

test('tesbihat: 33 Sübhanallah, 33 Elhamdülillah, 33 Allahu ekber art arda; toplama sayılır', () => {
  let s = initialZikirState(now);
  const said: string[] = [];
  let finished = 0;
  for (let i = 0; i < 99; i++) {
    const r = tesbihatTap(s);
    said.push(r.said);
    if (r.finished) finished++;
    s = r.state;
  }
  expect([said[0], said[32], said[33], said[66], said[98]]).toEqual(['Sübhanallah', 'Sübhanallah', 'Elhamdülillah', 'Allahu ekber', 'Allahu ekber']);
  expect(finished).toBe(1);
  expect(s.tesbihat).toEqual({ phase: 3, count: 0, rounds: 1 });
  expect(tesbihatDone(s.tesbihat)).toBe(99);
  expect(s.lifetime).toBe(99);
  // geri al: bitmiş turdan son Allahu ekber'e döner
  s = tesbihatUndo(s);
  expect(s.tesbihat).toEqual({ phase: 2, count: 32, rounds: 0 });
  // yeni tur baştan
  s = tesbihatTap(tesbihatTap(s).state).state;
  expect(s.tesbihat).toEqual({ phase: 0, count: 1, rounds: 1 });
  s = tesbihatUndo(s);
  s = tesbihatUndo(s);
  expect(s.tesbihat).toEqual({ phase: 0, count: 0, rounds: 1 }); // bitmiş tura geri dönülmez
  expect(tesbihatReset(s).tesbihat).toEqual({ phase: 0, count: 0, rounds: s.tesbihat.rounds });
});

test('eski kayıttaki tesbihat sayaçları zikirmatikten çıkar, toplam korunur', () => {
  const r = normalizeZikirState({ counters: [{ id: 'subhanallah', name: 'Sübhanallah', target: 33, count: 3, laps: 0, total: 40 }], lifetime: 0 }, now);
  expect(r.counters.some((c) => c.id === 'subhanallah')).toBe(false);
  expect(r.lifetime).toBe(40);
  expect(r.tesbihat).toEqual({ phase: 0, count: 0, rounds: 0 });
});

test('uzun özel zikir adı 200 karaktere kadar tam kaydedilir', () => {
  const now = 1_700_000_000_000;
  const long = "Lâ ilâhe illallâh vela na'budu illa iyyah muhlisine lehud-din velev kerihel kafirun.";
  const s = addCustom(initialZikirState(now), `  ${long}\n`, 33, now);
  expect(activeCounter(s).name).toBe(long);
  const huge = addCustom(initialZikirState(now), 'a'.repeat(300), 33, now);
  expect(activeCounter(huge).name.length).toBe(200);
});
