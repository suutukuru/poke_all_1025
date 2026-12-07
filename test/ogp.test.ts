import { describe, expect, it } from "vitest";
import { anonToken, fakeJpeg, fakePng, post, setup } from "./helpers";
import type { Env } from "../src/worker/env";

const H = { "X-Admin-Request": "1" };

describe("共有カードの作り直し（管理画面）", () => {
  it("公開中の絵を古い順に返し、作り直したカードで置き換える。カードのURLには版をつける", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 60_000);
    const b = await post(ctx, { start: 4, pokemonId: 4, anon: anonToken(2), ip: "203.0.113.2" });
    expect(b.status).toBe(201);
    const targets = (await (await ctx.app.request("/api/admin/ogp/targets", { headers: H }, {} as Env)).json()) as { ids: string[] };
    expect(targets.ids).toEqual([a.body.id, b.body.id]);

    const card = fakeJpeg(1200, 630, 200);
    const put = await ctx.app.request(`/api/admin/ogp/${a.body.id}`, { method: "PUT", headers: { ...H, "Content-Type": "image/jpeg" }, body: card }, {} as Env);
    expect(put.status).toBe(200);
    const img = await ctx.app.request(`/img/o/${a.body.id}.jpg`, {}, {} as Env);
    expect(new Uint8Array(await img.arrayBuffer()).length).toBe(200);

    // 大きさや形式が違うものは保存しない
    const bad = await ctx.app.request(`/api/admin/ogp/${a.body.id}`, { method: "PUT", headers: { ...H, "Content-Type": "image/png" }, body: fakePng(1200, 630) }, {} as Env);
    expect(bad.status).toBe(400);

    const page = await (await ctx.app.request(`/s/${a.body.id}`, {}, { ASSETS: { fetch: async () => new Response("<html><head><!--app-head--></head><body></body></html>", { headers: { "Content-Type": "text/html" } }) } } as unknown as Env)).text();
    expect(page).toMatch(new RegExp(`/img/o/${a.body.id}\\.jpg\\?v=\\d+`));
  });
});
