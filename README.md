# Hayya

Namaz takibi, seri, arkadaşlarla ortak seri ve günlük bilgi yarışması. Maskot: **Miraç** (takkeli, kıble pusulalı ve tesbihli yeşil-altın seccade).

React Native + Expo uygulaması önce **cihazda** çalışır (offline öncelikli), bağlantı olunca **Supabase**'e senkron olur (5. aşama). Sunucu ayarlanmamışsa uygulama tamamen yerel çalışır; arkadaş ekranları örnek veri gösterir. Reklam, premium ve bağış şeffaflığı 6. aşamada eklendi.

## Çalıştırma

```bash
npm install
npx expo start          # Expo Go ya da geliştirme build'i
npm test                # alan mantığı testleri (jest)
npm run test:db         # sunucu (SQL) testleri, yerel Postgres gerekir: aşağıya bakın
npm run typecheck
npx expo lint
```

Kamera, bildirimler ve SQLite yerel modüller içerdiği için gerçek cihazda bir geliştirme build'i önerilir: `npx expo run:android` / `npx expo run:ios` ya da `npx eas-cli@latest build --profile development`.

## Yapı

```
src/
  app/            Expo Router ekranları (dosya = ekran)
    (tabs)/       Bugün, Takvim, Yarışma, Arkadaşlar, Profil
    onboarding/   O1–O5
    ayarlar/      S1–S4
  domain/         Saf iş kuralları + testler (namaz günü, seri, XP, rozet, görev, bildirim planı, kıble, Aladhan)
  data/           SQLite (expo-sqlite), outbox, vakit önbelleği, seccade kanıtı dosyaları
  services/       Bildirimler, Supabase bağlantısı, outbox senkronu, arkadaş/ortak seri, yarışma motoru
  state/          AppProvider: günlük anlık durum, seri kapatma, rozet değerlendirme
  content/        Bildirim metinleri, 50 soru, 81 il, örnek arkadaş verisi
  components/     Miraç (react-native-svg + Animated), kartlar, alt sayfa, kutlama
supabase/
  migrations/     Şema, sunucu fonksiyonları, RLS, depolama (sırayla uygulanır)
  functions/      Edge Functions: purge-proofs, nudge-push, delete-account, admob-ssv, revenuecat-webhook
  admin/          Aylık gelir kapanışı şablonu
  seed.sql        50 soru (draft), scripts/gen-question-seed.js üretir
  tests/          SQL testleri ve Supabase taklidi (yalnızca yerel)
```

## Temel kurallar (ürün planından)

- **Namaz günü** İmsak'tan ertesi İmsak'a kadardır. Güneş bilgi amaçlıdır, işaretlenmez.
- **Vaktinde** yalnızca vakit içindeyken, **kaza** vakit çıktıktan sonra ertesi İmsak'a kadar işaretlenir. 10 dk içinde geri alınabilir.
- **Seri**: 5/5 (kaza dahil) +1. Eksik günde dondurucu (haftada en fazla 1, envanterde en fazla 2) otomatik kullanılır; yoksa sıfırlanır. Mazeret günü seriyi korur, artırmaz, dondurucu harcamaz.
- **XP**: vaktinde 10, cemaat +5, kaza 5, gün tamam +20, mükemmel gün +10, seri eşikleri 7/30/100/365. Seviye eşiği `75 × n × (n − 1)`.
- **Vakitler**: Aladhan, Diyanet yöntemi (method 13). İnternet yoksa `adhan` kütüphanesinin Turkey yöntemiyle cihazda hesaplanır. Aladhan'daki `Fajr` alanı Diyanet'in İmsak'ıdır.
- **Bildirimler** tamamen yereldir; önümüzdeki ~2 gün için en fazla 48 bildirim kurulur (iOS sınırı 64). Mazeret modunda namaz bildirimi gitmez, Miraç Kandili'ne denk gelen günlerde komik bildirim gitmez, sessiz saatlere uyulur, komik metinler 14 gün içinde tekrarlanmaz.
- **Mazeret sebebi** yalnızca cihazda (`local_excuse_reason`) kalır; outbox'a sebepsiz "mazeretli gün" gider.
- **Seccade kanıtı** (ortak seri, isteğe bağlı): gruptaki herkes onay verirse açılır; yalnızca canlı kamera, vakit içinde ve "Kıldım"dan sonraki 15 dk; saat/vakit damgası; galeriye kaydedilmez; 24 saatte silinir; XP vermez; beğeni/yorum yok.
- **Cami check-in**: "Camide cemaatle kıldım" sonrası konum bir kez alınır; doğrulama (OSM camilerine ~75 m) 5. aşamada sunucuda.

## Sunucu (Supabase) kurulumu

1. supabase.com'da **Frankfurt (eu-central-1)** bölgesinde bir proje aç.
2. Authentication > Sign In / Providers altında **Allow anonymous sign-ins**'i aç. (Uygulama anonim hesapla başlar; Apple/Google/e-posta bağlama 7. aşamada.)
3. Şemayı kur: `npx supabase link --project-ref <ref>` ve `npx supabase db push`; sonra soruları yükle: SQL Editor'da `supabase/seed.sql`.
4. Edge Functions: `npx supabase functions deploy purge-proofs nudge-push delete-account live-countdown` ve gizli anahtarlar:
   `npx supabase secrets set CRON_SECRET=<rastgele> WEBHOOK_SECRET=<rastgele>`
5. Zamanlanmış işler (Integrations > Cron): saatte bir `purge-proofs`, dakikada bir `live-countdown` fonksiyonuna `x-cron-secret` başlığıyla POST. pg_cron açıksa cami kimliği temizliği migration ile kendiliğinden kurulur.
6. Database > Webhooks: `nudges` tablosuna INSERT olunca `nudge-push` fonksiyonuna `x-webhook-secret` başlığıyla POST.
7. Uygulama: `.env.example`'ı `.env` olarak kopyala, `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_ANON_KEY`'i doldur.

**Nasıl çalışır**

- Her işaret önce SQLite'a ve `outbox`'a yazılır. Uygulama açılınca ve her işaretten ~1,5 sn sonra `sync_push` ile toplu gönderilir; aynı iş iki kez gelse de tek satır olur.
- XP, seri, gün özeti ve ortak seri **sunucuda** hesaplanır (`close_days`, `close_friend_streak`). Cihaz iyimser gösterir, sunucunun değeri `server.state`'te tutulur.
- İstemci hiçbir puan tablosuna yazamaz (RLS + yetki). Arkadaşlar yalnızca ad ve "günü kapattı / kapatmadı" görür; mazeret ayrı görünmez.
- Yarışma: sunucuda **onaylı** (`review_status = 'approved'`) en az 7 soru varsa doğru şık cihaza önceden gitmez, puanı `answer_quiz` verir. Yoksa cihazdaki havuzla oynanır.
- Seccade fotoğrafı: `create_proof` kuralları kontrol eder (herkes onaylı, vaktinde, 15 dk), dosya özel `proofs` deposuna yüklenir, üyeler 5 dk'lık imzalı linkle görür, 24 saatte silinir.
- **Canlı sayaç (iPhone, Dynamic Island)**: vakit çıkmadan son 30 dk'da o vakit "Kıldım" işaretli değilse kilit ekranında ve adada geri sayım çıkar, dokununca uygulama açılır. Uygulama açıkken cihaz kendisi başlatır (`src/services/liveCountdown.ios.ts`); kapalıyken sunucu APNs "push-to-start" gönderir: uygulama önümüzdeki ~36 saatin vakit bitişlerini `set_live_countdown` ile yollar, `live-countdown` fonksiyonu dakikada bir vadesi gelenleri işaretlenmemişse başlatır. Gerekenler: Apple Developer'da APNs anahtarı (.p8) ve `npx supabase secrets set APNS_KEY_P8="$(cat AuthKey.p8)" APNS_KEY_ID=<id> APNS_TEAM_ID=<takım> APNS_BUNDLE_ID=app.hayya.mobile APNS_ENV=development` (TestFlight/App Store için `production`). Android'de şimdilik yok.
- **Sabah alarmı**: bildirim tabanlı (özel ses `sabah_alarm.wav`, iOS'ta "Time Sensitive", Android'de alarm kanalı). "Vakitle birlikte kaydır" açıksa alarm imsaka göre sabit fark korur (imsak 1 dk kayınca alarm da 1 dk kayar). Sessiz mod ve Odak modunu iOS'ta aşamaz; iOS 26 AlarmKit sonraki adım.
- Cami: konum yalnızca `verify_mosque_checkin` içinde kullanılır, hiçbir tabloya yazılmaz; cihazda da doğrulamadan sonra silinir. Cami listesi `mosques` tablosuna OpenStreetMap'ten yüklenmeli (henüz yüklenmedi).

## Gelir, premium ve bağış (6. aşama)

**Kurallar**
- Reklam yalnızca iki yerde: marketteki isteğe bağlı **ödüllü reklam** (günde 1 dondurucu, günde 3 × 20 XP) ve **yarışma sonuç ekranındaki** tek reklam alanı. Namaz takibi ekranlarında reklam yok. Reklamlar kişiselleştirilmez, içerik derecesi G.
- Ödülü **sunucu** verir: AdMob, izleme bitince `admob-ssv` fonksiyonunu imzalı çağırır; imza Google anahtarlarıyla doğrulanır, `grant_ad_reward` sınırları uygular. Aynı işlem iki kez ödül almaz. Reklam XP'si Namaz Yıldızları'na sayılmaz.
- **Premium** (RevenueCat): reklamsız + her ay 2 dondurucu (envanter en fazla 2). Takip, seri ve yarışma herkese ücretsiz.
- **Bağış uygulama içinde alınmaz.** "Bağış yap" yalnızca ortak kuruluşun sayfasını açar (`src/content/donation.ts`, kurum kesinleşince doldurulur).
- **Şeffaflık**: `revenue_months` satırında net kâr, %80 bağış ve %20 geliştirici payı veritabanında otomatik hesaplanır; zarar ayında bağış 0. Gider kalemleri ana toplamlarla tutmazsa ay yayınlanamaz. Yayınlanan aylar, dekont, makbuz ve saha raporları herkese açık; banka referansı gizli. Aylık iş akışı: `supabase/admin/aylik_kapanis.sql`.

**Kurulum**
1. AdMob: uygulama ve iki reklam birimi (ödüllü, banner) aç. `app.json` içindeki test uygulama kimliklerini kendi kimliklerinle değiştir; birim kimliklerini `.env`'e yaz. Ödüllü birimde "Server-side verification" adresi: `https://<proje>.functions.supabase.co/admob-ssv`.
2. RevenueCat: proje, `premium` entitlement'ı ve aylık/yıllık paketli bir offering aç; iOS/Android anahtarlarını `.env`'e yaz. Webhook: `revenuecat-webhook` URL'si, Authorization `Bearer <REVENUECAT_WEBHOOK_SECRET>`.
3. `npx supabase functions deploy admob-ssv revenuecat-webhook` ve `npx supabase secrets set REVENUECAT_WEBHOOK_SECRET=<rastgele>`.
4. Reklam ve abonelik yerel modül içerir: Expo Go'da kapalıdır, geliştirme build'inde çalışır.

**SQL testleri (yerel)**: Postgres 15+ ile `PGHOST=... PGUSER=... npm run test:db`. Test, Supabase'in auth/storage şemalarının küçük bir taklidini kurar, tüm migration'ları uygular ve seri, XP, RLS, ortak seri, dürtme, lig, yarışma, seccade kanıtı ve cami kurallarını dener.

## Hesap ve mağaza hazırlığı (7. aşama)

**Hesap**: Herkes misafir (anonim Supabase hesabı) olarak başlar. Ayarlar › Hesap'tan e-posta bağlanır; giriş şifresiz, e-postaya gelen 6 haneli kodla olur. Başka cihazda "Giriş yap" ile aynı hesaba dönülür, namaz kayıtları sunucudan geri yüklenir. Supabase › Auth › Email Templates içinde "Change Email Address" ve "Magic Link" şablonlarına `{{ .Token }}` eklenmeli.

**Derleme (EAS)**
1. `npx eas init` (app.json'a `extra.eas.projectId` yazar; push bildirimleri bunu ister).
2. Telefonda deneme: `npx eas build --profile preview --platform android` (APK) veya `--profile development` (dev client).
3. Mağaza: `npx eas build --profile production --platform all`, ardından `npx eas submit -p ios` / `-p android` (Android önce dahili test kanalına taslak gider).

**Mağaza ayarları**: sürüm 1.0.0, iOS gizlilik manifesti (izleme yok), `ITSAppUsesNonExemptEncryption` false, Android'de mikrofon ve galeri izinleri engelli. Simge ve açılış görseli Miraç'tan üretildi (`assets/images`). Mağaza metinleri, gizlilik etiketleri ve yayın listesi ayrı "mağaza paketi" dokümanında.

## Kontrol edilmesi gerekenler

- Aladhan'ın Diyanet yöntemi "experimental" işaretli; birkaç şehirde Diyanet'in resmi vakitleriyle karşılaştırılmalı.
- Dini günler Aladhan'ın Hicri takviminden türetiliyor; Diyanet takviminden 1 gün sapabilir.
- 50 soru ve bildirim metinleri ilahiyatçı onayından geçmeli. Sunucudaki sorular `draft` girer; onaydan sonra `approved` yapılınca yarışma sunucuya geçer.
- Mağaza metninde "%80 bağış" ifadesi hukuki ve mağaza incelemesinden geçmeden kullanılmamalı (Apple 2.3.1). Gazze vurgusunun AdMob reklam uygunluğuna etkisi kontrol edilmeli.
- 18 yaş altı kullanıcılar ve reklam: AdMob'da çocuklara yönelik ayarlar ve mağaza yaş sınıflandırması kontrol edilmeli.
- Bağış ortağı kurum ve bağış sayfası adresi henüz boş (`src/content/donation.ts`).
- Supabase bölgesi Frankfurt: yurt dışına veri aktarımı (KVKK) için hukuki dayanak gerekiyor.
- Sunucu tarafı yerel Postgres'te test edildi; gerçek bir Supabase projesinde uçtan uca henüz denenmedi (proje açılınca yapılmalı).
- KVKK aydınlatma ve açık rıza metinleri taslaktır; avukat onayı gerekiyor.
- İl koordinatları yaklaşıktır; ilçe listesi henüz yok.
