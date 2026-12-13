import { describe, expect, it } from "vitest";
import { anonToken, get, post, setup } from "./helpers";
import { setStatus } from "../src/worker/services/relay";
import type { Env } from "../src/worker/env";

type Ctx = ReturnType<typeof setup>;
const row = (ctx: Ctx, id: string) =>
  ctx.db.raw.prepare(`SELECT parent_id, root_id, depth, status, child_count, replaced_by, fills_id FROM submissions WHERE id = ?`).get(id) as any;

/** ピカチュウ(25) → フシギダネ(1) → ヒトカゲ(4) → ゼニガメ(7) */
async function chain(ctx: Ctx, n = 3) {
  const ids: { id: string; token: string }[] = [];
  const order = [25, 1, 4, 7, 133];
  for (let i = 0; i < n; i++) {
    const r = await post(ctx, i === 0 ? { start: 25, pokemonId: 25 } : { parentToken: ids[i - 1].token, pokemonId: order[i] });
    ids.push({ id: r.body.id!, token: r.body.shareToken! });
  }
  return ids;
}

describe("穴（削除された絵）の一覧", () => {
  it("後ろに続きがある非表示の絵だけが穴になり、前後の絵と一緒に出る", async () => {
    const ctx = setup();
    const [a, b, c] = await chain(ctx);
    const leaf = await post(ctx, { parentToken: c.token, pokemonId: 7 });
    await setStatus(ctx.deps, leaf.body.id!, "hidden"); // 続きのない絵は穴にならない
    expect((await get(ctx, "/api/holes")).body.items).toEqual([]);

    await setStatus(ctx.deps, b.id, "deleted");
    const holes = (await get(ctx, "/api/holes")).body.items;
    expect(holes).toHaveLength(1);
    expect(holes[0]).toMatchObject({ id: b.id, pokemon: { id: 1, name: "フシギダネ" }, depth: 2 });
    expect(holes[0].before.id).toBe(a.id);
    expect(holes[0].after.id).toBe(c.id);
    expect((await get(ctx, "/api/home")).body.holes.map((h: any) => h.id)).toEqual([b.id]);
    expect((await get(ctx, `/api/holes/${b.id}`)).body).toMatchObject({ id: b.id, following: { id: 4, name: "ヒトカゲ" } });
  });

  it("穴が続いているときは前側の穴だけを出し、埋めると次の穴が出る", async () => {
    const ctx = setup();
    const [, b, c] = await chain(ctx, 4);
    await setStatus(ctx.deps, c.id, "deleted");
    await setStatus(ctx.deps, b.id, "deleted");
    expect((await get(ctx, "/api/holes")).body.items.map((h: any) => h.id)).toEqual([b.id]);
    const filled = await post(ctx, { fill: b.id, pokemonId: 1 });
    expect(filled.body.filled).toBe(true);
    expect((await get(ctx, "/api/holes")).body.items.map((h: any) => h.id)).toEqual([c.id]);
    expect((await post(ctx, { fill: c.id, pokemonId: 4 })).body.filled).toBe(true);
    expect((await get(ctx, "/api/holes")).body.items).toEqual([]);
  });
});

describe("穴埋め", () => {
  it("埋めた絵が同じ位置に入り、後ろの続きを引き継ぐ。古いリンクは代わりの絵を開く", async () => {
    const ctx = setup();
    const [a, b, c] = await chain(ctx);
    await setStatus(ctx.deps, b.id, "deleted");
    expect(row(ctx, a.id).child_count).toBe(0);

    const f = await post(ctx, { fill: b.id, pokemonId: 1, anon: anonToken(9) });
    expect(f.status).toBe(201);
    expect(f.body.filled).toBe(true);
    const nf = row(ctx, f.body.id!);
    expect(nf).toMatchObject({ parent_id: a.id, root_id: a.id, depth: 2, child_count: 1, fills_id: b.id });
    expect(row(ctx, c.id).parent_id).toBe(f.body.id);
    expect(row(ctx, b.id)).toMatchObject({ replaced_by: f.body.id, child_count: 0 });
    expect(row(ctx, a.id).child_count).toBe(1);

    const lineage = (await get(ctx, `/api/s/${a.id}/lineage`)).body;
    expect(lineage.items.map((it: any) => it.id)).toEqual([a.id, f.body.id, c.id]);
    expect(lineage.items[1].pinchHitter).toBe(true);
    expect((await get(ctx, "/api/holes")).body.items).toEqual([]);

    // 古い共有リンク・詳細ページ
    expect((await get(ctx, `/api/r/${b.token}`)).body.parent.id).toBe(f.body.id);
    const old = await get(ctx, `/api/s/${b.id}`);
    expect(old.status).toBe(404);
    expect(old.body).toMatchObject({ code: "replaced", replacedBy: f.body.id });
    const again = await get(ctx, `/api/holes/${b.id}`);
    expect(again.status).toBe(409);
    expect(again.body.replacedBy).toBe(f.body.id);
  });

  it("先に埋められていたら、あとの人の絵はふつうの枝になる", async () => {
    const ctx = setup();
    const [a, b, c] = await chain(ctx);
    await setStatus(ctx.deps, b.id, "deleted");
    const first = await post(ctx, { fill: b.id, pokemonId: 1 });
    const second = await post(ctx, { fill: b.id, pokemonId: 1 });
    expect(second.status).toBe(201);
    expect(second.body.filled).toBe(false);
    expect(row(ctx, second.body.id!)).toMatchObject({ parent_id: a.id, depth: 2, child_count: 0, fills_id: null });
    expect(row(ctx, c.id).parent_id).toBe(first.body.id);
    expect(row(ctx, a.id).child_count).toBe(2);
  });

  it("1匹目の穴を埋めると、新しい1匹目になる", async () => {
    const ctx = setup();
    const [a, b] = await chain(ctx, 2);
    await setStatus(ctx.deps, a.id, "deleted");
    expect((await get(ctx, "/api/holes")).body.items[0]).toMatchObject({ id: a.id, before: null });
    const f = await post(ctx, { fill: a.id, pokemonId: 25 });
    expect(f.body.filled).toBe(true);
    expect(row(ctx, f.body.id!)).toMatchObject({ parent_id: null, root_id: a.id, depth: 1, child_count: 1 });
    expect(row(ctx, b.id).parent_id).toBe(f.body.id);
  });

  it("お題が違う・通報した人は埋められない。自分で消した人は描き直せる", async () => {
    const ctx = setup();
    const [, b] = await chain(ctx);
    await ctx.app.request(
      `/api/submissions/${b.id}/report`,
      { method: "POST", body: JSON.stringify({ reason: "spam" }), headers: { "Content-Type": "application/json", "X-Anon-Token": anonToken(5) } },
      {} as Env,
    );
    await setStatus(ctx.deps, b.id, "deleted");
    expect((await post(ctx, { fill: b.id, pokemonId: 4 })).body.code).toBe("wrong_pokemon");
    expect((await post(ctx, { fill: b.id, pokemonId: 1, anon: anonToken(5) })).body.code).toBe("reporter_cannot_fill");

    const ctx2 = setup();
    const ids = await chain(ctx2);
    await setStatus(ctx2.deps, ids[1].id, "deleted");
    expect((await post(ctx2, { fill: ids[1].id, pokemonId: 1 })).body.filled).toBe(true); // 同じ匿名トークン（自分）
  });

  it("埋めたあとに元の絵を戻すと、続きのない枝として戻る", async () => {
    const ctx = setup();
    const [a, b, c] = await chain(ctx);
    await setStatus(ctx.deps, b.id, "deleted");
    const f = await post(ctx, { fill: b.id, pokemonId: 1 });
    await setStatus(ctx.deps, b.id, "visible");
    expect(row(ctx, b.id)).toMatchObject({ status: "visible", child_count: 0, parent_id: a.id });
    expect(row(ctx, c.id).parent_id).toBe(f.body.id);
    expect(row(ctx, a.id).child_count).toBe(2);
  });

  it("埋める前に元の絵を戻せば、元の位置に戻る", async () => {
    const ctx = setup();
    const [, b, c] = await chain(ctx);
    await setStatus(ctx.deps, b.id, "deleted");
    await setStatus(ctx.deps, b.id, "visible");
    expect(row(ctx, c.id).parent_id).toBe(b.id);
    expect((await get(ctx, "/api/holes")).body.items).toEqual([]);
  });
});

describe("前の絵の続きから描いても穴が埋まる", () => {
  it("穴の前の絵の共有リンクから同じポケモンを描くと、穴埋めになる", async () => {
    const ctx = setup();
    const [a, b, c] = await chain(ctx);
    await setStatus(ctx.deps, b.id, "deleted");
    expect((await get(ctx, "/api/holes")).body.items.map((h: any) => h.id)).toEqual([b.id]);

    const f = await post(ctx, { parentToken: a.token, pokemonId: 1, anon: anonToken(9) });
    expect(f.status).toBe(201);
    expect(f.body.filled).toBe(true);
    expect(row(ctx, f.body.id!)).toMatchObject({ parent_id: a.id, depth: 2, fills_id: b.id });
    expect(row(ctx, c.id).parent_id).toBe(f.body.id);
    expect(row(ctx, b.id).replaced_by).toBe(f.body.id);
    expect((await get(ctx, "/api/holes?x=1")).body.items).toEqual([]);
    const lineage = (await get(ctx, `/api/s/${c.id}/lineage`)).body;
    expect(lineage.items.map((it: any) => it.id)).toEqual([a.id, f.body.id, c.id]);

    // もう埋まっていれば、次に描いた人はふつうの枝
    const g = await post(ctx, { parentToken: a.token, pokemonId: 1, anon: anonToken(10) });
    expect(g.body.filled).toBe(false);
    expect(row(ctx, g.body.id!).fills_id).toBe(null);
  });
});

describe("これまでに残っていた穴を直す（0017）", () => {
  it("穴の横に同じポケモンの続きがあれば、その絵で埋めたことにする", async () => {
    const { readFileSync } = await import("node:fs");
    const { splitSql } = await import("../src/worker/lib/schema");
    const ctx = setup();
    const [a, b, c] = await chain(ctx);
    // 前の絵から同じポケモンが描かれたあとに、穴になった（これまではこの形で穴が残っていた）
    const s = await post(ctx, { parentToken: a.token, pokemonId: 1, anon: anonToken(8) });
    await setStatus(ctx.deps, b.id, "deleted");
    expect((await get(ctx, "/api/holes")).body.items.map((h: any) => h.id)).toEqual([b.id]);

    for (const sql of splitSql(readFileSync("migrations/0017_fill_holes_by_sibling.sql", "utf8"))) await ctx.db.run(sql);
    expect(row(ctx, b.id)).toMatchObject({ replaced_by: s.body.id, child_count: 0 });
    expect(row(ctx, s.body.id!)).toMatchObject({ fills_id: b.id, child_count: 1 });
    expect(row(ctx, c.id).parent_id).toBe(s.body.id);
    expect((await get(ctx, "/api/holes?x=1")).body.items).toEqual([]);
    const lineage = (await get(ctx, `/api/s/${a.id}/lineage?x=1`)).body;
    expect(lineage.items.map((it: any) => it.id)).toEqual([a.id, s.body.id, c.id]);
  });
});
