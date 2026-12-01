// 塗りつぶし（バケツ）。クリックした点と似た色でつながっている範囲を塗る。
// 線のふちの半透明なピクセルも1px分だけ塗って、塗り残しのすき間が出にくいようにする。

const TOLERANCE = 40; // 「似た色」とみなす差（0〜255）
const EDGE_TOLERANCE = 170; // ふちの1pxを塗る差の上限

export function floodFill(
  img: ImageData,
  sx: number,
  sy: number,
  rgba: [number, number, number, number],
): { x: number; y: number; w: number; h: number } | null {
  const { width: W, height: H, data } = img;
  if (sx < 0 || sy < 0 || sx >= W || sy >= H) return null;
  const start = (sy * W + sx) * 4;
  const tr = data[start];
  const tg = data[start + 1];
  const tb = data[start + 2];
  const [fr, fg, fb, fa] = rgba;
  // 同じ色を不透明で塗る場合は何もしない
  if (fa === 255 && Math.abs(tr - fr) < 2 && Math.abs(tg - fg) < 2 && Math.abs(tb - fb) < 2) return null;

  const diff = (i: number) => Math.max(Math.abs(data[i] - tr), Math.abs(data[i + 1] - tg), Math.abs(data[i + 2] - tb));
  const mask = new Uint8Array(W * H); // 1 = 塗る
  const stack = [sx, sy];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;

  // スキャンライン方式
  while (stack.length) {
    const y = stack.pop()!;
    let x = stack.pop()!;
    while (x >= 0 && !mask[y * W + x] && diff((y * W + x) * 4) <= TOLERANCE) x--;
    x++;
    let up = false;
    let down = false;
    while (x < W && !mask[y * W + x] && diff((y * W + x) * 4) <= TOLERANCE) {
      mask[y * W + x] = 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (y > 0) {
        const ok = !mask[(y - 1) * W + x] && diff(((y - 1) * W + x) * 4) <= TOLERANCE;
        if (ok && !up) stack.push(x, y - 1);
        up = ok;
      }
      if (y < H - 1) {
        const ok = !mask[(y + 1) * W + x] && diff(((y + 1) * W + x) * 4) <= TOLERANCE;
        if (ok && !down) stack.push(x, y + 1);
        down = ok;
      }
      x++;
    }
  }

  // ふちの1px（線のアンチエイリアス部分）も塗る
  const x0 = Math.max(0, minX - 1);
  const x1 = Math.min(W - 1, maxX + 1);
  const y0 = Math.max(0, minY - 1);
  const y1 = Math.min(H - 1, maxY + 1);
  const edge: number[] = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = y * W + x;
      if (mask[p]) continue;
      const near =
        (x > 0 && mask[p - 1] === 1) || (x < W - 1 && mask[p + 1] === 1) || (y > 0 && mask[p - W] === 1) || (y < H - 1 && mask[p + W] === 1);
      if (near && diff(p * 4) <= EDGE_TOLERANCE) edge.push(p);
    }
  }
  for (const p of edge) mask[p] = 2;

  // 合成（濃さ < 100% のときは元の色と混ぜる）
  const a = fa / 255;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = y * W + x;
      if (!mask[p]) continue;
      const i = p * 4;
      data[i] = Math.round(fr * a + data[i] * (1 - a));
      data[i + 1] = Math.round(fg * a + data[i + 1] * (1 - a));
      data[i + 2] = Math.round(fb * a + data[i + 2] * (1 - a));
      data[i + 3] = 255;
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
