import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS のスクリプト（型なし）
import { OUT, parseDict, renderTexts } from "../scripts/gen-texts.mjs";
import { ja } from "../src/shared/i18n/ja";
import { format, rich, t } from "../src/shared/i18n";

describe("文言の辞書", () => {
  it("docs/TEXTS.md が辞書と同じ（古ければ npm run gen:texts）", () => {
    expect(readFileSync(OUT, "utf8")).toBe(renderTexts());
  });

  it("一覧に辞書のキーがもれなく載る", () => {
    const listed = (parseDict(readFileSync("src/shared/i18n/ja.ts", "utf8")) as { items: [string, string][] }[]).flatMap((s) => s.items.map(([k]) => k));
    expect(listed.sort()).toEqual(Object.keys(ja).sort());
  });

  it("タグの開きと閉じがそろっている", () => {
    for (const [k, v] of Object.entries(ja)) {
      const open = [...v.matchAll(/<(\w+)>/g)].map((m) => m[1]);
      const close = [...v.matchAll(/<\/(\w+)>/g)].map((m) => m[1]);
      expect(close, k).toEqual(open);
    }
  });

  it("値を差し込む・タグを分ける", () => {
    expect(format("{a}と{b}と{c}", { a: 1, b: "x" })).toBe("1とxと{c}");
    expect(t("common.drawingAlt", { name: "ピカチュウ" })).toBe("ピカチュウの絵");
    expect(rich("homePage.mode", { b: (s) => `[${s}]` }, { name: "全国" })).toEqual(["モード：", "[全国]"]);
  });
});
