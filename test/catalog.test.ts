import { describe, expect, it } from "vitest";
import { get, post, setup, setupDb } from "./helpers";
import { getCatalog, nextInCatalog, resetCatalogCache } from "../src/worker/lib/catalog";
import { nextExpr } from "../src/worker/services/themes";
import { THEME_LIST } from "../src/shared/themes";

const CSV = `order,dex,name,generation
1,25,ピカチュウ,1
2,1,フシギダネ,1
3,4,ヒトカゲ,1
4,7,ゼニガメ,1
5,133,イーブイ,1
6,152,チコリータ,2
7,155,ヒノアラシ,2
`;

describe("覚えておくお題データ", () => {
  it("次のポケモンは SQL（nextExpr）と同じ。無効なポケモンや、順番の途中の無効なポケモンも同じに扱う", async () => {
    const db = setupDb(CSV);
    db.raw.exec(`UPDATE pokemons SET is_active = 0 WHERE id IN (4, 155)`);
    db.raw.exec(`INSERT INTO theme_orders (theme, "order", pokemon_id) VALUES ('ierukana', 1, 1), ('ierukana', 2, 4), ('ierukana', 3, 133), ('ierukana', 4, 25), ('ierukana', 5, 155)`);
    const catalog = await getCatalog(db);
    let compared = 0;
    for (const t of THEME_LIST) {
      const rows = await db.all<{ id: number; ord: number; nid: number | null }>(
        `SELECT p.id, p."order" AS ord, ${nextExpr("id")} AS nid FROM pokemons p, (SELECT ? AS theme) s ORDER BY p.id`,
        [t.slug],
      );
      for (const r of rows) {
        expect([t.slug, r.id, nextInCatalog(catalog, t.slug, r.id, r.ord)?.id ?? null]).toEqual([t.slug, r.id, r.nid]);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(30);
  });

  it("絵を描いたら、全体の進み具合と図鑑の枚数がすぐ変わる", async () => {
    const ctx = setup();
    expect((await get(ctx, "/api/home")).body.progress).toEqual({ posted: 0, total: 5 });
    expect((await get(ctx, "/api/dex")).body.find((p: { id: number }) => p.id === 25).count).toBe(0);
    expect((await post(ctx, { start: 25, pokemonId: 25 })).status).toBe(201);
    expect((await get(ctx, "/api/home")).body.progress).toEqual({ posted: 1, total: 5 });
    expect((await get(ctx, "/api/dex")).body.find((p: { id: number }) => p.id === 25).count).toBe(1);
  });

  it("つながりの「次のポケモン」も今までどおり", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const r = await get(ctx, `/api/s/${b.body.id}/lineage`);
    expect(r.body.items.map((i: { nextName: string | null }) => i.nextName)).toEqual(["フシギダネ", "ヒトカゲ"]);
    expect(r.body.lastHasNext).toBe(true);
    // あとからポケモンを無効にしても、名前は出る（お題データにないぶんは DB から読む）
    ctx.db.raw.exec(`UPDATE pokemons SET is_active = 0 WHERE id = 1`);
    resetCatalogCache();
    const r2 = await get(ctx, `/api/s/${b.body.id}/lineage`);
    expect(r2.body.items.map((i: { pokemon: { name: string } }) => i.pokemon.name)).toEqual(["ピカチュウ", "フシギダネ"]);
    expect(r2.body.items.map((i: { nextName: string | null }) => i.nextName)).toEqual(["ヒトカゲ", "ヒトカゲ"]);
  });
});
