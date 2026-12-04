import { HASHTAG, IMAGE_MAX_BYTES, OGP_HEIGHT, OGP_MAX_BYTES, OGP_WIDTH } from "../../shared/constants";
import { t } from "../i18n";

export function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/** WebP（非対応ならPNG、それでも大きければJPEG）で300KB以下に書き出す */
export async function exportDrawing(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const q of [0.9, 0.8, 0.65, 0.5]) {
    const b = await toBlob(canvas, "image/webp", q);
    if (!b || b.type !== "image/webp") break; // 非対応ブラウザ（Safari等）はPNGが返る
    if (b.size <= IMAGE_MAX_BYTES) return b;
  }
  const png = await toBlob(canvas, "image/png");
  if (png && png.size <= IMAGE_MAX_BYTES) return png;
  for (const q of [0.92, 0.85, 0.75, 0.6]) {
    const j = await toBlob(canvas, "image/jpeg", q);
    if (j && j.size <= IMAGE_MAX_BYTES) return j;
  }
  throw new Error(t("export.tooLarge"));
}

export const FONT = `"Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif`;

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function fitText(c: CanvasRenderingContext2D, text: string, maxWidth: number, maxSize: number, weight = 800) {
  let size = maxSize;
  do {
    c.font = `${weight} ${size}px ${FONT}`;
    if (c.measureText(text).width <= maxWidth) break;
    size -= 2;
  } while (size > 20);
  return size;
}

/** SNSカード用のOGP画像（1200x630 JPEG。DB容量を節約するため）。自分の絵＋お題名＋テーマ＋「次は〇〇！」 */
export async function composeOgp(
  drawing: HTMLCanvasElement,
  opts: { pokemonName: string; nextName: string | null; themeName: string; siteName: string; fromMemory?: boolean; freeNext?: boolean },
) {
  const cv = document.createElement("canvas");
  cv.width = OGP_WIDTH;
  cv.height = OGP_HEIGHT;
  const c = cv.getContext("2d")!;

  // 背景
  c.fillStyle = "#ffcf3f";
  c.fillRect(0, 0, OGP_WIDTH, OGP_HEIGHT);
  c.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 14; i++) {
    c.beginPath();
    c.arc((i * 173) % OGP_WIDTH, ((i * 97) % OGP_HEIGHT) + 20, 18 + (i % 4) * 10, 0, Math.PI * 2);
    c.fill();
  }

  // 絵
  const size = 520;
  const x = 50;
  const y = (OGP_HEIGHT - size) / 2;
  c.save();
  c.shadowColor = "rgba(0,0,0,0.18)";
  c.shadowBlur = 24;
  c.shadowOffsetY = 8;
  roundRect(c, x - 10, y - 10, size + 20, size + 20, 28);
  c.fillStyle = "#fff";
  c.fill();
  c.restore();
  c.save();
  roundRect(c, x, y, size, size, 18);
  c.clip();
  c.drawImage(drawing, x, y, size, size);
  c.restore();

  // テキスト
  const tx = 630;
  const tw = OGP_WIDTH - tx - 50;
  c.fillStyle = "#3b2f2f";
  c.textBaseline = "alphabetic";

  c.font = `700 30px ${FONT}`;
  c.fillText(opts.siteName, tx, 92);

  c.font = `700 34px ${FONT}`;
  c.fillText(t("export.theme", { theme: opts.themeName, memory: opts.fromMemory ? t("chainImg.memoryTag") : "" }), tx, 176, tw);

  const nameSize = fitText(c, opts.pokemonName, tw, 92);
  c.fillText(opts.pokemonName, tx, 176 + nameSize + 12);

  // 「次は〇〇！」の吹き出し
  const by = 360;
  roundRect(c, tx - 6, by, tw + 12, 120, 24);
  c.fillStyle = "#3b2f2f";
  c.fill();
  c.fillStyle = "#fff";
  const q = opts.nextName ? t("export.next", { name: opts.nextName }) : opts.freeNext ? t("export.nextFree") : t("export.goal");
  fitText(c, q, tw - 40, 52);
  c.fillText(q, tx + 18, by + 80);

  c.fillStyle = "#3b2f2f";
  c.font = `700 28px ${FONT}`;
  c.fillText(`#${HASHTAG}  ${t("export.footer")}`, tx, 560, tw);

  for (const q of [0.85, 0.7, 0.5]) {
    const blob = await toBlob(cv, "image/jpeg", q);
    if (blob && blob.size <= OGP_MAX_BYTES) return blob;
  }
  throw new Error(t("export.failed"));
}
