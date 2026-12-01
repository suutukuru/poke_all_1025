import { describe, expect, it } from "vitest";
import { DbStorage } from "../src/worker/adapters/storage";
import { createApp } from "../src/worker/app";
import { parseConfig, type Deps, type Env } from "../src/worker/env";
import { fakeJpeg, fakeWebp, setupDb } from "./helpers";

async function bytes(o: { body: ReadableStream | ArrayBuffer } | null) {
  return o ? new Uint8Array(o.body as ArrayBuffer) : null;
}

describe("DbStorage（画像をDBに保存）", () => {
  it("保存・取得・退避・復元・削除", async () => {
    const db = setupDb();
    const s = new DbStorage(db);
    const data = fakeWebp(512, 512).buffer;
    await s.put("s/A.webp", data, "image/webp");
    const got = await s.get("s/A.webp");
    expect(got?.contentType).toBe("image/webp");
    expect(await bytes(got)).toEqual(new Uint8Array(data));

    expect(await s.quarantine("s/A.webp")).toBe(true);
    expect(await s.get("s/A.webp")).toBeNull();
    expect(await bytes(await s.getQuarantined("s/A.webp"))).toEqual(new Uint8Array(data));

    expect(await s.restore("s/A.webp")).toBe(true);
    expect(await s.get("s/A.webp")).not.toBeNull();
    await s.delete("s/A.webp");
    expect(await s.get("s/A.webp")).toBeNull();
  });

  it("投稿〜画像配信〜非表示までDBストレージで通る", async () => {
    const db = setupDb();
    const deps: Deps = {
      db,
      storage: new DbStorage(db),
      config: parseConfig({ ENVIRONMENT: "development", TOKEN_PEPPER: "t" }),
      now: () => new Date("2026-12-01T00:00:00Z"),
      verifyTurnstile: async () => true,
    };
    const app = createApp(() => deps);
    const form = new FormData();
    form.set("start_pokemon_id", "25");
    form.set("pokemon_id", "25");
    form.set("image", new Blob([fakeWebp(512, 512)]), "a.webp");
    form.set("ogp", new Blob([fakeJpeg(1200, 630)]), "o.jpg");
    const res = await app.request("/api/submissions", { method: "POST", body: form, headers: { "X-Anon-Token": "x".repeat(20) } }, {} as Env);
    const { id } = (await res.json()) as { id: string };
    const img = await app.request(`/img/s/${id}.webp`, {}, {} as Env);
    expect(img.status).toBe(200);
    expect(img.headers.get("Content-Type")).toBe("image/webp");
    expect((await app.request(`/img/o/${id}.jpg`, {}, {} as Env)).status).toBe(200);
    await app.request(`/api/admin/submissions/${id}/status`, { method: "POST", body: JSON.stringify({ status: "hidden" }), headers: { "X-Admin-Request": "1" } }, {} as Env);
    expect((await app.request(`/img/s/${id}.webp`, {}, {} as Env)).status).toBe(404);
  });
});
