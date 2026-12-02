import { describe, expect, it } from "vitest";
import { anonToken, get, post, setup } from "./helpers";
import type { Env } from "../src/worker/env";
import { regionOf } from "../src/shared/themes";

// サンプルのお題：ピカチュウ(25)→フシギダネ(1)→ヒトカゲ(4)→ゼニガメ(7)→イーブイ(133)
describe("モード（テーマ）", () => {
  it("カントー図鑑は図鑑番号順：1匹目はフシギダネ、次は（データにある）ヒトカゲ", async () => {
    const ctx = setup({ ALLOW_EMPTY_START: "false" });
    const start = await get(ctx, "/api/start/1?theme=kanto");
    expect(start.body).toMatchObject({ allowed: true, theme: { slug: "kanto", name: "カントー図鑑" }, following: { id: 4, name: "ヒトカゲ" } });
    // カントー図鑑ではピカチュウからは始められない
    expect((await get(ctx, "/api/start/25?theme=kanto")).body.allowed).toBe(false);

    const a = await post(ctx, { start: 1, theme: "kanto", pokemonId: 1 });
    expect(a.status).toBe(201);
    const detail = (await get(ctx, `/api/s/${a.body.id}`)).body;
    expect(detail.theme.slug).toBe("kanto");
    expect(detail.next).toEqual({ id: 4, name: "ヒトカゲ" });
    // オールスターズの順（フシギダネの次はヒトカゲ）とは違う例：ヒトカゲ→ゼニガメ→ピカチュウ→イーブイ
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 4 });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 7 });
    expect((await get(ctx, `/api/s/${c.body.id}`)).body.next).toEqual({ id: 25, name: "ピカチュウ" });
    // 続きは親のテーマを引き継ぐ
    expect((await get(ctx, `/api/s/${c.body.id}`)).body.theme.slug).toBe("kanto");
    // 違うポケモンは拒否
    expect((await post(ctx, { parentToken: c.body.shareToken, pokemonId: 133 })).body.code).toBe("wrong_pokemon");
  });

  it("地方の最後のポケモンの次はない（ジョウト以降のポケモンには進まない）", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 133, theme: "national", pokemonId: 133, anon: anonToken(3) });
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.next).toBeNull();
  });

  it("いえるかな？はCSVを入れるまで準備中、入れると始められる", async () => {
    const ctx = setup({ ALLOW_EMPTY_START: "false" });
    let home = (await get(ctx, "/api/home")).body;
    expect(home.themes.find((t: any) => t.slug === "ierukana")).toMatchObject({ total: 0, first: null });
    expect((await get(ctx, "/api/start/25?theme=ierukana")).body.allowed).toBe(false);

    const headers = { "Content-Type": "text/csv", "X-Admin-Request": "1" };
    const res = await ctx.app.request(
      "/api/admin/pokemons/import?theme=ierukana",
      { method: "POST", headers, body: "order,dex,name,generation\n1,133,イーブイ,1\n2,25,ピカチュウ,1\n3,7,ゼニガメ,1\n" },
      {} as Env,
    );
    expect(await res.json()).toEqual({ ok: true, count: 3 });
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 60_000);
    home = (await get(ctx, "/api/home?x=2")).body;
    expect(home.themes.find((t: any) => t.slug === "ierukana")).toMatchObject({ total: 3, first: { id: 133, name: "イーブイ" } });
    const a = await post(ctx, { start: 133, theme: "ierukana", pokemonId: 133 });
    expect(a.status).toBe(201);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.next).toEqual({ id: 25, name: "ピカチュウ" });
    // オールスターズの順番は変わらない
    expect((await get(ctx, "/api/home?x=3")).body.firstPokemon).toEqual({ id: 25, name: "ピカチュウ" });
  });

  it("図鑑順モードにはCSVを読み込めない・不明なモードは400", async () => {
    const ctx = setup();
    const res = await ctx.app.request(
      "/api/admin/pokemons/import?theme=kanto",
      { method: "POST", headers: { "X-Admin-Request": "1" }, body: "order,dex,name,generation\n1,1,フシギダネ,1\n" },
      {} as Env,
    );
    expect(res.status).toBe(400);
    expect((await post(ctx, { start: 25, theme: "nope", pokemonId: 25 })).status).toBe(400);
  });

  it("迷子のリレーは各モードの最後のポケモンを除く", async () => {
    const ctx = setup();
    const kantoLast = await post(ctx, { start: 133, theme: "national", pokemonId: 133 });
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 49 * 3600_000);
    expect((await get(ctx, "/api/batons")).body.items.map((s: any) => s.id)).not.toContain(kantoLast.body.id);
  });

  it("地方名", () => {
    expect(regionOf(1)?.name).toBe("カントー");
    expect(regionOf(152)?.name).toBe("ジョウト");
    expect(regionOf(900)?.name).toBe("ヒスイ");
    expect(regionOf(1025)?.name).toBe("パルデア");
  });
});

describe("いえるかな等の順番CSVの取り込みSQL（D1 の制限対策）", () => {
  it("UNION をつなげず複数行 VALUES で入れる。DBにないポケモンは除く", async () => {
    const { themeOrderStatements } = await import("../src/worker/services/themes");
    const rows = Array.from({ length: 160 }, (_, i) => ({ order: i + 1, dex: i + 1 }));
    const { statements, skipped } = themeOrderStatements("ierukana", rows, new Set(rows.slice(0, 150).map((r) => r.dex)));
    expect(skipped).toBe(10);
    for (const s of statements) expect(s.sql).not.toMatch(/UNION/i);
    expect(statements[1].sql).toMatch(/VALUES \('ierukana', 1, 1\)/);
  });
});

describe("曲のタイミング（呼ばれる瞬間）", () => {
  it("管理画面で記録すると詳細に YouTube のリンクが出る。消すと出なくなる", async () => {
    const ctx = setup();
    const headers = { "Content-Type": "application/json", "X-Admin-Request": "1" };
    const list = (await (await ctx.app.request("/api/admin/marks?theme=allstars", {}, {} as Env)).json()) as any;
    expect(list.videoId).toBe("PqOBtBOsB_I");
    expect(list.items.map((r: any) => r.name)).toEqual(["ピカチュウ", "フシギダネ", "ヒトカゲ", "ゼニガメ", "イーブイ"]);
    expect(list.items[0].seconds).toBeNull();

    const marks = list.items.map((r: any, i: number) => ({ pokemonId: r.pokemonId, seconds: 10.25 + i * 1.5 }));
    const put = await ctx.app.request("/api/admin/marks", { method: "PUT", headers, body: JSON.stringify({ theme: "allstars", marks }) }, {} as Env);
    expect(await put.json()).toEqual({ ok: true, saved: 5, cleared: 0 });

    const s = await post(ctx, { start: 25, pokemonId: 25 });
    const d = (await get(ctx, `/api/s/${s.body.id}`)).body;
    expect(d.songMoment).toEqual({ url: "https://youtu.be/PqOBtBOsB_I?t=9", seconds: 10.25 });

    await ctx.app.request("/api/admin/marks", { method: "PUT", headers, body: JSON.stringify({ theme: "allstars", marks: [{ pokemonId: 25, seconds: null }] }) }, {} as Env);
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 60_000);
    const s2 = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(4) });
    expect((await get(ctx, `/api/s/${s2.body.id}`)).body.songMoment).toBeNull();
  });

  it("不正な値・動画のないモードは400", async () => {
    const ctx = setup();
    const headers = { "Content-Type": "application/json", "X-Admin-Request": "1" };
    const bad = await ctx.app.request("/api/admin/marks", { method: "PUT", headers, body: JSON.stringify({ theme: "allstars", marks: [{ pokemonId: 25, seconds: -1 }] }) }, {} as Env);
    expect(bad.status).toBe(400);
    expect((await ctx.app.request("/api/admin/marks?theme=kanto", {}, {} as Env)).status).toBe(400);
  });
});

describe("曲のタイミングをまとめてずらす", () => {
  it("全件を ±秒 ずらし、0未満にはならない", async () => {
    const ctx = setup();
    const headers = { "Content-Type": "application/json", "X-Admin-Request": "1" };
    await ctx.app.request("/api/admin/marks", { method: "PUT", headers, body: JSON.stringify({ theme: "allstars", marks: [{ pokemonId: 25, seconds: 10 }, { pokemonId: 1, seconds: 0.5 }] }) }, {} as Env);
    const r = await ctx.app.request("/api/admin/marks/shift", { method: "POST", headers, body: JSON.stringify({ theme: "allstars", delta: 1 }) }, {} as Env);
    expect(await r.json()).toEqual({ ok: true, shifted: 2 });
    await ctx.app.request("/api/admin/marks/shift", { method: "POST", headers, body: JSON.stringify({ theme: "allstars", delta: -2 }) }, {} as Env);
    const list = (await (await ctx.app.request("/api/admin/marks?theme=allstars", {}, {} as Env)).json()) as any;
    const by = Object.fromEntries(list.items.map((i: any) => [i.pokemonId, i.seconds]));
    expect(by[25]).toBe(9);
    expect(by[1]).toBe(0);
    expect((await ctx.app.request("/api/admin/marks/shift", { method: "POST", headers, body: JSON.stringify({ theme: "allstars", delta: 0 }) }, {} as Env)).status).toBe(400);
  });
});

describe("一度きりのデータ更新：オールスターズの記録を1秒遅くする", () => {
  it("適用前からある記録だけ +1 秒になる", async () => {
    const { SqliteDb } = await import("./helpers");
    const { MIGRATIONS } = await import("../src/worker/schema.generated");
    const { ensureSchema, resetSchemaCache } = await import("../src/worker/lib/schema");
    const db = new SqliteDb();
    for (const m of MIGRATIONS.filter((m) => m.name < "0010")) db.raw.exec(m.sql);
    db.raw.exec(`CREATE TABLE _app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
    for (const m of MIGRATIONS.filter((m) => m.name < "0010")) db.raw.prepare(`INSERT INTO _app_migrations VALUES (?, 'x')`).run(m.name);
    // 0010（+1秒）と 0011（+0.5秒）の両方が一度ずつ適用される
    db.raw.exec(`INSERT INTO pokemons (id, "order", name, generation) VALUES (25, 1, 'ピカチュウ', 1)`);
    db.raw.exec(`INSERT INTO song_marks VALUES ('allstars', 25, 40.5), ('ierukana', 25, 3)`);
    resetSchemaCache();
    await ensureSchema(db);
    resetSchemaCache();
    await ensureSchema(db); // 二度目は実行されない
    expect(db.raw.prepare(`SELECT theme, seconds FROM song_marks ORDER BY theme`).all()).toEqual([
      { theme: "allstars", seconds: 42 },
      { theme: "ierukana", seconds: 3 },
    ]);
  });
});

describe("なんでもOKモード", () => {
  it("好きなポケモンで始めて、続きも好きなポケモン（同じでもOK）。終わりはない", async () => {
    const ctx = setup({ ALLOW_EMPTY_START: "false" });
    // 1匹目からでなくても、どのポケモンでも始められる
    const a = await post(ctx, { start: 133, theme: "free", pokemonId: 133 });
    expect(a.status).toBe(201);
    const d = (await get(ctx, `/api/s/${a.body.id}`)).body;
    expect(d).toMatchObject({ theme: { slug: "free" }, hasNext: true, next: null });
    const next = (await get(ctx, `/api/r/${a.body.shareToken}/next`)).body;
    expect(next).toMatchObject({ free: true, pokemon: null, depth: 2 });
    // 同じポケモンが続いてもOK
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 133 });
    expect(b.status).toBe(201);
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 25 });
    expect(c.status).toBe(201);
    expect((await get(ctx, `/api/s/${c.body.id}`)).body.theme.slug).toBe("free");
    // 存在しないポケモンは拒否
    expect((await post(ctx, { parentToken: c.body.shareToken, pokemonId: 9999 })).body.code).toBe("bad_pokemon");
    // 一本道の最後もまだ続けられる
    expect((await get(ctx, `/api/s/${c.body.id}/lineage`)).body.lastHasNext).toBe(true);
  });

  it("迷子のリレーにも出る（ゴールがないので）", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 133, theme: "free", pokemonId: 133 });
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 49 * 3600_000);
    expect((await get(ctx, "/api/batons")).body.items.map((s: any) => s.id)).toContain(a.body.id);
  });

  it("ホームのモード一覧に出る（1匹目は決まっていない）", async () => {
    const ctx = setup();
    const t = (await get(ctx, "/api/home")).body.themes.find((t: any) => t.slug === "free");
    expect(t).toMatchObject({ name: "なんでもOKモード", first: null });
    expect(t.total).toBeGreaterThan(0);
  });
});
