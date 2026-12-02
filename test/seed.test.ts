import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { buildSeedStatements, parsePokemonCsv } from "../src/shared/pokemonCsv";
import { MIGRATIONS } from "../src/worker/schema.generated";
import { ensureSchema, resetSchemaCache, splitSql } from "../src/worker/lib/schema";
import { SqliteDb, setupDb } from "./helpers";

describe("シードCSV", () => {
  it("正しいCSVを読める", () => {
    const rows = parsePokemonCsv("order,dex,name,generation\n1,25,ピカチュウ,1\n2,1,フシギダネ,1,0\n");
    expect(rows).toEqual([
      { order: 1, dex: 25, name: "ピカチュウ", generation: 1, isActive: 1 },
      { order: 2, dex: 1, name: "フシギダネ", generation: 1, isActive: 0 },
    ]);
  });

  it("重複・欠番・ヘッダー違いはエラー", () => {
    expect(() => parsePokemonCsv("order,dex,name,generation\n1,25,ピカチュウ,1\n1,1,フシギダネ,1\n")).toThrow(/重複/);
    expect(() => parsePokemonCsv("order,dex,name,generation\n1,25,ピカチュウ,1\n3,1,フシギダネ,1\n")).toThrow(/連番/);
    expect(() => parsePokemonCsv("order,dex,name,generation\n1,25,ピカチュウ,1\n2,25,ピカチュウ,1\n")).toThrow(/dex 25/);
    expect(() => parsePokemonCsv("dex,order,name,generation\n")).toThrow(/ヘッダー/);
  });

  it("順番を入れ替えて再投入しても UNIQUE 制約に引っかからない", () => {
    const db = setupDb();
    for (const sql of buildSeedStatements(parsePokemonCsv("order,dex,name,generation\n1,25,ピカチュウ,1\n2,4,ヒトカゲ,1\n3,1,フシギダネ,1\n"))) db.raw.exec(sql);
    const rows = db.raw.prepare(`SELECT id, "order", is_active FROM pokemons ORDER BY "order"`).all() as any[];
    expect(rows.filter((r) => r.is_active === 1).map((r) => r.id)).toEqual([25, 4, 1]);
    expect(rows.map((r) => r.id)).not.toContain(133);
  });

  it("名前の ' をエスケープする", () => {
    const db = setupDb("order,dex,name,generation\n1,25,ピカ'チュウ,1\n");
    expect((db.raw.prepare("SELECT name FROM pokemons").get() as any).name).toBe("ピカ'チュウ");
  });
});

describe("スキーマの自動作成", () => {
  it("埋め込みスキーマが migrations/*.sql と一致している（npm run gen:schema 忘れ防止）", () => {
    const files = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
    expect(MIGRATIONS.map((m) => m.name)).toEqual(files);
    for (const m of MIGRATIONS) expect(m.sql).toBe(readFileSync(`migrations/${m.name}`, "utf8"));
  });

  it("空のDBにテーブルを作り、2回目以降は何もしない。wrangler で先に作ってあっても壊れない", async () => {
    const db = new SqliteDb();
    resetSchemaCache();
    await ensureSchema(db);
    resetSchemaCache();
    await ensureSchema(db);
    const tables = (db.raw.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as any[]).map((r) => r.name);
    expect(tables).toEqual(expect.arrayContaining(["pokemons", "submissions", "images", "app_settings", "_app_migrations"]));

    const pre = new SqliteDb();
    for (const m of MIGRATIONS) pre.raw.exec(m.sql); // wrangler d1 migrations apply 済みの想定
    resetSchemaCache();
    await expect(ensureSchema(pre)).resolves.toBeUndefined();
  });

  it("SQLを文ごとに分ける", () => {
    expect(splitSql("-- c\nCREATE TABLE a (x);\nINSERT INTO a VALUES\n  (1),\n  (2);\n")).toEqual(["CREATE TABLE a (x)", "INSERT INTO a VALUES\n  (1),\n  (2)"]);
  });
});

describe("一度きりのデータ更新：既存のリレーをうろ覚えにする", () => {
  it("適用前からある投稿だけがうろ覚えになり、二度目は実行されない", async () => {
    const db = new SqliteDb();
    // 0006 までを適用して投稿を入れた状態を作る
    const { MIGRATIONS } = await import("../src/worker/schema.generated");
    resetSchemaCache();
    for (const m of MIGRATIONS.filter((m) => m.name < "0007")) db.raw.exec(m.sql);
    db.raw.exec(`CREATE TABLE _app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
    for (const m of MIGRATIONS.filter((m) => m.name < "0007")) db.raw.prepare(`INSERT INTO _app_migrations VALUES (?, 'x')`).run(m.name);
    db.raw.exec(`INSERT INTO pokemons (id, "order", name, generation) VALUES (25, 1, 'ピカチュウ', 1)`);
    const ins = (id: string) =>
      db.raw.prepare(`INSERT INTO submissions (id, pokemon_id, root_id, depth, share_token, image_key, author_token_hash, created_at) VALUES (?, 25, ?, 1, ?, 'k', 'h', 'now')`).run(id, id, id + "tok");
    ins("OLD1");
    ins("OLD2");
    await ensureSchema(db);
    ins("NEW1");
    resetSchemaCache();
    await ensureSchema(db);
    const rows = db.raw.prepare(`SELECT id, from_memory FROM submissions ORDER BY id`).all() as any[];
    expect(rows).toEqual([
      { id: "NEW1", from_memory: 0 },
      { id: "OLD1", from_memory: 1 },
      { id: "OLD2", from_memory: 1 },
    ]);
  });
});
