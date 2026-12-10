/**
 * 36 rozet (3. aşama dokümanı). Rozetler varsayılan olarak yalnızca kullanıcıya görünür.
 * Bu aşamada sunucu olmadığı için sosyal ve ortak seri rozetleri "sunucu gerekli" olarak kilitli kalır.
 */
export interface BadgeStats {
  totalMarks: number;
  completeDays: number;
  onboardingDone: boolean;
  notificationsConfigured: boolean;
  longestStreak: number;
  comebackStreak: number; // seri koptuktan sonra ulaşılan en yüksek seri
  brokenOnce: boolean;
  freezesUsed: number;
  maxConsecutiveFajrOnTime: number;
  maxConsecutiveIshaOnTime: number;
  maxConsecutivePerfectDays: number;
  qadaCount: number;
  congregationCount: number;
  maxConsecutiveFridays: number;
  quizzesPlayed: number;
  quizPerfect: boolean;
  quizLightning: boolean;
  categoryCorrect: Record<string, number>;
  friendsCount: number;
  earlyFajrCount: number;
  mascotTaps: number;
  ramadanComplete: boolean;
  kadirComplete: boolean;
  kandilCompleteCount: number;
  bayramFajrOnTime: boolean;
  hijriNewYearInStreak: boolean;
}

export interface BadgeDef {
  code: string;
  category: string;
  name: string;
  how: string;
  xp: number;
  secret?: boolean;
  /** Kazanılmadan profilde kilitli gösterilmez (Cuma Buluşması). */
  hiddenUntilEarned?: boolean;
  /** Bu aşamada sunucu olmadan değerlendirilemiyor. */
  needsServer?: boolean;
  test?: (s: BadgeStats) => boolean;
  progress?: (s: BadgeStats) => [number, number];
}

const p = (v: number, max: number): [number, number] => [Math.min(v, max), max];

export const BADGES: BadgeDef[] = [
  { code: 'first_spark', category: 'Başlangıç', name: 'İlk Kıvılcım', how: 'İlk vakti işaretle', xp: 10, test: (s) => s.totalMarks >= 1 },
  { code: 'first_full_day', category: 'Başlangıç', name: 'İlk Tam Gün', how: 'Bir günün 5 vaktini tamamla', xp: 30, test: (s) => s.completeDays >= 1 },
  { code: 'meet_mirac', category: 'Başlangıç', name: "Miraç'la Tanış", how: "Onboarding'i bitir ve bildirimleri ayarla", xp: 10, test: (s) => s.onboardingDone && s.notificationsConfigured },

  { code: 'streak_7', category: 'Seri', name: 'Bir Hafta', how: '7 günlük seri', xp: 50, test: (s) => s.longestStreak >= 7, progress: (s) => p(s.longestStreak, 7) },
  { code: 'streak_40', category: 'Seri', name: 'Kırk Gün', how: '40 günlük seri', xp: 250, test: (s) => s.longestStreak >= 40, progress: (s) => p(s.longestStreak, 40) },
  { code: 'streak_100', category: 'Seri', name: 'İlk 100 Gün', how: '100 günlük seri', xp: 500, test: (s) => s.longestStreak >= 100, progress: (s) => p(s.longestStreak, 100) },
  { code: 'streak_365', category: 'Seri', name: 'Bir Yıl Işığı', how: '365 günlük seri', xp: 2000, test: (s) => s.longestStreak >= 365, progress: (s) => p(s.longestStreak, 365) },
  { code: 'comeback', category: 'Seri', name: 'Geri Dönüş', how: 'Seri koptuktan sonra yeniden 7 gün tamamla', xp: 50, test: (s) => s.brokenOnce && s.comebackStreak >= 7 },
  { code: 'ice_cold', category: 'Seri', name: 'Buz Gibi', how: 'İlk kez dondurucu ile seri kurtar', xp: 10, test: (s) => s.freezesUsed >= 1 },

  { code: 'fajr_7', category: 'Vakit', name: '7 Gün Sabah Namazı', how: '7 gün üst üste sabahı vaktinde kıl', xp: 70, test: (s) => s.maxConsecutiveFajrOnTime >= 7, progress: (s) => p(s.maxConsecutiveFajrOnTime, 7) },
  { code: 'fajr_30', category: 'Vakit', name: 'Sabah Yıldızı', how: '30 gün üst üste sabahı vaktinde kıl', xp: 300, test: (s) => s.maxConsecutiveFajrOnTime >= 30, progress: (s) => p(s.maxConsecutiveFajrOnTime, 30) },
  { code: 'isha_30', category: 'Vakit', name: 'Yatsı Nöbetçisi', how: '30 gün üst üste yatsıyı vaktinde kıl', xp: 200, test: (s) => s.maxConsecutiveIshaOnTime >= 30, progress: (s) => p(s.maxConsecutiveIshaOnTime, 30) },
  { code: 'perfect_week', category: 'Vakit', name: 'Mükemmel Hafta', how: '7 gün boyunca tüm vakitleri vaktinde kıl', xp: 150, test: (s) => s.maxConsecutivePerfectDays >= 7, progress: (s) => p(s.maxConsecutivePerfectDays, 7) },
  { code: 'perfect_month', category: 'Vakit', name: 'Mükemmel Ay', how: '30 gün boyunca tüm vakitleri vaktinde kıl', xp: 750, test: (s) => s.maxConsecutivePerfectDays >= 30, progress: (s) => p(s.maxConsecutivePerfectDays, 30) },
  { code: 'qada_10', category: 'Vakit', name: 'Telafi', how: '10 kaza namazını işaretle', xp: 30, test: (s) => s.qadaCount >= 10, progress: (s) => p(s.qadaCount, 10) },

  { code: 'jamaah_10', category: 'Cemaat', name: 'Cemaat Dostu', how: '10 kez cemaatle kıl', xp: 50, test: (s) => s.congregationCount >= 10, progress: (s) => p(s.congregationCount, 10) },
  { code: 'jamaah_100', category: 'Cemaat', name: 'Cami Yolu', how: '100 kez cemaatle kıl', xp: 300, test: (s) => s.congregationCount >= 100, progress: (s) => p(s.congregationCount, 100) },
  { code: 'friday_4', category: 'Cemaat', name: 'Cuma Buluşması', how: '4 Cuma üst üste Cuma namazını işaretle', xp: 100, hiddenUntilEarned: true, test: (s) => s.maxConsecutiveFridays >= 4 },

  { code: 'ramadan', category: 'Özel dönemler', name: 'Ramazan Savaşçısı', how: 'Ramazan boyunca her gün 5/5 (mazeret günleri hariç)', xp: 1000, test: (s) => s.ramadanComplete },
  { code: 'kadir', category: 'Özel dönemler', name: 'Kadir Gecesi', how: "Kadir Gecesi'ne denk gelen namaz gününü tamamla", xp: 100, test: (s) => s.kadirComplete },
  { code: 'kandil_5', category: 'Özel dönemler', name: 'Kandil Işığı', how: '5 kandil gecesinin namaz gününü tamamla', xp: 200, test: (s) => s.kandilCompleteCount >= 5, progress: (s) => p(s.kandilCompleteCount, 5) },
  { code: 'bayram_fajr', category: 'Özel dönemler', name: 'Bayram Sabahı', how: 'Bayram gününün sabah namazını vaktinde kıl', xp: 50, test: (s) => s.bayramFajrOnTime },
  { code: 'hijri_new_year', category: 'Özel dönemler', name: 'Yeni Yıl, Yeni Sayfa', how: 'Hicri yılbaşını seri devam ederken karşıla', xp: 50, test: (s) => s.hijriNewYearInStreak },

  { code: 'quiz_first', category: 'Yarışma', name: 'İlk Yarışma', how: 'Günlük yarışmayı ilk kez oyna', xp: 10, test: (s) => s.quizzesPlayed >= 1 },
  { code: 'quiz_perfect', category: 'Yarışma', name: 'Tam İsabet', how: 'Bir yarışmada tüm soruları doğru bil', xp: 50, test: (s) => s.quizPerfect },
  { code: 'quiz_lightning', category: 'Yarışma', name: 'Şimşek', how: 'Bir yarışmada tüm soruları 5 saniyenin altında doğru bil', xp: 75, test: (s) => s.quizLightning },
  { code: 'quiz_30', category: 'Yarışma', name: 'Ayın Yarışmacısı', how: '30 gün yarışmaya katıl', xp: 200, test: (s) => s.quizzesPlayed >= 30, progress: (s) => p(s.quizzesPlayed, 30) },
  { code: 'quiz_siyer', category: 'Yarışma', name: 'Siyer Meraklısı', how: 'Siyer kategorisinde 50 doğru cevap', xp: 150, test: (s) => (s.categoryCorrect.siyer ?? 0) >= 50, progress: (s) => p(s.categoryCorrect.siyer ?? 0, 50) },
  { code: 'quiz_kuran', category: 'Yarışma', name: 'Kıssa Dinleyicisi', how: "Kur'an kıssaları kategorisinde 50 doğru cevap", xp: 150, test: (s) => (s.categoryCorrect.kuran ?? 0) >= 50, progress: (s) => p(s.categoryCorrect.kuran ?? 0, 50) },

  { code: 'first_friend', category: 'Sosyal', name: 'İlk Namazdaş', how: 'İlk arkadaşını ekle', xp: 20, needsServer: true },
  { code: 'together_7', category: 'Sosyal', name: 'Birlikte 7', how: 'Bir ortak seride 7 güne ulaş', xp: 70, needsServer: true },
  { code: 'together_30', category: 'Sosyal', name: 'Birlikte 30', how: 'Bir ortak seride 30 güne ulaş', xp: 300, needsServer: true },
  { code: 'good_cause', category: 'Sosyal', name: 'Hayra Vesile', how: 'Dürttüğün arkadaş 10 kez aynı gün gününü kapatsın', xp: 100, needsServer: true },

  { code: 'early_bird', category: 'Gizli', name: 'Erken Kuş', how: 'Sabahı vakit girdikten sonraki ilk 15 dakikada 10 kez işaretle', xp: 50, secret: true, test: (s) => s.earlyFajrCount >= 10 },
  { code: 'mirac_friend', category: 'Gizli', name: "Miraç'ın Dostu", how: "Bugün ekranında Miraç'a 50 kez dokun", xp: 10, secret: true, test: (s) => s.mascotTaps >= 50 },
  { code: 'full_squad', category: 'Gizli', name: 'Tam Kadro', how: '5 kişilik ortak seride herkes 30 gün boyunca günü kapatsın', xp: 300, secret: true, needsServer: true },
];

export function newlyEarned(stats: BadgeStats, earned: Set<string>): BadgeDef[] {
  return BADGES.filter((b) => !earned.has(b.code) && !b.needsServer && b.test?.(stats));
}
