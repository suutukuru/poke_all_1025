// ほとんど変わらないお題データ（ポケモン一覧・テーマの順番）と、ポケモンごとの絵の枚数を覚えておき、
// ページを開くたびに1025匹ぶんの表を読み直さないようにする（D1 の無料枠は「読んだ行数」で数える）。
//  - お題データ：Worker のメモリと Cloudflare のエッジキャッシュ（Cache API。データセンターごと）に CATALOG_TTL_SEC だけ。
//    管理画面でCSVを読み込んだら消す（ほかのデータセンターは最大 CATALOG_TTL_SEC 遅れる）
//  - 絵の枚数：Worker のメモリに STATS_TTL_SEC だけ。この Worker で投稿・非表示があったらすぐ消す
import type { Db } from "../adapters/db";
import { THEME_LIST, THEMES, type ThemeDef } from "../../shared/themes";

export const CATALOG_TTL_SEC = 6 * 3600;
export const STATS_TTL_SEC = 120;
/** 中身の形を変えたら上げる（古い形のキャッシュを読まないように） */
const CATALOG_VERSION = 1;
const CATALOG_CACHE_URL = `https://catalog.internal/pokemon-catalog/v${CATALOG_VERSION}`;

export interface CatalogPokemon {
  id: number;
  order: number;
  name: string;
  generation: number;
}

export interface Catalog {
  /** 有効なポケモン（図鑑番号順） */
  pokemons: CatalogPokemon[];
  /** list テーマの順番（図鑑番号。無効なポケモンも含む）。CSV未投入のテーマは空 */
  lists: Record<string, number[]>;
}

/** 引きやすくした形 */
export interface CatalogIndex extends Catalog {
  byId: Map<number, CatalogPokemon>;
  /** 歌の順（"order" 順） */
  byOrder: CatalogPokemon[];
}

let catalogMemo: { value: Promise<CatalogIndex>; expires: number } | null = null;
let statsMemo: { value: Promise<Map<number, number>>; expires: number } | null = null;

function edgeCache(): Cache | undefined {
  return typeof caches !== "undefined" ? (caches as unknown as { default?: Cache }).default : undefined;
}

function index(c: Catalog): CatalogIndex {
  return {
    ...c,
    byId: new Map(c.pokemons.map((p) => [p.id, p])),
    byOrder: [...c.pokemons].sort((a, b) => a.order - b.order),
  };
}

async function loadCatalog(db: Db): Promise<Catalog> {
  const cache = edgeCache();
  if (cache) {
    try {
      const hit = await cache.match(CATALOG_CACHE_URL);
      if (hit) return (await hit.json()) as Catalog;
    } catch {
      // キャッシュが読めなければ DB から読む
    }
  }
  const [pokemons, orders] = await Promise.all([
    db.all<CatalogPokemon>(`SELECT id, "order", name, generation FROM pokemons WHERE is_active = 1 ORDER BY id`),
    db.all<{ theme: string; pokemon_id: number }>(
      `SELECT theme, pokemon_id FROM theme_orders ORDER BY theme, "order"`,
    ),
  ]);
  const lists: Record<string, number[]> = {};
  for (const t of THEME_LIST) if (t.kind === "list") lists[t.slug] = [];
  for (const o of orders) (lists[o.theme] ??= []).push(o.pokemon_id);
  const catalog: Catalog = { pokemons, lists };
  if (cache) {
    const res = new Response(JSON.stringify(catalog), {
      headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CATALOG_TTL_SEC}` },
    });
    await cache.put(CATALOG_CACHE_URL, res).catch(() => undefined);
  }
  return catalog;
}

/** お題データ（有効なポケモンとテーマの順番） */
export function getCatalog(db: Db): Promise<CatalogIndex> {
  const now = Date.now();
  if (!catalogMemo || catalogMemo.expires <= now) {
    const value = loadCatalog(db).then(index);
    catalogMemo = { value, expires: now + CATALOG_TTL_SEC * 1000 };
    value.catch(() => {
      if (catalogMemo?.value === value) catalogMemo = null;
    });
  }
  return catalogMemo.value;
}

/** お題データを変えたとき（管理画面のCSV読み込み）に呼ぶ */
export async function invalidateCatalog() {
  catalogMemo = null;
  await edgeCache()
    ?.delete(CATALOG_CACHE_URL)
    .catch(() => undefined);
}

/** ポケモンごとの公開中の絵の枚数（1枚以上のポケモンだけ） */
export function getPokemonCounts(db: Db): Promise<Map<number, number>> {
  const now = Date.now();
  if (!statsMemo || statsMemo.expires <= now) {
    const value = db
      .all<{ pokemon_id: number; visible_count: number }>(`SELECT pokemon_id, visible_count FROM pokemon_stats WHERE visible_count > 0`)
      .then((rows) => new Map(rows.map((r) => [r.pokemon_id, r.visible_count])));
    statsMemo = { value, expires: now + STATS_TTL_SEC * 1000 };
    value.catch(() => {
      if (statsMemo?.value === value) statsMemo = null;
    });
  }
  return statsMemo.value;
}

/** 絵の公開・非公開が変わったときに呼ぶ */
export function invalidatePokemonCounts() {
  statsMemo = null;
}

/** テスト用：覚えているものを全部捨てる */
export function resetCatalogCache() {
  catalogMemo = null;
  statsMemo = null;
}

/** 全体の進み具合：絵が1枚以上ある有効なポケモンの数 / 有効なポケモンの数 */
export async function getProgress(db: Db) {
  const [catalog, counts] = await Promise.all([getCatalog(db), getPokemonCounts(db)]);
  let posted = 0;
  for (const id of counts.keys()) if (catalog.byId.has(id)) posted++;
  return { posted, total: catalog.pokemons.length };
}

/** テーマに含まれるポケモン（順番どおり） */
export function themePokemons(catalog: CatalogIndex, t: ThemeDef): CatalogPokemon[] {
  switch (t.kind) {
    case "allstars":
    case "free":
      return catalog.byOrder;
    case "dex":
      return catalog.pokemons.filter((p) => p.id >= t.from! && p.id <= t.to!);
    case "list":
      return (catalog.lists[t.slug] ?? []).map((id) => catalog.byId.get(id)!).filter(Boolean);
  }
}

/**
 * テーマでの次のポケモン（SQL の nextExpr と同じ決まり：次の「有効な」ポケモン）。最後・自由テーマなら null。
 * pokemonOrder は今のポケモンの歌の順（無効なポケモンはお題データに入っていないので、呼び出し側が渡す）
 */
export function nextInCatalog(catalog: CatalogIndex, themeSlug: string, pokemonId: number, pokemonOrder: number): CatalogPokemon | null {
  const t = THEMES[themeSlug];
  if (!t) return null;
  switch (t.kind) {
    case "free":
      return null;
    case "allstars":
      return catalog.byOrder.find((p) => p.order > pokemonOrder) ?? null;
    case "dex":
      return catalog.pokemons.find((p) => p.id > pokemonId && p.id <= t.to!) ?? null;
    case "list": {
      const list = catalog.lists[t.slug] ?? [];
      const i = list.indexOf(pokemonId);
      if (i < 0) return null;
      for (const id of list.slice(i + 1)) {
        const p = catalog.byId.get(id);
        if (p) return p;
      }
      return null;
    }
  }
}
