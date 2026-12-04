import { describe, expect, it } from "vitest";
import { anonToken, post, setup } from "./helpers";
import { setStatus } from "../src/worker/services/relay";
import type { Env } from "../src/worker/env";

type Ctx = ReturnType<typeof setup>;
async function updates(ctx: Ctx, ids: string[], since: string, anon = anonToken(1)) {
  const res = await ctx.app.request(
    "/api/my/updates",
    { method: "POST", body: JSON.stringify({ ids, since }), headers: { "Content-Type": "application/json", "X-Anon-Token": anon } },
    {} as Env,
  );
  return { status: res.status, body: (await res.json()) as any };
}
const later = (ctx: Ctx, min: number) => (ctx.clock.now = new Date(ctx.clock.now.getTime() + min * 60_000));

describe("続きが描かれたお知らせ", () => {
  it("ほかの人が描いた続きだけを、絵ごとにまとめて知らせる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(1) });
    const since = ctx.clock.now.toISOString();
    later(ctx, 1);
    // 自分で続けて描いた分は知らせない
    const mine = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(1) });
    expect((await updates(ctx, [a.body.id!], since)).body.items).toEqual([]);

    later(ctx, 1);
    await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) });
    later(ctx, 1);
    const c = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(3) });
    const r = await updates(ctx, [a.body.id!, mine.body.id!], since);
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(1);
    expect(r.body.items[0]).toMatchObject({ parent: { id: a.body.id, pokemon: { id: 25 }, depth: 1 }, count: 2, latest: { id: c.body.id } });

    // 見たあと（since を進めた後）は出ない
    expect((await updates(ctx, [a.body.id!], ctx.clock.now.toISOString())).body.items).toEqual([]);
  });

  it("非表示の続きや、非表示になった自分の絵は知らせない。不正な入力は無視する", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(1) });
    const since = ctx.clock.now.toISOString();
    later(ctx, 1);
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) });
    await setStatus(ctx.deps, b.body.id!, "hidden");
    expect((await updates(ctx, [a.body.id!], since)).body.items).toEqual([]);
    expect((await updates(ctx, ["bad", 3 as any], "xx")).body.items).toEqual([]);
    const res = await ctx.app.request("/api/my/updates", { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } }, {} as Env);
    expect(res.status).toBe(400); // 匿名トークンなし
  });
});
