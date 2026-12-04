// 一本道（リレーのつながり）を1枚の画像にする。X や Instagram にそのまま貼れるよう、横1080pxの縦長〜正方形
import { DISCLAIMER_SHORT, HASHTAG } from "../../shared/constants";
import type { LineageItem } from "../../shared/types";
import { FONT, roundRect, toBlob } from "./export";

/** 1枚に並べる最大の枚数（6×6）。これより長いリレーは何枚かに分ける */
export const CHAIN_IMAGE_MAX = 36;

const W = 1080;
const PAD = 40;
const GAP = 14;
const HEADER = 170;
const FOOTER = 120;
const INK = "#3b2f2f";
const BG = "#fff7e0";

/** 長いリレーを CHAIN_IMAGE_MAX 枚ずつに分ける（最後が少なすぎるときは前と均等にならす） */
export function chainChunks(total: number, max = CHAIN_IMAGE_MAX): { from: number; to: number }[] {
  if (total <= 0) return [];
  const n = Math.ceil(total / max);
  const per = Math.ceil(total / n);
  const out: { from: number; to: number }[] = [];
  for (let from = 0; from < total; from += per) out.push({ from, to: Math.min(total, from + per) });
  return out;
}

/** 並べる枚数に合う列の数 */
export function columnsFor(count: number) {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  if (count <= 16) return 4;
  if (count <= 25) return 5;
  return 6;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    // 別ドメイン（R2 の画像用ドメインなど）でも書き出せるように。CORS がなければ読めないので「？」にする
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function fit(c: CanvasRenderingContext2D, text: string, maxWidth: number, maxSize: number, minSize: number, weight = 800) {
  let size = maxSize;
  for (; size > minSize; size -= 1) {
    c.font = `${weight} ${size}px ${FONT}`;
    if (c.measureText(text).width <= maxWidth) break;
  }
  c.font = `${weight} ${size}px ${FONT}`;
  return size;
}

export interface ChainImageOptions {
  siteName: string;
  /** 例 "pokerelay.app" */
  host: string;
  themeName: string;
  fromMemory: boolean;
  /** リレー全体の匹数 */
  total: number;
  /** このリレーが最後のポケモンまで届いているか */
  finished: boolean;
  /** 並べる絵（items の一部）と、その先頭がリレーの何匹目か（0始まり） */
  items: LineageItem[];
  offset: number;
}

export async function composeChainImage(o: ChainImageOptions): Promise<Blob> {
  const cols = columnsFor(o.items.length);
  const rows = Math.ceil(o.items.length / cols);
  const tile = Math.floor((W - PAD * 2 - GAP * (cols - 1)) / cols);
  const label = Math.max(22, Math.round(tile * 0.16));
  const cell = tile + label + 6;
  const H = HEADER + rows * cell + (rows - 1) * GAP + FOOTER;

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);

  // 見出し
  c.fillStyle = INK;
  c.textBaseline = "alphabetic";
  c.font = `800 30px ${FONT}`;
  c.fillText(o.siteName, PAD, 62);
  const tag = `${o.themeName}${o.fromMemory ? "・うろ覚え" : ""}`;
  c.font = `700 24px ${FONT}`;
  const tw = c.measureText(tag).width + 28;
  roundRect(c, W - PAD - tw, 34, tw, 38, 19);
  c.fill();
  c.fillStyle = "#ffd84d";
  c.fillText(tag, W - PAD - tw + 14, 62);

  c.fillStyle = INK;
  const range = o.items.length < o.total ? `（${o.offset + 1}〜${o.offset + o.items.length}匹目）` : "";
  const headline = o.finished && !range ? `${o.total}匹つながってゴール！` : `${o.total}匹つながったリレー${range}`;
  fit(c, headline, W - PAD * 2, 60, 30);
  c.fillText(headline, PAD, 138);

  // 絵を並べる（読み込みは並行して）
  const imgs = await Promise.all(o.items.map((it) => (it.hidden ? Promise.resolve(null) : loadImage(it.imageUrl))));
  o.items.forEach((it, i) => {
    const x = PAD + (i % cols) * (tile + GAP);
    const y = HEADER + Math.floor(i / cols) * (cell + GAP);
    c.save();
    c.shadowColor = "rgba(0,0,0,0.12)";
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    roundRect(c, x, y, tile, tile, Math.max(6, tile * 0.06));
    c.fillStyle = it.hidden ? "#e8e2d2" : "#fff";
    c.fill();
    c.restore();
    const img = imgs[i];
    if (img) {
      c.save();
      roundRect(c, x, y, tile, tile, Math.max(6, tile * 0.06));
      c.clip();
      c.drawImage(img, x, y, tile, tile);
      c.restore();
    } else {
      c.fillStyle = "#b5ab95";
      c.font = `900 ${Math.round(tile * 0.4)}px ${FONT}`;
      c.textAlign = "center";
      c.fillText("？", x + tile / 2, y + tile * 0.64);
      c.textAlign = "left";
    }
    // 番号とポケモンの名前
    c.fillStyle = INK;
    const text = `${o.offset + i + 1}. ${it.pokemon.name}`;
    fit(c, text, tile, label * 0.8, 10, 700);
    c.fillText(text, x, y + tile + label * 0.85);
  });

  // フッター
  const fy = H - FOOTER;
  c.fillStyle = INK;
  c.fillRect(0, fy, W, FOOTER);
  c.fillStyle = "#fff";
  c.font = `800 34px ${FONT}`;
  c.fillText(`#${HASHTAG}`, PAD, fy + 52);
  c.font = `700 26px ${FONT}`;
  c.fillText(o.finished ? "みんなで1025匹つなごう" : "続きを描いてつなごう！", PAD, fy + 92);
  c.textAlign = "right";
  c.font = `800 30px ${FONT}`;
  c.fillText(o.host, W - PAD, fy + 52);
  c.font = `500 18px ${FONT}`;
  c.fillStyle = "#e6dcc8";
  c.fillText(DISCLAIMER_SHORT, W - PAD, fy + 90);
  c.textAlign = "left";

  for (const q of [0.88, 0.8, 0.7]) {
    const blob = await toBlob(cv, "image/jpeg", q);
    if (blob && blob.size <= 4 * 1024 * 1024) return blob; // X の画像は5MBまで
  }
  throw new Error("画像を作れませんでした");
}
