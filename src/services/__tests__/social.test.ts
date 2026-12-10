import { mapGroup } from '../social';
import { classifyResult } from '../sync';

jest.mock('../../data/db', () => ({ kvGet: jest.fn(), kvSet: jest.fn() }));
jest.mock('../../data/proofs', () => ({ getProofOptIn: jest.fn(), proofFile: jest.fn(), settleMosqueCheckin: jest.fn() }));
jest.mock('../../data/repo', () => ({}));
jest.mock('../supabase', () => ({ supabase: null, serverEnabled: false, ensureSession: jest.fn() }));
jest.mock('../notifications', () => ({ registerPushToken: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));

describe('sunucu yanıtları', () => {
  it('reddedilen işler kuyruktan çıkar, sunucu hatası tekrar denenir', () => {
    expect(classifyResult('ok')).toBe('done');
    expect(classifyResult('ok:true')).toBe('done');
    expect(classifyResult('rejected:day_closed')).toBe('done');
    expect(classifyResult('error:22P02')).toBe('retry');
  });

  it('ortak seride kendi durumun cihazdan gelir, mazeret ayrı görünmez', () => {
    const g = mapGroup(
      {
        id: 'g', name: 'Cuma ekibi', current: 3, longest: 5, my_status: 'active', proof_active: false, my_proof_consent: false,
        members: [
          { id: 'a', display_name: 'sunucudaki ad', avatar_color: '#000000', status: 'active', is_me: true, proof_consent: false, closed_today: false, mosque_today: false },
          { id: 'b', display_name: 'zeynep', avatar_color: '#6FBF8F', status: 'active', is_me: false, proof_consent: true, closed_today: true, mosque_today: true },
        ],
      },
      { name: 'Can', closedToday: true, doneCount: 5 },
    );
    expect(g.members[0]).toMatchObject({ name: 'Can', initial: 'C', closedToday: true, isMe: true });
    expect(g.members[1]).toMatchObject({ name: 'zeynep', initial: 'Z', closedToday: true, mosqueToday: true });
    expect(Object.keys(g.members[1])).not.toContain('excused');
  });
});
