// 共有画像（キャンバスで描く画像）の見た目をそろえる部品：フォント・色・方眼紙の背景・手書きの題字。
// 画像は描いた人の端末で作るので、端末のフォントに任せると、端末によっては中国語の字形や別の書体になる。
// そこでサイトから日本語フォント（public/fonts。使う文字だけ抜き出した M PLUS Rounded 1c）を読み込んでから描く。
/** キャンバスで使うフォント。読み込めなかったときや、抜き出しに入っていない字は端末のフォントで描く */
export const FONT = `"PB Round", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif`;
/** こげ茶（文字と線） */
export const INK = "#4b3628";
export const RED = "#ef5a4c";
export const PAPER = "#fffdf6";
const GRID = "#efe6cf";
/** 蛍光ペンの黄色（題字の下線と同じ） */
export const MARKER = "#fde89a";

const FONT_FILES = [
  { weight: "500", url: "/fonts/pb-round-500.woff2" },
  { weight: "800", url: "/fonts/pb-round-800.woff2" },
];
const WAIT_MS = 6000;

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    // 別ドメイン（R2 の画像用ドメインなど）でも書き出せるように。CORS がなければ読めないので null
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

let ready: Promise<{ title: HTMLImageElement | null }> | null = null;

function withTimeout<T>(p: Promise<T>, fallback: T) {
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), WAIT_MS))]);
}

/** フォントと題字の画像を読み込む（1回だけ。失敗しても端末のフォントで描けるように、エラーにはしない） */
export function loadBrand() {
  if (!ready) {
    const fonts = Promise.all(
      FONT_FILES.map(async (f) => {
        if (typeof FontFace === "undefined") return;
        const face = new FontFace("PB Round", `url(${f.url}) format("woff2")`, { weight: f.weight, style: "normal" });
        await face.load();
        document.fonts.add(face);
      }),
    ).catch(() => undefined);
    ready = Promise.all([withTimeout(fonts, undefined), withTimeout(loadImage("/brand/title.png"), null)]).then(([, title]) => ({ title }));
  }
  return ready;
}

/** 方眼紙の背景 */
export function paper(c: CanvasRenderingContext2D, w: number, h: number, step = 36) {
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  c.fillStyle = GRID;
  for (let x = step; x < w; x += step) c.fillRect(x, 0, 1.5, h);
  for (let y = step; y < h; y += step) c.fillRect(0, y, w, 1.5);
}

/** 手書きの題字（POKE BATON）。白い背景が紙になじむよう、乗算で重ねる。読めなければ文字で書く。描いた高さを返す */
export function drawTitle(c: CanvasRenderingContext2D, title: HTMLImageElement | null, x: number, y: number, width: number, fallbackText: string) {
  if (title) {
    const h = (width * title.naturalHeight) / title.naturalWidth;
    c.save();
    c.globalCompositeOperation = "multiply";
    c.drawImage(title, x, y, width, h);
    c.restore();
    return h;
  }
  c.save();
  c.fillStyle = INK;
  c.textBaseline = "top";
  c.font = `800 ${Math.round(width / 7)}px ${FONT}`;
  c.fillText(fallbackText, x, y);
  c.restore();
  return Math.round(width / 6);
}
