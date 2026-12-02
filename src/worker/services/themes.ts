// テーマごとの「最初のポケモン」「次のポケモン」をSQLで求める
import type { Db } from "../adapters/db";
import { THEME_LIST, THEMES, type ThemeDef } from "../../shared/themes";
import type { PokemonRow } from "./relay";

const COLS = `n.id, n."order", n.name, n.generation, n.is_active`;
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** テーマ t で、ポケモン（別名 p）の次のポケモンの列 col を返すサブクエリ */
function nextSubquery(t: ThemeDef, col: string) {
  switch (t.kind) {
    case "allstars":
      return `(SELECT n.${col} FROM pokemons n WHERE n.is_active = 1 AND n."order" > p."order" ORDER BY n."order" LIMIT 1)`;
    case "dex":
      return `(SELECT n.${col} FROM pokemons n WHERE n.is_active = 1 AND n.id > p.id AND n.id <= ${t.to} ORDER BY n.id LIMIT 1)`;
    case "free":
      // 次のポケモンは描く人が選ぶので決まっていない
      return "NULL";
    case "list":
      return `(SELECT n.${col} FROM theme_orders a JOIN theme_orders b ON b.theme = a.theme AND b."order" > a."order"
               JOIN pokemons n ON n.id = b.pokemon_id
               WHERE a.theme = ${q(t.slug)} AND a.pokemon_id = p.id AND n.is_active = 1 ORDER BY b."order" LIMIT 1)`;
  }
}

/** 投稿（別名 s）のテーマに応じた「次のポケモン」の列。SELECT や WHERE にそのまま埋め込める */
export function nextExpr(col: "id" | "name") {
  return `CASE s.theme ${THEME_LIST.map((t) => `WHEN ${q(t.slug)} THEN ${nextSubquery(t, col)}`).join(" ")} ELSE NULL END`;
}

export function nextPokemon(db: Db, themeSlug: string, pokemonId: number) {
  const t = THEMES[themeSlug];
  if (!t) return Promise.resolve(null);
  return db.first<PokemonRow>(
    `SELECT ${COLS} FROM pokemons p JOIN pokemons n ON n.id = ${nextSubquery(t, "id")} WHERE p.id = ?`,
    [pokemonId],
  );
}

export function firstPokemon(db: Db, themeSlug: string) {
  const t = THEMES[themeSlug];
  if (!t) return Promise.resolve(null);
  switch (t.kind) {
    case "free":
      return Promise.resolve(null);
    case "allstars":
      return db.first<PokemonRow>(`SELECT ${COLS} FROM pokemons n WHERE n.is_active = 1 ORDER BY n."order" LIMIT 1`);
    case "dex":
      return db.first<PokemonRow>(`SELECT ${COLS} FROM pokemons n WHERE n.is_active = 1 AND n.id BETWEEN ? AND ? ORDER BY n.id LIMIT 1`, [
        t.from!,
        t.to!,
      ]);
    case "list":
      return db.first<PokemonRow>(
        `SELECT ${COLS} FROM theme_orders a JOIN pokemons n ON n.id = a.pokemon_id WHERE a.theme = ? AND n.is_active = 1 ORDER BY a."order" LIMIT 1`,
        [t.slug],
      );
  }
}

/** テーマに含まれるポケモンの数（list テーマはCSV未投入なら0＝準備中） */
export async function themeTotal(db: Db, themeSlug: string) {
  const t = THEMES[themeSlug];
  if (!t) return 0;
  const row =
    t.kind === "allstars" || t.kind === "free"
      ? await db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM pokemons WHERE is_active = 1`)
      : t.kind === "dex"
        ? await db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM pokemons WHERE is_active = 1 AND id BETWEEN ? AND ?`, [t.from!, t.to!])
        : await db.first<{ n: number }>(
            `SELECT COUNT(*) AS n FROM theme_orders a JOIN pokemons n ON n.id = a.pokemon_id WHERE a.theme = ? AND n.is_active = 1`,
            [t.slug],
          );
  return row?.n ?? 0;
}

/**
 * CSVで順番を入れるテーマに、順番を入れ直す。
 * existing：DBにあるポケモンの図鑑番号（ないポケモンは外部キーで失敗するので先に除く）。
 * D1 は UNION ALL を長くつなげられない（compound SELECT の上限）ので、複数行の VALUES で入れる。
 */
export function themeOrderStatements(themeSlug: string, rows: { order: number; dex: number }[], existing: Set<number>, chunk = 300) {
  const usable = rows.filter((r) => existing.has(r.dex));
  const out = [{ sql: `DELETE FROM theme_orders WHERE theme = ?`, params: [themeSlug] as (string | number)[] }];
  for (let i = 0; i < usable.length; i += chunk) {
    out.push({
      sql: `INSERT INTO theme_orders (theme, "order", pokemon_id) VALUES ${usable
        .slice(i, i + chunk)
        .map((r) => `(${q(themeSlug)}, ${Number(r.order)}, ${Number(r.dex)})`)
        .join(", ")}`,
      params: [],
    });
  }
  return { statements: out, skipped: rows.length - usable.length };
}
