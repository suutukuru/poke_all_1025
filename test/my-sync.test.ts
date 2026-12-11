import { describe, expect, it } from "vitest";
import { anonToken, post, setup } from "./helpers";
import type { Env } from "../src/worker/env";

type Ctx = ReturnType<typeof setup>;
async function call(ctx: Ctx, path: string, anon?: string, body: object = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (anon) headers["X-Anon-Token"] = anon;
  const res = await ctx.app.request(`/api${path}`, { method: "POST", body: JSON.stringify(body), headers }, {} as Env);
  return { status: res.status, body: (await res.json()) as any };
}

describe("引き継ぎ（自分の絵といいね）", () => {
  it("同じ引き継ぎコードなら、どの端末からでも自分の絵といいねが返る", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(1) });
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 60_000);
    const b = await post(ctx, { start: 1, pokemonId: 1, anon: anonToken(2), ip: "10.0.0.2" });
    expect((await call(ctx, `/submissions/${b.body.id}/like`, anonToken(1), { like: true })).status).toBe(200);

    const r = await call(ctx, "/my/sync", anonToken(1));
    expect(r.status).toBe(200);
    expect(r.body.mine).toHaveLength(1);
    expect(r.body.mine[0]).toMatchObject({ id: a.body.id, shareToken: a.body.shareToken, depth: 1 });
    expect(r.body.likes).toEqual([b.body.id]);

    // ほかの人のコードでは、その人のものだけ
    const other = await call(ctx, "/my/sync", anonToken(2));
    expect(other.body.mine.map((s: any) => s.id)).toEqual([b.body.id]);
    expect(other.body.likes).toEqual([]);

    // 引き継いだ端末からは、自分の絵を消せる
    expect((await call(ctx, `/submissions/${a.body.id}/delete`, anonToken(1))).status).toBe(200);
    expect((await call(ctx, "/my/sync", anonToken(1))).body.mine).toEqual([]);
  });

  it("コードがなければ断る", async () => {
    const ctx = setup();
    expect((await call(ctx, "/my/sync")).status).toBe(400);
  });
});
