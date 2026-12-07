// 1日のまとめを紹介画像にする（横1080×縦1350。X や Instagram にそのまま貼れる縦長）
import { DISCLAIMER_SHORT, HASHTAG } from "../../shared/constants";
import type { DailyData } from "../../shared/types";
import { columnsFor, fit, loadImage } from "./chainImage";
import { FONT, roundRect, toBlob } from "./export";
import { INK, drawTitle, loadBrand, paper } from "./brand";
import { t } from "../i18n";

const W = 1080;
const H = 1350;
const PAD = 48;
const YELLOW = "#ffd84d";

/** "2026-12-04" → { m: 12, d: 4 } */
export function monthDay(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return { m, d };
}

export async function composeDailyImage(o: { siteName: string; host: string; data: DailyData }): Promise<Blob> {
  const { data } = o;
  const { title } = await loadBrand();
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  paper(c, W, H);
  c.textBaseline = "alphabetic";

  // 見出し：サイト名と日付
  drawTitle(c, title, PAD - 8, 12, 190, o.siteName);
  c.fillStyle = INK;
  const dateTag = t("daily.dateTag", monthDay(data.date));
  c.font = `800 28px ${FONT}`;
  const tw = c.measureText(dateTag).width + 36;
  roundRect(c, W - PAD - tw, 40, tw, 48, 24);
  c.fill();
  c.fillStyle = YELLOW;
  c.fillText(dateTag, W - PAD - tw + 18, 74);

  // 大きな数字
  c.fillStyle = INK;
  const head = t("daily.imgHead", { n: data.count });
  fit(c, head, W - PAD * 2, 72, 36, 900);
  c.fillText(head, PAD, 196);
  const sub = [
    t("daily.imgPeople", { n: data.people }),
    data.longest ? t("daily.imgLongest", { n: data.longest.length }) : "",
    t("daily.imgProgress", { posted: data.progress.posted, total: data.progress.total }),
  ]
    .filter(Boolean)
    .join("　");
  fit(c, sub, W - PAD * 2, 30, 18, 700);
  c.fillText(sub, PAD, 252);

  // 絵を並べる（最大3×3）
  const items = data.items;
  const top = 284;
  const holesBand = data.holes > 0 ? 64 : 0;
  const bottom = 150;
  const areaH = H - top - bottom - holesBand - 20;
  const cols = Math.max(1, columnsFor(items.length));
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const gap = 18;
  const label = 34;
  const tile = Math.floor(Math.min((W - PAD * 2 - gap * (cols - 1)) / cols, (areaH - rows * label - gap * (rows - 1)) / rows));
  const gridW = cols * tile + (cols - 1) * gap;
  const left = Math.round((W - gridW) / 2);
  const imgs = await Promise.all(items.map((it) => loadImage(it.imageUrl)));
  items.forEach((it, i) => {
    const x = left + (i % cols) * (tile + gap);
    const y = top + Math.floor(i / cols) * (tile + label + gap);
    c.save();
    c.shadowColor = "rgba(0,0,0,0.12)";
    c.shadowBlur = 10;
    c.shadowOffsetY = 4;
    roundRect(c, x, y, tile, tile, 16);
    c.fillStyle = "#fff";
    c.fill();
    c.restore();
    const img = imgs[i];
    if (img) {
      c.save();
      roundRect(c, x, y, tile, tile, 16);
      c.clip();
      c.drawImage(img, x, y, tile, tile);
      c.restore();
    }
    c.fillStyle = INK;
    fit(c, it.pokemon.name, tile, 26, 14, 800);
    c.fillText(it.pokemon.name, x + 4, y + tile + 28);
  });

  // 穴の募集
  if (holesBand) {
    const y = H - bottom - holesBand;
    c.fillStyle = "#fff";
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.setLineDash([10, 8]);
    roundRect(c, PAD, y, W - PAD * 2, holesBand - 12, 14);
    c.fill();
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = INK;
    const msg = t("daily.imgHoles", { n: data.holes });
    fit(c, msg, W - PAD * 2 - 40, 28, 16, 800);
    c.textAlign = "center";
    c.fillText(msg, W / 2, y + (holesBand - 12) / 2 + 10);
    c.textAlign = "left";
  }

  // フッター
  c.fillStyle = INK;
  c.fillRect(0, H - bottom + 30, W, bottom - 30);
  const fy = H - bottom + 30;
  c.fillStyle = "#fff";
  c.font = `800 34px ${FONT}`;
  c.fillText(`#${HASHTAG}`, PAD, fy + 50);
  c.font = `700 24px ${FONT}`;
  c.fillText(t("daily.imgFoot"), PAD, fy + 90);
  c.textAlign = "right";
  c.font = `800 30px ${FONT}`;
  c.fillText(o.host, W - PAD, fy + 50);
  c.font = `500 17px ${FONT}`;
  c.fillStyle = "#e6dcc8";
  c.fillText(DISCLAIMER_SHORT, W - PAD, fy + 88);
  c.textAlign = "left";

  const blob = await toBlob(cv, "image/jpeg", 0.9);
  if (!blob) throw new Error(t("chainImg.failedMemory"));
  return blob;
}
