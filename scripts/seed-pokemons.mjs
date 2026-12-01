#!/usr/bin/env node
// お題CSVを検証し、D1 に流すSQLを .seed/pokemons.sql に書き出す（コマンドラインで入れる場合用）。
// 通常は公開後の管理画面（/admin → お題データ）からCSVをアップロードすればよい。
// 使い方: node scripts/seed-pokemons.mjs data/pokemons.csv   （Node 22.18 以上）
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { buildSeedStatements, parsePokemonCsv } from "../src/shared/pokemonCsv.ts";

const file = process.argv[2];
if (!file) {
  console.error("使い方: node scripts/seed-pokemons.mjs <csv>");
  process.exit(1);
}
try {
  const rows = parsePokemonCsv(readFileSync(file, "utf8"));
  mkdirSync(".seed", { recursive: true });
  writeFileSync(".seed/pokemons.sql", buildSeedStatements(rows).map((s) => s + ";").join("\n") + "\n");
  console.log(`${rows.length}匹を検証しました → .seed/pokemons.sql`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
