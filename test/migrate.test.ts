import { describe, expect, it } from "vitest";
import { post, setup } from "./helpers";
import { DbStorage, MigratingStorage, R2Storage, QUARANTINE_PREFIX } from "../src/worker/adapters/storage";
import { setStatus } from "../src/worker/services/relay";
import type { Env } from "../src/worker/env";

/** テスト用の R2 バケット（使うメソッドだけ） */
class FakeBucket {
  readonly map = new Map<string, { data: ArrayBuffer; httpMetadata?: { contentType?: string } }>();
  async put(key: string, data: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }) {
    this.map.set(key, { data: data.slice(0), httpMetadata: opts?.httpMetadata });
  }
  async get(key: string) {
    const o = this.map.get(key);
    return o ? { body: o.data, httpMetadata: o.httpMetadata, size: o.data.byteLength, arrayBuffer: async () => o.data } : null;
  }
  async delete(key: string) {
    this.map.delete(key);
  }
}

/** D1 に画像を保存した状態で投稿を作り、そのあと R2 を有効にする */
async function withD1Images() {
  const ctx = setup();
  const d1 = new DbStorage(ctx.db);
  ctx.deps.storage = d1;
  const a = await post(ctx, { start: 25, pokemonId: 25 });
  const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
  await setStatus(ctx.deps, b.body.id!, "hidden");
  const pub = new FakeBucket();
  const priv = new FakeBucket();
  const storage = new MigratingStorage(new R2Storage(pub as unknown as R2Bucket, priv as unknown as R2Bucket), d1, ctx.db);
  ctx.deps.storage = storage;
  return { ctx, a: a.body.id!, b: b.body.id!, pub, priv, storage };
}

const img = (ctx: ReturnType<typeof setup>, path: string) => ctx.app.request(path, {}, {} as Env);

describe("D1 から R2 への移行", () => {
  it("R2 を有効にしても、D1 に残っている古い画像はそのまま表示でき、新しい画像は R2 に保存する", async () => {
    const { ctx, a, pub } = await withD1Images();
    expect((await img(ctx, `/img/s/${a}.webp`)).status).toBe(200);
    const c = await post(ctx, { start: 25, pokemonId: 25 });
    expect(pub.map.has(`s/${c.body.id}.webp`)).toBe(true);
    expect((await img(ctx, `/img/s/${c.body.id}.webp`)).status).toBe(200);
  });

  it("移行中でも、D1 の画像の非表示・復元ができる", async () => {
    const { ctx, a } = await withD1Images();
    await setStatus(ctx.deps, a, "hidden");
    expect((await img(ctx, `/img/s/${a}.webp`)).status).toBe(404);
    await setStatus(ctx.deps, a, "visible");
    expect((await img(ctx, `/img/s/${a}.webp`)).status).toBe(200);
  });

  it("管理画面から少しずつ移せる。非表示の画像は非公開のバケットへ移す", async () => {
    const { ctx, a, b, pub, priv } = await withD1Images();
    const status = await (await img(ctx, "/api/admin/storage")).json();
    expect(status).toMatchObject({ backend: "r2+d1", imageCount: 4 });

    const first = await (await ctx.app.request("/api/admin/storage/migrate?limit=3", { method: "POST", headers: { "X-Admin-Request": "1" } }, {} as Env)).json();
    expect(first).toEqual({ moved: 3, remaining: 1 });
    const second = await (await ctx.app.request("/api/admin/storage/migrate?limit=3", { method: "POST", headers: { "X-Admin-Request": "1" } }, {} as Env)).json();
    expect(second).toEqual({ moved: 1, remaining: 0 });

    expect(pub.map.has(`s/${a}.webp`)).toBe(true);
    expect(pub.map.get(`s/${a}.webp`)!.httpMetadata!.contentType).toBe("image/webp");
    expect(pub.map.has(`s/${b}.webp`)).toBe(false);
    expect(priv.map.has(`${QUARANTINE_PREFIX}s/${b}.webp`)).toBe(true);
    expect((await img(ctx, `/img/s/${a}.webp`)).status).toBe(200);
    expect((await img(ctx, `/img/s/${b}.webp`)).status).toBe(404);
    // 移したあとも、非表示にしていた絵を戻せる
    await setStatus(ctx.deps, b, "visible");
    expect((await img(ctx, `/img/s/${b}.webp`)).status).toBe(200);
  });

  it("R2 がないときに移そうとするとエラー", async () => {
    const ctx = setup();
    const res = await ctx.app.request("/api/admin/storage/migrate", { method: "POST", headers: { "X-Admin-Request": "1" } }, {} as Env);
    expect(res.status).toBe(409);
  });
});
