# Hayya

Namaz takibi, seri, arkadaşlarla ortak seri ve günlük bilgi yarışması. Maskot: **Miraç** (takkeli, kıble pusulalı ve tesbihli yeşil-altın seccade).

Bu depo 4. aşamadır: React Native + Expo uygulaması **yerel veriyle** çalışır. Backend (Supabase) 5. aşamada, reklam ve gelir (AdMob, RevenueCat) 6. aşamada eklenecek.

## Çalıştırma

```bash
npm install
npx expo start          # Expo Go ya da geliştirme build'i
npm test                # alan mantığı testleri (jest)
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
  services/       Yerel bildirim zamanlama (expo-notifications)
  state/          AppProvider: günlük anlık durum, seri kapatma, rozet değerlendirme
  content/        Bildirim metinleri, 50 soru, 81 il, örnek arkadaş verisi
  components/     Miraç (react-native-svg + Animated), kartlar, alt sayfa, kutlama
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

## 5. aşamaya devredilenler

- `outbox` tablosundaki işler (prayer_log, excused_day, proof_photo, mosque_checkin, friend_streak) Supabase'e upsert edilecek.
- XP, seri ve rozetler şu an cihazda iyimser hesaplanıyor; sunucu tetikleyicileri kesin değeri verecek.
- Yarışma soruları ve doğru şık şu an cihazda; Edge Function'a taşınacak.
- Arkadaşlar, ortak seri, lig ve sıralama ekranları örnek veriyle çalışıyor (ekranda "örnek veri" yazar).

## Kontrol edilmesi gerekenler

- Aladhan'ın Diyanet yöntemi "experimental" işaretli; birkaç şehirde Diyanet'in resmi vakitleriyle karşılaştırılmalı.
- Dini günler Aladhan'ın Hicri takviminden türetiliyor; Diyanet takviminden 1 gün sapabilir.
- 50 soru ve bildirim metinleri ilahiyatçı onayından geçmeli. Sabah komik metni "Ben bütün gece yandım" eski kandil maskotundan kalmış olabilir (Miraç için gece kelime oyunu kuralına takılıyor).
- KVKK aydınlatma ve açık rıza metinleri taslaktır; avukat onayı gerekiyor.
- İl koordinatları yaklaşıktır; ilçe listesi henüz yok.
