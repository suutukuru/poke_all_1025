import { t } from "../../shared/i18n";
// アップロード画像の形式・サイズ検証（ヘッダーを読んで本当に WebP / PNG か、寸法が合っているかを見る）

export type ImageFormat = "webp" | "png" | "jpeg";
export interface ImageInfo {
  format: ImageFormat;
  width: number;
  height: number;
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function ascii(b: Uint8Array, off: number, len: number) {
  return String.fromCharCode(...b.subarray(off, off + len));
}

export function sniffImage(buf: ArrayBuffer): ImageInfo | null {
  const b = new Uint8Array(buf);
  const dv = new DataView(buf);
  // PNG: シグネチャ + 最初のチャンクが IHDR
  if (b.length >= 33 && PNG_SIG.every((v, i) => b[i] === v) && ascii(b, 12, 4) === "IHDR") {
    return { format: "png", width: dv.getUint32(16), height: dv.getUint32(20) };
  }
  // JPEG: SOI のあと、SOFn マーカーから寸法を読む
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        i += 2;
        continue;
      }
      const len = dv.getUint16(i + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { format: "jpeg", height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
      if (marker === 0xda || len < 2) return null;
      i += 2 + len;
    }
    return null;
  }
  // WebP: RIFF....WEBP + VP8 / VP8L / VP8X
  if (b.length >= 30 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") {
    const riffSize = dv.getUint32(4, true);
    if (riffSize + 8 !== b.length) return null;
    const chunk = ascii(b, 12, 4);
    if (chunk === "VP8 ") {
      // 20: frame tag(3) / 23: start code 9d 01 2a / 26: width / 28: height
      if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
      return { format: "webp", width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
    }
    if (chunk === "VP8L") {
      if (b[20] !== 0x2f) return null;
      const bits = dv.getUint32(21, true);
      return { format: "webp", width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8X") {
      const w = (b[24] | (b[25] << 8) | (b[26] << 16)) + 1;
      const h = (b[27] | (b[28] << 8) | (b[29] << 16)) + 1;
      return { format: "webp", width: w, height: h };
    }
  }
  return null;
}

export interface ImageRule {
  formats: ImageFormat[];
  width: number;
  height: number;
  maxBytes: number;
}

export function validateImage(buf: ArrayBuffer, rule: ImageRule): { ok: true; info: ImageInfo } | { ok: false; error: string } {
  if (buf.byteLength === 0) return { ok: false, error: t("image.empty") };
  if (buf.byteLength > rule.maxBytes) return { ok: false, error: t("image.tooLarge") };
  const info = sniffImage(buf);
  if (!info || !rule.formats.includes(info.format)) return { ok: false, error: t("image.badFormat") };
  if (info.width !== rule.width || info.height !== rule.height) return { ok: false, error: t("image.badSize") };
  return { ok: true, info };
}

export const CONTENT_TYPES: Record<ImageFormat, string> = { webp: "image/webp", png: "image/png", jpeg: "image/jpeg" };
