import { describe, expect, it } from "vitest";
import { randomToken, ulid } from "../src/worker/lib/ids";
import { sniffImage } from "../src/worker/lib/image";
import { normalizeForMatch } from "../src/worker/lib/ngword";
import { escapeHtml, scriptJson } from "../src/worker/lib/http";
import { fakePng, fakeWebp } from "./helpers";

describe("lib", () => {
  it("ULID は26文字で時系列順", () => {
    const a = ulid(1_000_000);
    const b = ulid(2_000_000);
    expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(a < b).toBe(true);
  });
  it("共有トークンは12文字の英数字で重複しない", () => {
    const set = new Set(Array.from({ length: 2000 }, () => randomToken()));
    expect(set.size).toBe(2000);
    for (const t of set) expect(t).toMatch(/^[A-Za-z0-9]{12}$/);
  });
  it("画像ヘッダーを読む", () => {
    expect(sniffImage(fakePng(512, 512).buffer as ArrayBuffer)).toEqual({ format: "png", width: 512, height: 512 });
    expect(sniffImage(fakeWebp(512, 300).buffer as ArrayBuffer)).toEqual({ format: "webp", width: 512, height: 300 });
  });
  it("NGワード用の正規化", () => {
    expect(normalizeForMatch("ﾊﾞ カ！")).toBe("ばか");
    expect(normalizeForMatch("ＡＢＣ")).toBe("abc");
  });
  it("HTML埋め込みのエスケープ", () => {
    expect(escapeHtml(`"<a>'&`)).toBe("&quot;&lt;a&gt;&#39;&amp;");
    expect(scriptJson({ x: "</script>" })).not.toContain("</script>");
  });
});

describe("JPEG", () => {
  it("寸法を読む", async () => {
    const { fakeJpeg } = await import("./helpers");
    expect(sniffImage(fakeJpeg(1200, 630).buffer as ArrayBuffer)).toEqual({ format: "jpeg", width: 1200, height: 630 });
  });
});
