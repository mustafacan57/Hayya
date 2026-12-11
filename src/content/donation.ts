// Bağış ortağı. Kesin karar Can'da (şimdilik Diyanet tarafı, muhtemelen Türkiye Diyanet Vakfı).
// Kurum ve bağış sayfası kesinleşince doldurulur; boşken "Bağış yap" butonu kapalı görünür.
// Uygulama içinde bağış/ödeme ALINMAZ: buton yalnızca kurumun kendi sayfasını tarayıcıda açar
// (Apple 3.2.1(vi) / 3.2.2(iv), Google Play ödeme politikası, 2860 sayılı Yardım Toplama Kanunu).
export const DONATION_PARTNER: { name: string | null; donateUrl: string | null } = {
  name: null,
  donateUrl: null,
};

export const DONATION_SHARE = 0.8;
