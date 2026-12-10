// Kaynak: 3. aşama dokümanı, 50 soruluk havuz. Hepsi review_status = draft:
// yayından önce ilahiyatçı onayı gerekir (özellikle 12 ve 47 numaralı sorular).
// 5. aşamada sorular sunucuya taşınacak ve doğru şık istemciye gönderilmeyecek.

export type QuestionCategory = 'siyer' | 'kuran' | 'fikih' | 'dini_gunler' | 'ahlak';

export interface Question {
  id: number;
  category: QuestionCategory;
  text: string;
  choices: string[];
  correct: number;
  explanation: string;
  source: string;
}

export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  siyer: 'Siyer',
  kuran: "Kur'an ve kıssalar",
  fikih: 'Fıkıh temelleri',
  dini_gunler: 'Dini günler',
  ahlak: 'Ahlak',
};

export const QUESTIONS: Question[] = [
  {
    id: 1,
    category: "siyer",
    text: "Peygamber Efendimiz hangi şehirde doğdu?",
    choices: [
      "Medine",
      "Mekke",
      "Taif",
      "Kudüs"
    ],
    correct: 1,
    explanation: "Peygamberimiz Mekke'de doğdu.",
    source: "Siyer kaynakları; DIA \"Muhammed\" maddesi"
  },
  {
    id: 2,
    category: "siyer",
    text: "Peygamberimizin annesinin adı nedir?",
    choices: [
      "Âmine",
      "Hatice",
      "Halime",
      "Fâtıma"
    ],
    correct: 0,
    explanation: "Annesi Âmine binti Vehb'dir.",
    source: "DIA \"Âmine\""
  },
  {
    id: 3,
    category: "siyer",
    text: "Peygamberimizin babasının adı nedir?",
    choices: [
      "Ebu Tâlib",
      "Abdülmuttalib",
      "Abdullah",
      "Hamza"
    ],
    correct: 2,
    explanation: "Babası Abdullah, Peygamberimiz doğmadan vefat etti.",
    source: "DIA \"Abdullah b. Abdülmuttalib\""
  },
  {
    id: 4,
    category: "siyer",
    text: "Peygamberimizin süt annesi kimdir?",
    choices: [
      "Hatice",
      "Aişe",
      "Fâtıma",
      "Halime"
    ],
    correct: 3,
    explanation: "Çocukluğu süt annesi Halime'nin yanında, Benî Sa'd yurdunda geçti.",
    source: "DIA \"Halime\""
  },
  {
    id: 5,
    category: "siyer",
    text: "İlk vahiy hangi mağarada geldi?",
    choices: [
      "Sevr",
      "Hira",
      "Uhud",
      "Arafat"
    ],
    correct: 1,
    explanation: "İlk ayetler Nur Dağı'ndaki Hira mağarasında indi.",
    source: "Buhârî, Bedü'l-vahy 3"
  },
  {
    id: 6,
    category: "siyer",
    text: "Hicret yolculuğunda Peygamberimiz hangi mağarada saklandı?",
    choices: [
      "Hira",
      "Kehf",
      "Sevr",
      "Uhud"
    ],
    correct: 2,
    explanation: "Peygamberimiz ve Hz. Ebubekir Sevr mağarasında üç gün saklandı.",
    source: "Tevbe 9/40; siyer kaynakları"
  },
  {
    id: 7,
    category: "siyer",
    text: "Hicrette Peygamberimizin yol arkadaşı kimdi?",
    choices: [
      "Hz. Ömer",
      "Hz. Ali",
      "Hz. Osman",
      "Hz. Ebubekir"
    ],
    correct: 3,
    explanation: "Hz. Ebubekir hicrette Peygamberimize eşlik etti.",
    source: "Tevbe 9/40 tefsirleri"
  },
  {
    id: 8,
    category: "siyer",
    text: "İlk Müslüman olan kadın kimdir?",
    choices: [
      "Hz. Hatice",
      "Hz. Aişe",
      "Hz. Sümeyye",
      "Hz. Fâtıma"
    ],
    correct: 0,
    explanation: "Peygamberimizin eşi Hz. Hatice ilk iman eden kişidir.",
    source: "DIA \"Hatice\""
  },
  {
    id: 9,
    category: "siyer",
    text: "Medine'nin hicretten önceki adı nedir?",
    choices: [
      "Taif",
      "Yesrib",
      "Hayber",
      "Bedir"
    ],
    correct: 1,
    explanation: "Şehrin eski adı Yesrib'dir; hicretten sonra Medine diye anıldı.",
    source: "Ahzab 33/13"
  },
  {
    id: 10,
    category: "siyer",
    text: "Peygamberimiz hangi şehirde vefat etti?",
    choices: [
      "Mekke",
      "Kudüs",
      "Medine",
      "Taif"
    ],
    correct: 2,
    explanation: "Peygamberimiz Medine'de vefat etti ve orada defnedildi.",
    source: "Siyer kaynakları"
  },
  {
    id: 11,
    category: "siyer",
    text: "Bedir Savaşı hicretin kaçıncı yılında oldu?",
    choices: [
      "1",
      "2",
      "5",
      "8"
    ],
    correct: 1,
    explanation: "Bedir Savaşı hicretin 2. yılında, Ramazan ayında yapıldı.",
    source: "DIA \"Bedir Gazvesi\""
  },
  {
    id: 12,
    category: "siyer",
    text: "\"Şehitlerin efendisi\" olarak anılan Peygamber amcası kimdir?",
    choices: [
      "Hz. Abbas",
      "Ebu Tâlib",
      "Hz. Hamza",
      "Ebu Leheb"
    ],
    correct: 2,
    explanation: "Hz. Hamza Uhud'da şehit düştü ve \"Seyyidüş-şüheda\" diye anıldı.",
    source: "DIA \"Hamza\"; kontrol edilmeli"
  },
  {
    id: 13,
    category: "kuran",
    text: "Mushafta yer alan ilk sure hangisidir?",
    choices: [
      "Bakara",
      "Fâtiha",
      "İhlas",
      "Alak"
    ],
    correct: 1,
    explanation: "Mushaf Fâtiha suresiyle başlar.",
    source: "Mushaf sıralaması"
  },
  {
    id: 14,
    category: "kuran",
    text: "Kur'an-ı Kerim'de kaç sure vardır?",
    choices: [
      "99",
      "110",
      "114",
      "124"
    ],
    correct: 2,
    explanation: "Kur'an 114 sureden oluşur.",
    source: "Mushaf sıralaması"
  },
  {
    id: 15,
    category: "kuran",
    text: "İlk inen ayetler hangi surededir?",
    choices: [
      "Fâtiha",
      "Müddessir",
      "İhlas",
      "Alak"
    ],
    correct: 3,
    explanation: "İlk vahiy Alak suresinin ilk beş ayetidir: \"Oku!\"",
    source: "Alak 96/1-5; Buhârî, Bedü'l-vahy 3"
  },
  {
    id: 16,
    category: "kuran",
    text: "Kur'an'ın en uzun suresi hangisidir?",
    choices: [
      "Bakara",
      "Âl-i İmrân",
      "Nisâ",
      "Yâsîn"
    ],
    correct: 0,
    explanation: "Bakara 286 ayetle en uzun suredir.",
    source: "Mushaf"
  },
  {
    id: 17,
    category: "kuran",
    text: "Hangi sure besmele ile başlamaz?",
    choices: [
      "Kevser",
      "Tevbe",
      "Nas",
      "Felak"
    ],
    correct: 1,
    explanation: "Tevbe suresi besmelesiz başlayan tek suredir.",
    source: "Mushaf; Tevbe 9"
  },
  {
    id: 18,
    category: "kuran",
    text: "Hz. Yunus'u hangi canlı yuttu?",
    choices: [
      "Aslan",
      "Kartal",
      "Yılan",
      "Büyük bir balık"
    ],
    correct: 3,
    explanation: "Hz. Yunus balığın karnında Allah'a yakardı ve kurtarıldı.",
    source: "Saffât 37/139-148"
  },
  {
    id: 19,
    category: "kuran",
    text: "Büyük tufandan önce gemi yapan peygamber kimdir?",
    choices: [
      "Hz. Nuh",
      "Hz. Musa",
      "Hz. İbrahim",
      "Hz. Salih"
    ],
    correct: 0,
    explanation: "Hz. Nuh, Allah'ın emriyle gemiyi yaptı.",
    source: "Hud 11/37-44"
  },
  {
    id: 20,
    category: "kuran",
    text: "Atıldığı ateşin kendisi için serin ve esenlik olduğu peygamber kimdir?",
    choices: [
      "Hz. Yusuf",
      "Hz. İbrahim",
      "Hz. Davud",
      "Hz. İsa"
    ],
    correct: 1,
    explanation: "Allah ateşe \"İbrahim'e serin ve esenlik ol\" buyurdu.",
    source: "Enbiyâ 21/68-69"
  },
  {
    id: 21,
    category: "kuran",
    text: "Kardeşleri tarafından kuyuya atılan peygamber kimdir?",
    choices: [
      "Hz. Yakub",
      "Hz. Musa",
      "Hz. Yusuf",
      "Hz. Yunus"
    ],
    correct: 2,
    explanation: "Hz. Yusuf'u kardeşleri kıskançlıkla kuyuya attı.",
    source: "Yusuf 12/15"
  },
  {
    id: 22,
    category: "kuran",
    text: "Asası yılana dönüşen ve Firavun'a gönderilen peygamber kimdir?",
    choices: [
      "Hz. Musa",
      "Hz. Harun",
      "Hz. Nuh",
      "Hz. Şuayb"
    ],
    correct: 0,
    explanation: "Hz. Musa'nın asası Allah'ın izniyle yılana dönüştü.",
    source: "Tâhâ 20/17-21"
  },
  {
    id: 23,
    category: "kuran",
    text: "Kur'an'da adıyla bir sure bulunan kadın kimdir?",
    choices: [
      "Hz. Hatice",
      "Hz. Asiye",
      "Hz. Meryem",
      "Hz. Fâtıma"
    ],
    correct: 2,
    explanation: "Meryem suresi Hz. Meryem'in adını taşır; Kur'an'da adıyla anılan tek kadındır.",
    source: "Meryem 19"
  },
  {
    id: 24,
    category: "kuran",
    text: "Mağaraya sığınan gençlerin (Ashâb-ı Kehf) kıssası hangi surededir?",
    choices: [
      "Kehf",
      "Yâsîn",
      "Meryem",
      "Rum"
    ],
    correct: 0,
    explanation: "Ashâb-ı Kehf kıssası Kehf suresinde anlatılır.",
    source: "Kehf 18/9-26"
  },
  {
    id: 25,
    category: "fikih",
    text: "Günde kaç vakit namaz farzdır?",
    choices: [
      "3",
      "4",
      "5",
      "6"
    ],
    correct: 2,
    explanation: "Günde beş vakit namaz farzdır.",
    source: "Miraç hadisi (Buhârî, Salât 1); Diyanet İlmihali"
  },
  {
    id: 26,
    category: "fikih",
    text: "İslam'ın şartı kaçtır?",
    choices: [
      "4",
      "5",
      "6",
      "7"
    ],
    correct: 1,
    explanation: "Kelime-i şehadet, namaz, oruç, zekât ve hac.",
    source: "Buhârî, Îmân 1"
  },
  {
    id: 27,
    category: "fikih",
    text: "İmanın şartı kaçtır?",
    choices: [
      "5",
      "6",
      "7",
      "8"
    ],
    correct: 1,
    explanation: "Allah'a, meleklere, kitaplara, peygamberlere, ahiret gününe ve kadere iman.",
    source: "Cibrîl hadisi (Müslim, Îmân 1)"
  },
  {
    id: 28,
    category: "fikih",
    text: "Namazdan önce el, yüz, baş ve ayaklarla yapılan temizliğin adı nedir?",
    choices: [
      "Gusül",
      "Teyemmüm",
      "Abdest",
      "İstibra"
    ],
    correct: 2,
    explanation: "Abdest namazın şartlarındandır.",
    source: "Mâide 5/6"
  },
  {
    id: 29,
    category: "fikih",
    text: "Su bulunamadığında toprakla yapılan temizliğe ne denir?",
    choices: [
      "Teyemmüm",
      "Gusül",
      "Mesh",
      "Abdest"
    ],
    correct: 0,
    explanation: "Su yoksa ya da kullanılamıyorsa teyemmüm alınır.",
    source: "Mâide 5/6; Nisâ 4/43"
  },
  {
    id: 30,
    category: "fikih",
    text: "Sabah namazının farzı kaç rekattır?",
    choices: [
      "2",
      "3",
      "4",
      "1"
    ],
    correct: 0,
    explanation: "Sabah namazının farzı iki rekattır.",
    source: "Diyanet İlmihali"
  },
  {
    id: 31,
    category: "fikih",
    text: "Akşam namazının farzı kaç rekattır?",
    choices: [
      "2",
      "4",
      "3",
      "5"
    ],
    correct: 2,
    explanation: "Akşam namazının farzı üç rekattır.",
    source: "Diyanet İlmihali"
  },
  {
    id: 32,
    category: "fikih",
    text: "Namazda hangi yöne dönülür?",
    choices: [
      "Mescid-i Aksa",
      "Kâbe",
      "Mescid-i Nebî",
      "Arafat"
    ],
    correct: 1,
    explanation: "Müslümanların kıblesi Mekke'deki Kâbe'dir.",
    source: "Bakara 2/144"
  },
  {
    id: 33,
    category: "fikih",
    text: "Namaza başlarken alınan ilk tekbire ne ad verilir?",
    choices: [
      "Teşrik tekbiri",
      "İftitah tekbiri",
      "Kamet",
      "Selam"
    ],
    correct: 1,
    explanation: "Namaz iftitah tekbiriyle (\"Allâhu ekber\") başlar.",
    source: "Diyanet İlmihali"
  },
  {
    id: 34,
    category: "fikih",
    text: "Hac ibadeti hangi Hicri ayda yapılır?",
    choices: [
      "Ramazan",
      "Şevval",
      "Muharrem",
      "Zilhicce"
    ],
    correct: 3,
    explanation: "Haccın temel rükünleri Zilhicce ayında yerine getirilir.",
    source: "Bakara 2/197; Diyanet İlmihali"
  },
  {
    id: 35,
    category: "dini_gunler",
    text: "Oruç tutulan ay hangisidir?",
    choices: [
      "Recep",
      "Şaban",
      "Ramazan",
      "Şevval"
    ],
    correct: 2,
    explanation: "Ramazan oruca ayrılmış aydır.",
    source: "Bakara 2/183-185"
  },
  {
    id: 36,
    category: "dini_gunler",
    text: "Ramazan Bayramı hangi ayın ilk günü başlar?",
    choices: [
      "Şevval",
      "Zilhicce",
      "Muharrem",
      "Recep"
    ],
    correct: 0,
    explanation: "Ramazan Bayramı Şevval ayının 1. günü başlar.",
    source: "Diyanet İlmihali"
  },
  {
    id: 37,
    category: "dini_gunler",
    text: "Kurban Bayramı hangi ayın 10. günü başlar?",
    choices: [
      "Ramazan",
      "Zilhicce",
      "Muharrem",
      "Rebiülevvel"
    ],
    correct: 1,
    explanation: "Kurban Bayramı Zilhicce'nin 10. günü başlar.",
    source: "Diyanet İlmihali"
  },
  {
    id: 38,
    category: "dini_gunler",
    text: "Kadir Gecesi'nin bin aydan hayırlı olduğu hangi surede bildirilir?",
    choices: [
      "Kadr",
      "Duhâ",
      "Fecr",
      "Leyl"
    ],
    correct: 0,
    explanation: "\"Kadir gecesi bin aydan daha hayırlıdır.\"",
    source: "Kadr 97/3"
  },
  {
    id: 39,
    category: "dini_gunler",
    text: "Hicri takvimin ilk ayı hangisidir?",
    choices: [
      "Ramazan",
      "Recep",
      "Muharrem",
      "Safer"
    ],
    correct: 2,
    explanation: "Hicri yıl Muharrem ayıyla başlar.",
    source: "DIA \"Takvim\""
  },
  {
    id: 40,
    category: "dini_gunler",
    text: "Aşure günü Muharrem ayının kaçıncı günüdür?",
    choices: [
      "1",
      "7",
      "10",
      "15"
    ],
    correct: 2,
    explanation: "Aşure, Muharrem'in 10. günüdür.",
    source: "Buhârî, Savm 69"
  },
  {
    id: 41,
    category: "dini_gunler",
    text: "Mevlid Kandili neyi anar?",
    choices: [
      "İlk vahyi",
      "Peygamberimizin doğumunu",
      "Hicreti",
      "Miraç'ı"
    ],
    correct: 1,
    explanation: "Mevlid Kandili Peygamberimizin dünyaya gelişini anar.",
    source: "Diyanet dini günler takvimi"
  },
  {
    id: 42,
    category: "dini_gunler",
    text: "Beş vakit namazın farz kılındığı olay hangisidir?",
    choices: [
      "Hicret",
      "Bedir",
      "Miraç",
      "Veda Haccı"
    ],
    correct: 2,
    explanation: "Beş vakit namaz Miraç gecesinde farz kılındı.",
    source: "Buhârî, Salât 1"
  },
  {
    id: 43,
    category: "dini_gunler",
    text: "Hicri takvim hangi olayı başlangıç kabul eder?",
    choices: [
      "Mekke'nin fethi",
      "İlk vahiy",
      "Hicret",
      "Bedir Savaşı"
    ],
    correct: 2,
    explanation: "Hicri takvim, Hz. Ömer döneminde hicret yılı başlangıç alınarak düzenlendi.",
    source: "DIA \"Hicrî Takvim\""
  },
  {
    id: 44,
    category: "ahlak",
    text: "Peygamberimize gençliğinde verilen ve \"güvenilir\" anlamına gelen lakap nedir?",
    choices: [
      "el-Emîn",
      "es-Sıddîk",
      "el-Fârûk",
      "Seyfullah"
    ],
    correct: 0,
    explanation: "Mekkeliler dürüstlüğü için ona el-Emîn derdi.",
    source: "Siyer kaynakları"
  },
  {
    id: 45,
    category: "ahlak",
    text: "Birinin arkasından, duysa hoşlanmayacağı şekilde konuşmaya ne denir?",
    choices: [
      "Nemîme",
      "Gıybet",
      "İftira",
      "Riya"
    ],
    correct: 1,
    explanation: "Gıybet Kur'an'da yasaklanmıştır.",
    source: "Hucurât 49/12"
  },
  {
    id: 46,
    category: "ahlak",
    text: "Anne babaya \"öf\" bile denmemesini öğütleyen ayet hangi surededir?",
    choices: [
      "İsrâ",
      "Lokman",
      "Nisâ",
      "Nur"
    ],
    correct: 0,
    explanation: "\"Onlara öf bile deme, onları azarlama.\"",
    source: "İsrâ 17/23"
  },
  {
    id: 47,
    category: "ahlak",
    text: "Hadise göre kardeşine gülümsemen nedir?",
    choices: [
      "Sünnet",
      "Sadaka",
      "Farz",
      "Mubah"
    ],
    correct: 1,
    explanation: "\"Kardeşine gülümsemen sadakadır.\"",
    source: "Tirmizî, Birr 36; kontrol edilmeli"
  },
  {
    id: 48,
    category: "ahlak",
    text: "Öldükten sonra da sevabı devam eden hayırlara ne denir?",
    choices: [
      "Fitre",
      "Kefaret",
      "Sadaka-i câriye",
      "Fidye"
    ],
    correct: 2,
    explanation: "Sadaka-i câriye, kalan faydalı eserler gibi sevabı süren hayırlardır.",
    source: "Müslim, Vasîyye 14"
  },
  {
    id: 49,
    category: "ahlak",
    text: "İnsanların birbirine karşı olan haklarına ne denir?",
    choices: [
      "Kul hakkı",
      "Kamu hakkı",
      "Miras",
      "Vakıf"
    ],
    correct: 0,
    explanation: "Kul hakkı, insanların birbirine karşı sorumluluklarını ifade eder.",
    source: "Diyanet İlmihali"
  },
  {
    id: 50,
    category: "ahlak",
    text: "Bir işi gösteriş için yapmaya ne denir?",
    choices: [
      "İhlas",
      "Tevekkül",
      "Riya",
      "Sabır"
    ],
    correct: 2,
    explanation: "Riya, ibadeti başkaları görsün diye yapmaktır; ihlasın zıddıdır.",
    source: "Mâûn 107/4-6; Diyanet İlmihali"
  }
];
