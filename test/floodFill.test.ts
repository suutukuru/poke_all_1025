import { describe, expect, it } from "vitest";
import { floodFill } from "../src/client/drawing/floodFill";
import { History } from "../src/client/drawing/history";

function img(w: number, h: number, fill = 255) {
  const data = new Uint8ClampedArray(w * h * 4).fill(fill);
  return { width: w, height: h, data, colorSpace: "srgb" } as unknown as ImageData;
}
const px = (im: ImageData, x: number, y: number) => [...im.data.slice((y * im.width + x) * 4, (y * im.width + x) * 4 + 3)];

describe("塗りつぶし", () => {
  it("線で囲まれた内側だけを塗る", () => {
    const im = img(10, 10);
    // x=5 に黒い縦線
    for (let y = 0; y < 10; y++) im.data.set([0, 0, 0, 255], (y * 10 + 5) * 4);
    const r = floodFill(im, 1, 1, [255, 0, 0, 255]);
    expect(r).toEqual({ x: 0, y: 0, w: 6, h: 10 });
    expect(px(im, 0, 0)).toEqual([255, 0, 0]);
    expect(px(im, 4, 9)).toEqual([255, 0, 0]);
    expect(px(im, 5, 5)).toEqual([0, 0, 0]); // 真っ黒の線は塗らない
    expect(px(im, 7, 5)).toEqual([255, 255, 255]); // 反対側は塗らない
  });

  it("線のふちの中間色は1pxだけ塗る", () => {
    const im = img(10, 1);
    im.data.set([128, 128, 128, 255], 5 * 4); // 半透明っぽいふち
    im.data.set([0, 0, 0, 255], 6 * 4);
    floodFill(im, 0, 0, [0, 0, 255, 255]);
    expect(px(im, 5, 0)).toEqual([0, 0, 255]);
    expect(px(im, 6, 0)).toEqual([0, 0, 0]);
  });

  it("同じ色なら何もしない・範囲外は null", () => {
    expect(floodFill(img(4, 4), 0, 0, [255, 255, 255, 255])).toBeNull();
    expect(floodFill(img(4, 4), 9, 9, [0, 0, 0, 255])).toBeNull();
  });
});

describe("履歴", () => {
  it("元に戻す・やり直し、新しい操作でやり直しは消える", () => {
    const h = new History();
    const e = (n: number) => ({ x: n, y: 0, before: img(1, 1), after: img(1, 1) });
    h.push(e(1));
    h.push(e(2));
    expect(h.undo()?.x).toBe(2);
    expect(h.canRedo).toBe(true);
    expect(h.redo()?.x).toBe(2);
    h.undo();
    h.push(e(3));
    expect(h.canRedo).toBe(false);
    expect(h.undo()?.x).toBe(3);
    expect(h.undo()?.x).toBe(1);
    expect(h.canUndo).toBe(false);
  });
});
