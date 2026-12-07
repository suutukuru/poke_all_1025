// ホーム画面用アイコンを作る：node scripts/gen-brand-images.cjs
// 既定の共有画像（public/og.jpg）は、運営者の手描きの題字（scripts/brand/title-handwritten.png）を使った
// scripts/brand/og.html を 1200x630 で撮ったもの（文字は M PLUS Rounded 1c。入れてから撮る）。このスクリプトでは作らない
// 公式の画像・ロゴ・フォントは使わない（ロゴは favicon.svg と同じ自作の線）
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const pub = path.join(__dirname, "..", "public");
const mark = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><rect width="64" height="64" rx="14" fill="#ffcf3f"/><path d="M14 44c8-20 14-26 18-26s6 10 10 10 6-6 8-8" fill="none" stroke="#3b2f2f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="44" r="5" fill="#ef5a4c"/></svg>`;
// アイコン（角丸なし・全面塗り。端末側で丸く切り抜かれる）
const icon = (size) => `<html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><rect width="64" height="64" fill="#ffcf3f"/><g transform="translate(6.4 6.4) scale(.8)"><path d="M14 44c8-20 14-26 18-26s6 10 10 10 6-6 8-8" fill="none" stroke="#3b2f2f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="44" r="5" fill="#ef5a4c"/></g></svg></body></html>`;


(async () => {
  const b = await chromium.launch();
  const shot = async (html, w, h, file, type = "png") => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html);
    await p.screenshot({ path: path.join(pub, file), type, ...(type === "jpeg" ? { quality: 85 } : {}) });
    await p.close();
  };
  await shot(icon(180), 180, 180, "apple-touch-icon.png");
  await shot(icon(192), 192, 192, "icon-192.png");
  await shot(icon(512), 512, 512, "icon-512.png");
  await b.close();
  for (const f of ["apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
    console.log(f, fs.statSync(path.join(pub, f)).size, "bytes");
  }
})();
