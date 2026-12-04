import { describe, expect, it } from "vitest";
import { chainChunks, columnsFor } from "../src/client/drawing/chainImage";

describe("一本道の画像の分け方", () => {
  it("36匹までは1枚、それより長いと均等に分ける", () => {
    expect(chainChunks(0)).toEqual([]);
    expect(chainChunks(5)).toEqual([{ from: 0, to: 5 }]);
    expect(chainChunks(36)).toEqual([{ from: 0, to: 36 }]);
    expect(chainChunks(37)).toEqual([
      { from: 0, to: 19 },
      { from: 19, to: 37 },
    ]);
    const big = chainChunks(1025);
    expect(big[0].from).toBe(0);
    expect(big[big.length - 1].to).toBe(1025);
    expect(Math.max(...big.map((c) => c.to - c.from))).toBeLessThanOrEqual(36);
  });

  it("枚数に合わせて列を決める", () => {
    expect([1, 2, 4, 5, 9, 10, 16, 20, 36].map(columnsFor)).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 6]);
  });
});
