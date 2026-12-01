// お題CSV（order,dex,name,generation[,is_active]）の検証と、DB投入用SQLの生成。
// 管理画面からのアップロードと、コマンドライン（scripts/seed-pokemons.mjs）の両方で使う。

export interface PokemonCsvRow {
  order: number;
  dex: number;
  name: string;
  generation: number;
  isActive: number;
}

export function parsePokemonCsv(text: string): PokemonCsvRow[] {
  const lines = text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  if (lines.length === 0) throw new Error("CSVが空です");
  const header = lines[0].split(",").map((h) => h.trim());
  const expected = ["order", "dex", "name", "generation"];
  if (expected.some((h, i) => header[i] !== h)) {
    throw new Error(`ヘッダーは ${expected.join(",")}[,is_active] にしてください（実際: ${header.join(",")}）`);
  }
  const rows: PokemonCsvRow[] = [];
  const errors: string[] = [];
  const seenOrder = new Map<number, number>();
  const seenDex = new Map<number, number>();
  lines.slice(1).forEach((line, i) => {
    const lineNo = i + 2;
    const cols = line.split(",").map((c) => c.trim());
    if (cols.length < 4 || cols.length > 5) {
      errors.push(`${lineNo}行目: 列数が不正です`);
      return;
    }
    const [orderS, dexS, name, genS, activeS = "1"] = cols;
    const order = Number(orderS);
    const dex = Number(dexS);
    const generation = Number(genS);
    const isActive = Number(activeS);
    if (!Number.isInteger(order) || order < 1) errors.push(`${lineNo}行目: order が不正です (${orderS})`);
    if (!Number.isInteger(dex) || dex < 1) errors.push(`${lineNo}行目: dex が不正です (${dexS})`);
    if (!name) errors.push(`${lineNo}行目: name が空です`);
    if (name.length > 40) errors.push(`${lineNo}行目: name が長すぎます`);
    if (!Number.isInteger(generation) || generation < 1) errors.push(`${lineNo}行目: generation が不正です (${genS})`);
    if (isActive !== 0 && isActive !== 1) errors.push(`${lineNo}行目: is_active は0か1です (${activeS})`);
    if (seenOrder.has(order)) errors.push(`${lineNo}行目: order ${order} が ${seenOrder.get(order)}行目と重複しています`);
    if (seenDex.has(dex)) errors.push(`${lineNo}行目: dex ${dex} が ${seenDex.get(dex)}行目と重複しています`);
    seenOrder.set(order, lineNo);
    seenDex.set(dex, lineNo);
    rows.push({ order, dex, name, generation, isActive });
  });
  [...rows.map((r) => r.order)]
    .sort((a, b) => a - b)
    .forEach((o, i) => {
      if (o !== i + 1 && errors.length < 20) errors.push(`order は1からの連番にしてください（${i + 1} が見つかりません）`);
    });
  if (rows.length > 5000) errors.push("行数が多すぎます");
  if (errors.length) throw new Error(errors.slice(0, 20).join("\n"));
  return rows;
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

/**
 * DB投入用のSQL文を作る（少ない文数で済むよう、複数行INSERTにまとめる）。
 * 既存の投稿が参照していても順番・名前を更新できるよう、いったん全件の order を負の仮番号にしてから UPSERT する。
 * CSVから消えたポケモンは、投稿がなければ削除、あればお題から外す（is_active = 0）。
 */
export function buildSeedStatements(rows: PokemonCsvRow[], chunkSize = 300): string[] {
  const out = [`UPDATE pokemons SET "order" = -id`];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const values = rows
      .slice(i, i + chunkSize)
      .map((r) => `(${r.dex}, ${r.order}, ${q(r.name)}, ${r.generation}, ${r.isActive})`)
      .join(",\n");
    out.push(
      `INSERT INTO pokemons (id, "order", name, generation, is_active) VALUES\n${values}\n` +
        `ON CONFLICT(id) DO UPDATE SET "order" = excluded."order", name = excluded.name, generation = excluded.generation, is_active = excluded.is_active`,
    );
  }
  out.push(
    `DELETE FROM pokemon_stats WHERE pokemon_id IN (SELECT id FROM pokemons WHERE "order" < 0 AND id NOT IN (SELECT pokemon_id FROM submissions))`,
    `DELETE FROM pokemons WHERE "order" < 0 AND id NOT IN (SELECT pokemon_id FROM submissions)`,
    `UPDATE pokemons SET is_active = 0 WHERE "order" < 0`,
    `INSERT OR IGNORE INTO pokemon_stats (pokemon_id, visible_count) SELECT id, 0 FROM pokemons`,
  );
  return out;
}
