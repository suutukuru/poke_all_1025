import { describe, expect, it } from "vitest";
import { chainChunks, chainLayout, columnsFor } from "../src/client/drawing/chainImage";

describe("一本道の画像の分け方", () => {
  it("36匹までは1枚、それより長いと均等に分ける", () => {
    expect(chainChunks(0)).toEqual([]);
    expect(chainChunks(5)).toEqual([{ from: 0, to: 5 }]);
    expect(chainChunks(36)).toEqual([{ from: 0, to: 36 }]);
    expect(chainChunks(37)).toEqual([
      { from: 0, to: 36 },
      { from: 36, to: 37 },
    ]);
    expect(chainChunks(98).map((c) => c.to - c.from)).toEqual([36, 36, 26]);
    const big = chainChunks(1025);
    expect(big[0].from).toBe(0);
    expect(big[big.length - 1].to).toBe(1025);
    expect(Math.max(...big.map((c) => c.to - c.from))).toBeLessThanOrEqual(36);
  });

  it("全部まとめる版は、iPhone でも作れる画素数に収める", () => {
    for (const n of [37, 100, 500, 1025]) {
      const l = chainLayout(n);
      const rows = Math.ceil(n / l.cols);
      const k = l.width / 1080;
      const height = (170 + 120) * k + rows * (l.tile * 1.16 + 6 + l.gap);
      expect(l.width * height).toBeLessThan(16_000_000);
      expect(l.tile).toBeGreaterThanOrEqual(48);
    }
  });

  it("枚数に合わせて列を決める", () => {
    expect([1, 2, 4, 5, 9, 10, 16, 20, 36].map(columnsFor)).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 6]);
  });
});
