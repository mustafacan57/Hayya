// Kaynak: 3. aşama dokümanı "Hayya: bildirimler, soru havuzu ve rozetler".
// Başlık en fazla 40, metin en fazla 110 karakter. {seri}, {seri+1}, {ad}, {grup} uygulama tarafından doldurulur.
import { PrayerKey } from '../domain/types';

export interface NotificationText {
  title: string;
  body: string;
}

export interface PrayerTexts {
  entry: NotificationText[];
  last30: NotificationText[];
  humor: NotificationText[];
}

export const PRAYER_TEXTS: Record<PrayerKey, PrayerTexts> = {
  fajr: {
    entry: [
      {
        title: "Sabah vakti girdi",
        body: "Güne en güzel başlangıç seni bekliyor. Miraç hazır, sıra sende."
      },
      {
        title: "Hayırlı sabahlar",
        body: "Sabah namazı vakti. Bir abdest, iki rekat ve gün senin."
      }
    ],
    last30: [
      {
        title: "Sabaha 30 dk kaldı",
        body: "Güneş doğmadan yetişebilirsin. Miraç kapıda bekliyor."
      },
      {
        title: "Son çağrı",
        body: "Sabah vaktinin çıkmasına yarım saat var. Kalk, pişman olmazsın."
      }
    ],
    humor: [
      {
        title: "Miraç uyanık, ya sen?",
        body: "Ben çoktan serildim, kıbleye döndüm. Sen hâlâ yorganla pazarlıkta mısın?"
      },
      {
        title: "Alarmı kim kapattı?",
        body: "Telefonun \"5 dk daha\" diyor, Miraç \"seri\" diyor. Kimi dinleyeceksin?"
      },
      {
        title: "Yastık seni rehin aldı",
        body: "Yastıkla aranızdaki bu ilişkiyi konuşmamız lazım. Önce sabah, sonra konuşuruz."
      },
      {
        title: "Dramatik duyuru",
        body: "Püsküllerim titriyor. Hayır, rüzgâr değil, serinin kaybolma ihtimali."
      },
      {
        title: "Horozlar kalktı bile",
        body: "Mahallenin horozu senden önce uyandı. Bunu ona yediremezsin."
      },
      {
        title: "{seri} günlük emek",
        body: "Bu seriyi bir yorgan için mi bırakacağız? Miraç buna izin vermez."
      },
      {
        title: "Sabah sporu",
        body: "Yataktan kalkmak da spor sayılır. Abdest de cabası. Hadi!"
      },
      {
        title: "Miraç ağlamak üzere",
        body: "Ağlamayacağım... ağlamayacağım... Sen sadece kalk, yeter."
      },
      {
        title: "Uyku modu: kapalı",
        body: "Rüyada kalkmak sayılmıyor, kontrol ettim. Bu sefer gerçekten kalk!"
      },
      {
        title: "Günaydın yıldızı",
        body: "Sabahı kılanlar kulübüne bugün de katıl. Kapı açık, kahve sonra."
      }
    ]
  },
  dhuhr: {
    entry: [
      {
        title: "Öğle vakti girdi",
        body: "Günün ortasında küçük bir mola: öğle namazı vakti."
      },
      {
        title: "Bir nefes al",
        body: "İşin, dersin bekleyebilir. Öğle namazı için birkaç dakika ayır."
      }
    ],
    last30: [
      {
        title: "Öğleye 30 dk kaldı",
        body: "İkindi girmeden öğleyi kılmaya yetişirsin. Miraç sayıyor."
      },
      {
        title: "Öğle bitmek üzere",
        body: "Yarım saatin var. Toplantı bitti mi? Bitmediyse de çık bence."
      }
    ],
    humor: [
      {
        title: "Yemek mi, öğle mi?",
        body: "Önce öğle, sonra yemek. Lahmacun soğumaz, merak etme. Etse de yenir."
      },
      {
        title: "Toplantı uzadı mı?",
        body: "Toplantılar sonsuz, öğle vakti değil. Miraç bunu yazdı, imzaladı."
      },
      {
        title: "Miraç kıskandı",
        body: "Excel'e 3 saat bakıyorsun, bana 5 dakika ayıramıyor musun?"
      },
      {
        title: "Teneffüs zili",
        body: "Ders arası, öğle arası, hangi arası olursa. Sıradaki durak: seccade."
      },
      {
        title: "Seri alarmı",
        body: "Bugünkü serin öğlede takıldı. Miraç'ın püskülleri endişeden birbirine girdi."
      },
      {
        title: "Kısa bir mola",
        body: "Kahve molası 15 dk sürüyor, öğle 5 dk. Matematik senden yana."
      },
      {
        title: "Bildirim numara 2",
        body: "İlk bildirime \"sonra\" dedin. Miraç sonra kelimesini sevmiyor."
      },
      {
        title: "Masa başı kahraman",
        body: "Sandalyeden kalk, belin de teşekkür edecek, Miraç da."
      },
      {
        title: "Dramatik an",
        body: "Miraç pencereden bakıp hüzünlü bir şarkı mırıldanıyor. Sebebi sensin."
      },
      {
        title: "Öğle yetişir",
        body: "Henüz geç değil. Bir dakikan var mı? O zaman öğleye de var."
      }
    ]
  },
  asr: {
    entry: [
      {
        title: "İkindi vakti girdi",
        body: "Günün yorgunluğu bir secdeyle hafifler. İkindi vakti."
      },
      {
        title: "İkindi seni bekliyor",
        body: "Çay demlenirken ikindiyi kılmak için ideal zaman."
      }
    ],
    last30: [
      {
        title: "İkindiye 30 dk kaldı",
        body: "Akşam girmeden ikindiyi yakala. Miraç kronometreyi tuttu."
      },
      {
        title: "Güneş batıyor",
        body: "İkindinin çıkmasına yarım saat var. Bugünü yarım bırakma."
      }
    ],
    humor: [
      {
        title: "Çay demlendi",
        body: "Çay hazır, simit hazır, bir ikindi eksik. Tabloyu tamamla."
      },
      {
        title: "Miraç yoruldu",
        body: "Bütün gün seni bekledim, sen de bir ikindi kıl ki ikimiz de rahatlayalım."
      },
      {
        title: "3/5 sendromu",
        body: "Günün ortasında kaybolanlar kulübüne katılma. İkindi seni çağırıyor."
      },
      {
        title: "Dizi bekleyebilir",
        body: "Bölüm bitmez, ikindi biter. Bu bir Miraç gerçeği."
      },
      {
        title: "Seri tehlikede",
        body: "Serin ince bir ipte yürüyor. İpi tutan şey bir ikindi."
      },
      {
        title: "Kaçış yok",
        body: "Saklambaç oynamıyoruz ama ikindi seni arıyor. Sobe!"
      },
      {
        title: "Arkadaşların önde",
        body: "Ortak serideki arkadaşların seni bekliyor. Geride kalma, ikindi tam zamanı."
      },
      {
        title: "Miraç'ın itirafı",
        body: "Söylemek zor ama... ikindide bırakılan seriler benim kâbusum."
      },
      {
        title: "Küçük adım",
        body: "Bugün büyük işler yapmana gerek yok. Sadece ikindi."
      },
      {
        title: "Uyuklama alarmı",
        body: "Kanepe çok rahat, biliyorum. Bir abdest uykuyu da kaçırır."
      }
    ]
  },
  maghrib: {
    entry: [
      {
        title: "Akşam vakti girdi",
        body: "Günün telaşı bitti. Akşam namazıyla huzurla kapat."
      },
      {
        title: "Hayırlı akşamlar",
        body: "Akşam namazı vakti. Vakti kısa, şimdi kılmak en güzeli."
      }
    ],
    last30: [
      {
        title: "Akşama 30 dk kaldı",
        body: "Akşam vakti kısadır. Yatsı girmeden yetiş."
      },
      {
        title: "Akşam kaçmasın",
        body: "Yarım saatin var. Sofradan önce bir secde?"
      }
    ],
    humor: [
      {
        title: "Trafikte misin?",
        body: "Trafik akmıyor ama vakit akıyor. Eve varınca ilk durak: akşam."
      },
      {
        title: "Sofra kuruldu",
        body: "Önce akşam, sonra çorba. Çorba biraz bekleyebilir, akşam bekleyemez."
      },
      {
        title: "Akşam vakti kısadır",
        body: "Miraç kum saatini çevirdi. Kumlar senin için akıyor."
      },
      {
        title: "4. perde",
        body: "Günün son perdelerine geldik. Akşamı kaçırırsan oyun yarım kalır."
      },
      {
        title: "Miraç'ın planı",
        body: "Plan basit: akşam, yemek, yatsı, mutlu son. Bozma bu planı."
      },
      {
        title: "Seri titriyor",
        body: "Miraç'ın püskülleri akşam rüzgârından değil, senden titriyor."
      },
      {
        title: "Eve hoş geldin",
        body: "Ayakkabıları çıkardın mı? Sıradaki adım: abdest."
      },
      {
        title: "Mini görev",
        body: "Bugünkü mini görev: akşamı vaktinde kıl. Ödül: Miraç'ın kocaman gülüşü."
      },
      {
        title: "Bekliyorum",
        body: "Odanın köşesinde biri seni bekliyor. Adı Miraç, derdi sen."
      },
      {
        title: "Az kaldı",
        body: "5 vakitten 4'üncüsü burada. Bitiş çizgisi görünüyor."
      }
    ]
  },
  isha: {
    entry: [
      {
        title: "Yatsı vakti girdi",
        body: "Günü yatsıyla tamamla. Serin bir adım kaldı."
      },
      {
        title: "Günün son vakti",
        body: "Yatsı namazı vakti. Kılınca bugün tamam olacak."
      }
    ],
    last30: [
      {
        title: "Gün bitmek üzere",
        body: "Bugünü kapatmak için son fırsatların yaklaşıyor. Yatsı seni bekliyor."
      },
      {
        title: "Son hatırlatma",
        body: "Seri için son çağrı. Miraç uyumadan önce seni görmek istiyor."
      }
    ],
    humor: [
      {
        title: "Dizi bölümü bitti mi?",
        body: "\"Bir bölüm daha\" deme. Önce yatsı, sonra istersen sezon finali."
      },
      {
        title: "Telefonu kaydırma",
        body: "Kaçıncı video bu? Miraç saymayı bıraktı. Sıradaki video yerine yatsı?"
      },
      {
        title: "Uyumadan önce",
        body: "Dişlerini fırçalamadan önce son bir durak: yatsı. Söz, kısa sürer."
      },
      {
        title: "4/5 ve bir yatsı",
        body: "Günü tamamlamaya bir yatsı kaldı. Kutlama konfetisi hazır bekliyor."
      },
      {
        title: "Miraç uyuyamıyor",
        body: "Seri tamamlanmadan gözüme uyku girmiyor. Bana yardım et."
      },
      {
        title: "Gece yarısı draması",
        body: "Miraç terliklerini çıkardı ama yatmıyor. Seni bekliyor."
      },
      {
        title: "Rekor kapıda",
        body: "Bu yatsıyla serin {seri+1} gün olacak. Rekoruna bir gün daha yaklaşıyorsun."
      },
      {
        title: "Yarın sabah pişmanlık",
        body: "Yarın sabah \"keşke\" demek istemezsin. Bu gece yatsı, yarın gülümseme."
      },
      {
        title: "Bitiş çizgisi",
        body: "Maratonun son metresi. Koşmana gerek yok, bir yatsı yeter."
      },
      {
        title: "Miraç'tan iyi geceler",
        body: "Yatsıyı kıl, sonra rahat uyu. Ben de köşeme dürülüp yatacağım ama gururla."
      }
    ]
  }
};

export const SOCIAL_TEXTS: { kind: string; title: string; body: string }[] = [
  {
    kind: "Dürtme (gelen)",
    title: "{ad} seni dürttü",
    body: "Ortak seri titriyor. Bugünü kapatırsan {grup} rahat bir nefes alacak."
  },
  {
    kind: "Dürtme (gelen)",
    title: "{ad}'dan bir kıvılcım",
    body: "\"Hadi, seni bekliyoruz!\" Miraç mesajı ulaştırdı, gerisi sende."
  },
  {
    kind: "Dürtme (gelen)",
    title: "Sana bir dürtme var",
    body: "{ad} ortak seriniz için sana güveniyor. Hayal kırıklığına uğratma."
  },
  {
    kind: "Dürtme (gelen)",
    title: "Grup seni çağırıyor",
    body: "{grup} grubunda herkes günü kapattı, bir tek sen kaldın."
  },
  {
    kind: "Ortak seri tehlikede",
    title: "{grup} serisi tehlikede",
    body: "Ortak serinizin {seri}. günü bu gece kurtarılabilir. Hepinize kolay gelsin."
  },
  {
    kind: "Ortak seri tehlikede",
    title: "Takım ruhu",
    body: "Takım oyunu bu: biri durursa herkes durur. Bugün sen dur(ma)."
  },
  {
    kind: "Ortak seri arttı",
    title: "Ortak seri: {seri} gün",
    body: "{grup} bugün de tam kadro! Miraç hepinizle gurur duyuyor."
  },
  {
    kind: "Ortak seri arttı",
    title: "Birlikte daha güçlü",
    body: "{seri} gündür birlikte. Böyle devam, Miraç sizi alkışlıyor."
  },
  {
    kind: "Ortak seri dondu",
    title: "Dondurucu devrede",
    body: "Bir arkadaşınız dün yetişemedi ama ortak dondurucu serinizi korudu."
  },
  {
    kind: "Arkadaş isteği",
    title: "{ad} seni ekledi",
    body: "Namazdaş olmak ister misin? Birlikte seri tutabilirsiniz."
  },
  {
    kind: "Yarışma açıldı",
    title: "Günün yarışması başladı",
    body: "Bugünün 7 sorusu hazır. Arkadaşların seni geçmeden oyna!"
  },
  {
    kind: "Yarışma: arkadaş geçti",
    title: "{ad} seni geçti!",
    body: "Yarışmada {ad} önde. Rövanş yarın, ama bugün de bir şansın var."
  },
  {
    kind: "Gün tamam",
    title: "Beşte beş!",
    body: "Bugünün 5 vakti tamam. Serin {seri} gün oldu, Miraç terlikleriyle havaya zıpladı."
  },
  {
    kind: "Kilometre taşı",
    title: "{seri} günlük seri!",
    body: "Bir rozet kazandın. Miraç sana özel bir dans hazırladı (ritim duygusu yok)."
  },
  {
    kind: "Seri koptu (sabah)",
    title: "Yeniden başlıyoruz",
    body: "Dün yetişemedin, olur. Bugün yeni bir gün ve ilk vakit seni bekliyor."
  },
  {
    kind: "Dondurucu kullanıldı",
    title: "Seri kurtarıldı",
    body: "Dondurucu dün serini korudu. Kılınamayan namazı kaza etmeyi unutma."
  }
];
