// Mağaza görsellerini üretir: store/raw/*.png (1290x2796 ham ekran görüntüleri) -> store/ios-6.9-N.png ve store/android-N.png
// Çalıştırma: node store/compose.js (Playwright gerekir)
const { chromium } = require('playwright');
const fs = require('fs');
const F = __dirname + '/../node_modules/@expo-google-fonts/plus-jakarta-sans/';
const font = w => fs.readFileSync(F + w + '/PlusJakartaSans_' + w + '.ttf').toString('base64');
const shots = [
  ['13-bugun-done', 'Beş vakti tek dokunuşla işaretle', 'Vakitler Diyanet takvimine göre, seri her gün büyür'],
  ['10-sheet', 'Vaktinde mi, cemaatle mi?', 'Küçük ayrıntılar XP olarak geri döner'],
  ['12-celebration', 'Miraç her günü seninle kutlar', 'Günü kapat, serin bir gün uzasın'],
  ['14-takvim', 'Takvimde istikrarını gör', 'Mazeret günleri seriyi bozmaz, kaza seriyi korur'],
  ['16-arkadaslar', 'Arkadaşlarınla ortak seri', 'Birbirinizi dürtün, haftalık ligde yarışın'],
  ['15-yarisma', 'Her gün 7 soruluk yarışma', 'Fıkıh, siyer ve Kur\'an bilgini tazele'],
];
const sizes = [['ios-6.9', 1290, 2796], ['android', 1080, 1920]];
(async () => {
  const b = await chromium.launch();
  const css = `@font-face{font-family:J;src:url(data:font/ttf;base64,${font('800ExtraBold')});font-weight:800}
  @font-face{font-family:J;src:url(data:font/ttf;base64,${font('500Medium')});font-weight:500}`;
  for (const [tag, W, H] of sizes) {
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    let i = 1;
    for (const [f, t, s] of shots) {
      const img = 'data:image/png;base64,' + fs.readFileSync(__dirname + '/raw/' + f + '.png').toString('base64');
      const u = W / 1290, ph = H * 0.70, pw = ph * 1290 / 2796;
      await p.setContent(`<html><head><style>${css}
      body{margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:J;
        background:radial-gradient(circle at 50% 0%,#24386A 0%,#14213D 60%);color:#fff;text-align:center}
      .t{font-weight:800;font-size:${96*u*(tag==='android'?1.05:1)}px;line-height:1.12;margin:${H*0.07}px ${80*u}px 0;letter-spacing:-0.5px}
      .s{font-weight:500;font-size:${48*u}px;color:#E8C77A;margin:${32*u}px ${90*u}px 0;line-height:1.3}
      .ph{position:absolute;left:${(W-pw)/2}px;top:${H-ph-H*0.035}px;width:${pw}px;height:${ph}px;
        border-radius:${70*u}px;overflow:hidden;border:${14*u}px solid #0B1428;box-shadow:0 ${30*u}px ${90*u}px rgba(0,0,0,.45)}
      .ph img{width:100%;height:100%;object-fit:cover;object-position:top}
      </style></head><body><div class=t>${t}</div><div class=s>${s}</div><div class=ph><img src="${img}"></div></body></html>`);
      await p.waitForTimeout(150);
      await p.screenshot({ path: `${__dirname}/${tag}-${i}.png` });
      i++;
    }
  }
  await b.close();
})();
