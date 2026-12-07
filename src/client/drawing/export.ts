import { HASHTAG, IMAGE_MAX_BYTES, OGP_HEIGHT, OGP_MAX_BYTES, OGP_WIDTH } from "../../shared/constants";
import { t } from "../i18n";
import { FONT, INK, RED, drawTitle, loadBrand, paper } from "./brand";

export { FONT };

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

/**
 * SNSカード用のOGP画像（1200x630 JPEG。DB容量を節約するため）。
 * 方眼紙の上に、自分の絵・手書きの題字・お題・ポケモン名・「次は〇〇！」。既定の共有画像（public/og.jpg）と同じ見た目にそろえる
 */
export async function composeOgp(
  drawing: HTMLCanvasElement,
  opts: { pokemonName: string; nextName: string | null; themeName: string; siteName: string; fromMemory?: boolean; freeNext?: boolean },
) {
  const { title } = await loadBrand();
  const cv = document.createElement("canvas");
  cv.width = OGP_WIDTH;
  cv.height = OGP_HEIGHT;
  const c = cv.getContext("2d")!;
  paper(c, OGP_WIDTH, OGP_HEIGHT);

  // 絵（白いカードに、こげ茶の枠と影）
  const size = 510;
  const x = 54;
  const y = (OGP_HEIGHT - size) / 2 - 4;
  roundRect(c, x + 8, y + 8, size, size, 22);
  c.fillStyle = INK;
  c.fill();
  roundRect(c, x, y, size, size, 22);
  c.fillStyle = "#fff";
  c.fill();
  c.save();
  roundRect(c, x, y, size, size, 22);
  c.clip();
  c.drawImage(drawing, x, y, size, size);
  c.restore();
  roundRect(c, x, y, size, size, 22);
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.stroke();

  // 右側
  const tx = 630;
  const tw = OGP_WIDTH - tx - 48;
  drawTitle(c, title, tx - 8, 36, 250, opts.siteName);
  c.fillStyle = INK;
  c.textBaseline = "alphabetic";

  // 文字が長いときは、横につぶさず小さくする
  const theme = t("export.theme", { theme: opts.themeName, memory: opts.fromMemory ? t("chainImg.memoryTag") : "" });
  fitText(c, theme, tw, 30, 500);
  c.fillText(theme, tx, 240);

  const nameSize = fitText(c, opts.pokemonName, tw, 96);
  c.fillText(opts.pokemonName, tx, 250 + nameSize + 6);

  // 「次は〇〇！」（赤い札）
  const by = 386;
  roundRect(c, tx - 4, by, tw + 8, 112, 22);
  c.fillStyle = RED;
  c.fill();
  c.fillStyle = "#fff";
  const q = opts.nextName ? t("export.next", { name: opts.nextName }) : opts.freeNext ? t("export.nextFree") : t("export.goal");
  const qs = fitText(c, q, tw - 44, 54);
  c.fillText(q, tx + 18, by + 56 + qs * 0.36);

  c.fillStyle = INK;
  const foot = `#${HASHTAG}  ${t("export.footer")}`;
  fitText(c, foot, tw, 26, 500);
  c.fillText(foot, tx, 566);

  for (const q of [0.85, 0.7, 0.5]) {
    const blob = await toBlob(cv, "image/jpeg", q);
    if (blob && blob.size <= OGP_MAX_BYTES) return blob;
  }
  throw new Error(t("export.failed"));
}
