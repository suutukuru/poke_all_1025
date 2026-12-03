// 既定の共有画像（OGP）とホーム画面用アイコンを作る：node scripts/gen-brand-images.cjs
// 公式の画像・ロゴ・フォントは使わない（ロゴは favicon.svg と同じ自作の線）
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const pub = path.join(__dirname, "..", "public");
const mark = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><rect width="64" height="64" rx="14" fill="#ffcf3f"/><path d="M14 44c8-20 14-26 18-26s6 10 10 10 6-6 8-8" fill="none" stroke="#3b2f2f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="44" r="5" fill="#ef5a4c"/></svg>`;
// アイコン（角丸なし・全面塗り。端末側で丸く切り抜かれる）
const icon = (size) => `<html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><rect width="64" height="64" fill="#ffcf3f"/><g transform="translate(6.4 6.4) scale(.8)"><path d="M14 44c8-20 14-26 18-26s6 10 10 10 6-6 8-8" fill="none" stroke="#3b2f2f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="44" r="5" fill="#ef5a4c"/></g></svg></body></html>`;

const ogp = `<html><body style="margin:0">
<div style="width:1200px;height:630px;box-sizing:border-box;background:#fff8e1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;font-family:'Noto Sans CJK JP','Noto Sans JP',sans-serif;color:#3b2f2f;border:18px solid #ffcf3f">
  <div style="display:flex;align-items:center;gap:28px">${mark(132)}<span style="font-size:112px;font-weight:900;letter-spacing:2px">POKE RELAY</span></div>
  <div style="font-size:54px;font-weight:800">みんなで1025匹つなぐお絵描きリレー</div>
  <div style="display:flex;align-items:center;gap:18px;font-size:34px;font-weight:700;color:#7a6d6d">
    <span style="background:#fff;border:4px solid #3b2f2f;border-radius:18px;padding:10px 22px">1匹ずつ描いて</span>→
    <span style="background:#fff;border:4px solid #3b2f2f;border-radius:18px;padding:10px 22px">次の人へバトン</span>→
    <span style="background:#ef5a4c;color:#fff;border:4px solid #3b2f2f;border-radius:18px;padding:10px 22px">1025匹めざそう</span>
  </div>
  <div style="font-size:22px;color:#7a6d6d">ファンが運営する非公式サイトです</div>
</div></body></html>`;

(async () => {
  const b = await chromium.launch();
  const shot = async (html, w, h, file, type = "png") => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html);
    await p.screenshot({ path: path.join(pub, file), type, ...(type === "jpeg" ? { quality: 85 } : {}) });
    await p.close();
  };
  await shot(ogp, 1200, 630, "og-default.jpg", "jpeg");
  await shot(icon(180), 180, 180, "apple-touch-icon.png");
  await shot(icon(192), 192, 192, "icon-192.png");
  await shot(icon(512), 512, 512, "icon-512.png");
  await b.close();
  for (const f of ["og-default.jpg", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
    console.log(f, fs.statSync(path.join(pub, f)).size, "bytes");
  }
})();
