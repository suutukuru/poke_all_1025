// 一本道（リレーのつながり）を1枚の画像にする。X や Instagram にそのまま貼れるよう、横1080pxの縦長〜正方形
import { DISCLAIMER_SHORT, HASHTAG } from "../../shared/constants";
import type { LineageItem } from "../../shared/types";
import { FONT, roundRect, toBlob } from "./export";
import { t } from "../i18n";

/** 1枚に並べる最大の枚数（6×6）。これより長いリレーは何枚かに分ける */
export const CHAIN_IMAGE_MAX = 36;

const W = 1080;
const PAD = 40;
const GAP = 14;
const HEADER = 170;
const FOOTER = 120;
const INK = "#3b2f2f";
const BG = "#fff7e0";

/** 長いリレーを CHAIN_IMAGE_MAX 枚ずつに分ける（1〜36、37〜72、…） */
export function chainChunks(total: number, max = CHAIN_IMAGE_MAX): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (let from = 0; from < total; from += max) out.push({ from, to: Math.min(total, from + max) });
  return out;
}

/** 1枚の画像の画素数の上限（iPhone の Safari は約1,670万画素を超えるキャンバスを作れない） */
const MAX_PIXELS = 12_000_000;

/**
 * 並べ方。36匹までは横1080pxに収める。それより多い「全部まとめる」版は、ほぼ正方形になるよう列を増やし、
 * 画素数の上限に収まるよう1枚の大きさを決める
 */
export function chainLayout(count: number) {
  if (count <= CHAIN_IMAGE_MAX) {
    const cols = columnsFor(count);
    const tile = Math.floor((W - PAD * 2 - GAP * (cols - 1)) / cols);
    return { cols, tile, gap: GAP, width: W };
  }
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const gap = 6;
  // 1枚の高さ ≒ 絵 × 1.2（名前の行のぶん）として、画素数の上限から逆算する
  const tile = Math.max(48, Math.min(200, Math.floor(Math.sqrt(MAX_PIXELS / (cols * rows * 1.25))) - gap));
  const width = Math.max(W, PAD * 2 + cols * tile + (cols - 1) * gap);
  return { cols, tile, gap, width };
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

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    // 別ドメイン（R2 の画像用ドメインなど）でも書き出せるように。CORS がなければ読めないので「？」にする
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function fit(c: CanvasRenderingContext2D, text: string, maxWidth: number, maxSize: number, minSize: number, weight = 800) {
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
  /** 例 "pokebaton.com" */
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
  /** 画像の読み込みの進み具合 */
  onProgress?: (done: number, total: number) => void;
}

export async function composeChainImage(o: ChainImageOptions): Promise<Blob> {
  const { cols, tile, gap, width: W } = chainLayout(o.items.length);
  const rows = Math.ceil(o.items.length / cols);
  const label = Math.max(o.items.length > CHAIN_IMAGE_MAX ? 12 : 22, Math.round(tile * 0.16));
  const cell = tile + label + 6;
  // 見出しと帯は、横1080pxのときのデザインを画像の幅に合わせて拡大する
  const k = W / 1080;
  const LW = 1080;
  const top = Math.round(HEADER * k);
  const bottom = Math.round(FOOTER * k);
  const H = top + rows * cell + (rows - 1) * gap + bottom;

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);

  // 見出し
  c.save();
  c.scale(k, k);
  c.fillStyle = INK;
  c.textBaseline = "alphabetic";
  c.font = `800 30px ${FONT}`;
  c.fillText(o.siteName, PAD, 62);
  const tag = `${o.themeName}${o.fromMemory ? t("chainImg.memoryTag") : ""}`;
  c.font = `700 24px ${FONT}`;
  const tw = c.measureText(tag).width + 28;
  roundRect(c, LW - PAD - tw, 34, tw, 38, 19);
  c.fill();
  c.fillStyle = "#ffd84d";
  c.fillText(tag, LW - PAD - tw + 14, 62);

  c.fillStyle = INK;
  const range = o.items.length < o.total ? t("chainImg.rangeParen", { from: o.offset + 1, to: o.offset + o.items.length }) : "";
  const headline = o.finished && !range ? t("chainImg.headGoal", { n: o.total }) : t("chainImg.headOngoing", { n: o.total, range });
  fit(c, headline, LW - PAD * 2, 60, 30);
  c.fillText(headline, PAD, 138);
  c.restore();

  // 絵を並べる（たくさんあるときに一度に読みすぎないよう、16枚ずつ読む）
  const imgs: (HTMLImageElement | null)[] = [];
  for (let i = 0; i < o.items.length; i += 16) {
    const batch = o.items.slice(i, i + 16);
    imgs.push(...(await Promise.all(batch.map((it) => (it.hidden ? Promise.resolve(null) : loadImage(it.imageUrl))))));
    o.onProgress?.(Math.min(o.items.length, i + 16), o.items.length);
  }
  o.items.forEach((it, i) => {
    const x = PAD + (i % cols) * (tile + gap);
    const y = top + Math.floor(i / cols) * (cell + gap);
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
  c.fillStyle = INK;
  c.fillRect(0, H - bottom, W, bottom);
  c.save();
  c.translate(0, H - bottom);
  c.scale(k, k);
  const fy = 0;
  c.fillStyle = "#fff";
  c.font = `800 34px ${FONT}`;
  c.fillText(`#${HASHTAG}`, PAD, fy + 52);
  c.font = `700 26px ${FONT}`;
  c.fillText(o.finished ? t("chainImg.footGoal") : t("chainImg.footOngoing"), PAD, fy + 92);
  c.textAlign = "right";
  c.font = `800 30px ${FONT}`;
  c.fillText(o.host, LW - PAD, fy + 52);
  c.font = `500 18px ${FONT}`;
  c.fillStyle = "#e6dcc8";
  c.fillText(DISCLAIMER_SHORT, LW - PAD, fy + 90);
  c.textAlign = "left";
  c.restore();

  let last: Blob | null = null;
  for (const q of [0.88, 0.8, 0.7, 0.6, 0.5]) {
    last = await toBlob(cv, "image/jpeg", q);
    if (last && last.size <= 4.5 * 1024 * 1024) return last; // X の画像は5MBまで
  }
  // とても長いリレーは X に載らない大きさになることがあるが、保存はできるのでそのまま返す
  if (last) return last;
  throw new Error(t("chainImg.failedMemory"));
}
