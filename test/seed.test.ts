import { describe, expect, it } from "vitest";
// @ts-expect-error JS module
import { parsePokemonCsv } from "../scripts/seed-pokemons.mjs";
import { setupDb } from "./helpers";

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
    // @ts-expect-error JS module
    return import("../scripts/seed-pokemons.mjs").then(({ toSql, parsePokemonCsv: parse }) => {
      db.raw.exec(toSql(parse("order,dex,name,generation\n1,25,ピカチュウ,1\n2,4,ヒトカゲ,1\n3,1,フシギダネ,1\n")));
      const rows = db.raw.prepare(`SELECT id, "order", is_active FROM pokemons ORDER BY "order"`).all();
      expect(rows.filter((r: any) => r.is_active === 1).map((r: any) => r.id)).toEqual([25, 4, 1]);
      // CSVから消えた（投稿のない）ポケモンは削除される
      expect(rows.map((r: any) => r.id)).not.toContain(133);
    });
  });
});
