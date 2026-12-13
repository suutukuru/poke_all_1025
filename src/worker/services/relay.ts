// リレーの中核ロジック：お題の検証、投稿作成、表示用の読み出し、モデレーション
import type { Db, Statement } from "../adapters/db";
import type { AppConfig, Deps } from "../env";
import type {
  DexEntry,
  HoleInfo,
  HoleSummary,
  HomeData,
  ContinuationNotice,
  LikeResult,
  LineageData,
  LineageItem,
  Page,
  PokemonRef,
  SubmissionDetail,
  SubmissionStatus,
  SubmissionSummary,
  ThemeInfo,
  FeaturedRelay,
} from "../../shared/types";
import { randomToken, ulid } from "../lib/ids";
import { DEFAULT_THEME, FREE_THEME_SLUGS, SONG_VIDEOS, THEMES, THEME_LIST, isFreeTheme, songMomentUrl, themeOf } from "../../shared/themes";
import { firstPokemon, nextExpr, nextPokemon } from "./themes";
import { getCatalog, getPokemonCounts, getProgress, invalidatePokemonCounts, nextInCatalog, themePokemons } from "../lib/catalog";
import { t } from "../../shared/i18n";

export interface PokemonRow {
  id: number;
  order: number;
  name: string;
  generation: number;
  is_active: number;
}

export interface SubmissionRow {
  id: string;
  pokemon_id: number;
  parent_id: string | null;
  root_id: string;
  depth: number;
  share_token: string;
  image_key: string;
  author_token_hash: string;
  nickname: string | null;
  status: SubmissionStatus;
  report_count: number;
  child_count: number;
  created_at: string;
  like_count: number;
  view_count: number;
  from_memory: number;
  /** 穴（非表示・削除された絵）を埋めた絵のID */
  replaced_by: string | null;
  /** この絵が埋めた穴のID（「代打」） */
  fills_id: string | null;
  /** 自分と子孫のうち、公開中の絵の一番深い深さ。公開中の絵がなければ 0（一本道をたどるのに使う） */
  subtree_depth?: number;
  theme: string;
  pokemon_name: string;
  pokemon_order: number;
  /** テーマに応じた次のポケモン（最後なら null） */
  next_id: number | null;
  next_name: string | null;
}

export class HttpError extends Error {
  constructor(
    public readonly status: 400 | 403 | 404 | 409 | 413 | 429 | 500 | 503,
    message: string,
    public readonly code = "error",
    /** レスポンスの JSON に足す情報 */
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

const SUB_COLS = `s.*, p.name AS pokemon_name, p."order" AS pokemon_order,
  ${nextExpr("id")} AS next_id, ${nextExpr("name")} AS next_name`;
export const SUB_SELECT = `SELECT ${SUB_COLS} FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id`;

export const ogpKey = (id: string) => `o/${id}.jpg`;
export const imageKeyFor = (id: string, ext: "webp" | "png" | "jpg") => `s/${id}.${ext}`;

export function imageUrl(config: AppConfig, key: string) {
  return config.imageBaseUrl ? `${config.imageBaseUrl}/${key}` : `/img/${key}`;
}

export function toSummary(config: AppConfig, r: SubmissionRow): SubmissionSummary {
  const theme = themeOf(r.theme);
  return {
    id: r.id,
    theme: { slug: theme.slug, name: theme.name },
    imageUrl: imageUrl(config, r.image_key),
    pokemon: { id: r.pokemon_id, name: r.pokemon_name },
    depth: r.depth,
    nickname: r.nickname,
    childCount: r.child_count,
    likeCount: r.like_count ?? 0,
    fromMemory: r.from_memory === 1,
    pinchHitter: !!r.fills_id,
    nextName: r.next_name ?? null,
    createdAt: r.created_at,
  };
}

// ---------- お題 ----------

/** テーマでの次のポケモン（有効なもののみ）。最後なら null */
export function getNextPokemon(db: Db, theme: string, pokemonId: number) {
  return nextPokemon(db, theme, pokemonId);
}

export function getFirstPokemon(db: Db, theme: string = DEFAULT_THEME) {
  return firstPokemon(db, theme);
}

export function getPokemon(db: Db, id: number) {
  return db.first<PokemonRow>(`SELECT id, "order", name, generation, is_active FROM pokemons WHERE id = ?`, [id]);
}

async function visibleCount(db: Db, pokemonId: number) {
  const row = await db.first<{ n: number }>(
    `SELECT COUNT(*) AS n FROM submissions WHERE pokemon_id = ? AND status = 'visible'`,
    [pokemonId],
  );
  return row?.n ?? 0;
}

/**
 * リンクなしで描き始められるか（開始投稿のルール）。
 * テーマの1匹目からはいつでも始められる。
 * 「投稿0件のポケモンから始める」は ALLOW_EMPTY_START=true のときだけ（既定はオフ）。
 */
export async function checkStartable(
  db: Db,
  pokemon: PokemonRow,
  allowEmptyStart = false,
  theme: string = DEFAULT_THEME,
): Promise<{ allowed: boolean; reason: string | null }> {
  if (!THEMES[theme]) return { allowed: false, reason: t("start.noTheme") };
  if (!pokemon.is_active) return { allowed: false, reason: t("start.inactive") };
  if (isFreeTheme(theme)) return { allowed: true, reason: null };
  const first = await getFirstPokemon(db, theme);
  if (!first) return { allowed: false, reason: t("start.preparing") };
  if (first && first.id === pokemon.id) return { allowed: true, reason: null };
  if (!allowEmptyStart) {
    return { allowed: false, reason: t("start.fromFirst", { name: first?.name ?? "" }) };
  }
  if ((await visibleCount(db, pokemon.id)) === 0) return { allowed: true, reason: null };
  return { allowed: false, reason: t("start.taken") };
}

// ---------- 投稿の読み出し ----------

export function getSubmissionById(db: Db, id: string) {
  return db.first<SubmissionRow>(`${SUB_SELECT} WHERE s.id = ?`, [id]);
}

export function getSubmissionByToken(db: Db, token: string) {
  return db.first<SubmissionRow>(`${SUB_SELECT} WHERE s.share_token = ?`, [token]);
}

export async function getVisibleByToken(db: Db, token: string) {
  const row = await getSubmissionByToken(db, token);
  return row && row.status === "visible" ? row : null;
}

export async function getDetail(deps: Deps, id: string): Promise<SubmissionDetail | null> {
  const row = await getSubmissionById(deps.db, id);
  if (!row || row.status !== "visible") return null;
  const videoId = SONG_VIDEOS[row.theme];
  const [parent, children, mark] = await Promise.all([
    row.parent_id ? getSubmissionById(deps.db, row.parent_id) : Promise.resolve(null),
    deps.db.all<SubmissionRow>(
      // 古い順（枝の a, b, c… の順番になる）
      // 消された絵は、その先に公開中の絵があるとき（穴になっているとき）だけ出す。先端で消された絵は出さない
      `${SUB_SELECT} WHERE s.parent_id = ? AND s.replaced_by IS NULL AND (s.status = 'visible' OR s.subtree_depth > 0)
       ORDER BY s.created_at ASC, s.id ASC LIMIT 100`,
      [row.id],
    ),
    videoId
      ? deps.db.first<{ seconds: number }>(`SELECT seconds FROM song_marks WHERE theme = ? AND pokemon_id = ?`, [row.theme, row.pokemon_id])
      : Promise.resolve(null),
  ]);
  return {
    ...toSummary(deps.config, row),
    shareToken: row.share_token,
    rootId: row.root_id,
    parent: parent && parent.status === "visible" ? toSummary(deps.config, parent) : null,
    children: children.map((c) =>
      c.status === "visible"
        ? { ...toSummary(deps.config, c), hidden: false as const }
        : removedItem(c, c.status === "deleted"),
    ),
    hasNext: row.next_id !== null || isFreeTheme(row.theme),
    next: row.next_id !== null ? { id: row.next_id, name: row.next_name! } : null,
    songMoment: videoId && mark ? { url: songMomentUrl(videoId, mark.seconds), seconds: mark.seconds } : null,
    adsAllowed: adsAllowedFor(deps, row),
  };
}

// ---------- 通報の割合と広告 ----------

/** 通報の割合（通報数 ÷ 閲覧数）。閲覧が少ないうちは REPORT_MIN_VIEWS 回見られたものとして計算する */
export function reportRate(config: AppConfig, reports: number, views: number) {
  return reports / Math.max(views, config.reportMinViews, 1);
}

/** 自動で非表示にするか：最低件数を満たし、かつ通報の割合が REPORT_HIDE_RATE 以上 */
export function shouldAutoHide(config: AppConfig, reports: number, views: number) {
  return reports >= config.reportHideThreshold && reportRate(config, reports, views) >= config.reportHideRate;
}

/**
 * その絵のページに広告を出してよいか（管理者の確認は不要）：
 * - 通報がなければ出す（投稿直後でも）
 * - 通報がついたら一旦止め、投稿から ADS_MIN_AGE_HOURS 経っていて、通報の割合が ADS_REPORT_RATE 未満なら再び出す
 */
export function adsAllowedFor(deps: Deps, row: Pick<SubmissionRow, "status" | "created_at" | "report_count" | "view_count">) {
  if (row.status !== "visible") return false;
  if (row.report_count === 0) return true;
  const ageMs = deps.now().getTime() - new Date(row.created_at).getTime();
  if (ageMs < deps.config.adsMinAgeHours * 3600_000) return false;
  return reportRate(deps.config, row.report_count, row.view_count ?? 0) < deps.config.adsReportRate;
}

/** 閲覧数を1増やす（公開中の絵だけ）。増やしたら true */
export async function recordView(deps: Deps, id: string) {
  const r = await deps.db.run(`UPDATE submissions SET view_count = view_count + 1 WHERE id = ? AND status = 'visible'`, [id]);
  return r.changes > 0;
}

function encodeCursor(r: { created_at: string; id: string }) {
  return `${r.created_at}_${r.id}`;
}
function decodeCursor(cursor: string | undefined | null): [string, string] | null {
  if (!cursor) return null;
  const i = cursor.lastIndexOf("_");
  if (i <= 0) return null;
  return [cursor.slice(0, i), cursor.slice(i + 1)];
}

async function pageQuery(
  deps: Deps,
  where: string,
  params: (string | number)[],
  cursor: string | null | undefined,
  limit: number,
): Promise<Page<SubmissionSummary>> {
  const c = decodeCursor(cursor);
  const cursorSql = c ? ` AND (s.created_at < ? OR (s.created_at = ? AND s.id < ?))` : "";
  const cursorParams = c ? [c[0], c[0], c[1]] : [];
  const rows = await deps.db.all<SubmissionRow>(
    `${SUB_SELECT} WHERE ${where}${cursorSql} ORDER BY s.created_at DESC, s.id DESC LIMIT ?`,
    [...params, ...cursorParams, limit + 1],
  );
  const items = rows.slice(0, limit);
  return {
    items: items.map((r) => toSummary(deps.config, r)),
    nextCursor: rows.length > limit ? encodeCursor(items[items.length - 1]) : null,
    adsAllowed: items.every((r) => adsAllowedFor(deps, r)),
  };
}

export function listRecent(deps: Deps, cursor?: string | null, limit = 24) {
  return pageQuery(deps, `s.status = 'visible'`, [], cursor, limit);
}

export function listByPokemon(deps: Deps, pokemonId: number, cursor?: string | null, limit = 30) {
  return pageQuery(deps, `s.pokemon_id = ? AND s.status = 'visible'`, [pokemonId], cursor, limit);
}

/** 迷子のバトン：一定時間子がついていない visible 投稿（最後のポケモンは除く） */
export function listBatons(deps: Deps, cursor?: string | null, limit = 24) {
  const threshold = new Date(deps.now().getTime() - deps.config.batonHours * 3600_000).toISOString();
  return pageQuery(
    deps,
    // 続きが穴（消された絵）の先にある場合は、とぎれていないので含めない
    `s.status = 'visible' AND s.child_count = 0 AND s.subtree_depth = s.depth AND s.created_at < ?
     AND ((${nextExpr("id")}) IS NOT NULL OR s.theme IN (${FREE_THEME_SLUGS.map((t) => `'${t}'`).join(", ") || "''"}))`,
    [threshold],
    cursor,
    limit,
  );
}

/** 系譜の長さランキング：木ごとに一番深い投稿 */
export async function listLongest(deps: Deps, limit = 5): Promise<SubmissionSummary[] & { adsAllowed?: boolean }> {
  const rows = await deps.db.all<SubmissionRow>(
    `${SUB_SELECT} WHERE s.status = 'visible' ORDER BY s.depth DESC, s.created_at ASC LIMIT ?`,
    [limit * 10],
  );
  const seen = new Set<string>();
  const out: SubmissionSummary[] & { adsAllowed?: boolean } = [];
  let ads = true;
  for (const r of rows) {
    if (seen.has(r.root_id)) continue;
    seen.add(r.root_id);
    out.push(toSummary(deps.config, r));
    ads &&= adsAllowedFor(deps, r);
    if (out.length >= limit) break;
  }
  out.adsAllowed = ads;
  return out;
}

export async function getHome(deps: Deps): Promise<HomeData> {
  const [progress, recent, batons, empty, longest, catalog, holes] = await Promise.all([
    getProgress(deps.db),
    listRecent(deps, null, 12),
    listBatons(deps, null, 8),
    deps.config.allowEmptyStart
      ? deps.db.all<PokemonRef>(
          `SELECT p.id, p.name FROM pokemons p LEFT JOIN pokemon_stats st ON st.pokemon_id = p.id
           WHERE p.is_active = 1 AND COALESCE(st.visible_count, 0) = 0 ORDER BY random() LIMIT 12`,
        )
      : Promise.resolve([] as PokemonRef[]),
    listLongest(deps, 5),
    getCatalog(deps.db),
    listHoles(deps, 4),
  ]);
  const [themes, featured] = await Promise.all([listThemes(deps.db), getFeatured(deps, longest[0] ?? null)]);
  const first = themePokemons(catalog, THEMES[DEFAULT_THEME])[0] ?? null;
  return {
    progress,
    recent: recent.items,
    batons: batons.items,
    holes,
    // 通報がついたばかりの絵などが並んでいるあいだは、ホームの広告も止める
    adsAllowed: recent.adsAllowed !== false && batons.adsAllowed !== false && longest.adsAllowed !== false,
    empty,
    longest,
    firstPokemon: first ? { id: first.id, name: first.name } : null,
    themes,
    featured,
  };
}

/** 注目のリレー：いちばん伸びているリレーと、いちばん多くの人が関わっているリレー */
async function getFeatured(deps: Deps, longestTip: SubmissionSummary | null): Promise<HomeData["featured"]> {
  const peopleOf = async (rootId: string) =>
    (await deps.db.first<{ people: number }>(`SELECT people FROM relay_stats WHERE root_id = ?`, [rootId]))?.people ?? 1;
  const tipOf = (rootId: string) =>
    deps.db.first<SubmissionRow>(`${SUB_SELECT} WHERE s.root_id = ? AND s.status = 'visible' ORDER BY s.depth DESC, s.created_at ASC LIMIT 1`, [rootId]);

  let longest: FeaturedRelay | null = null;
  if (longestTip) {
    const row = await getSubmissionById(deps.db, longestTip.id);
    if (row) longest = { rootId: row.root_id, tip: longestTip, length: longestTip.depth, people: await peopleOf(row.root_id) };
  }

  let mostPeople: FeaturedRelay | null = null;
  // 人数の多い順に見て、表示できる絵が残っている最初のリレー
  const candidates = await deps.db.all<{ root_id: string; people: number }>(`SELECT root_id, people FROM relay_stats ORDER BY people DESC, root_id ASC LIMIT 5`);
  for (const c of candidates) {
    const tip = await tipOf(c.root_id);
    if (tip) {
      mostPeople = { rootId: c.root_id, tip: toSummary(deps.config, tip), length: tip.depth, people: c.people };
      break;
    }
  }
  return { longest, mostPeople };
}

/** モード一覧：それぞれの1匹目と匹数（CSV未投入のモードは total = 0 で「準備中」） */
export async function listThemes(db: Db): Promise<ThemeInfo[]> {
  const catalog = await getCatalog(db);
  return THEME_LIST.map((t) => {
    const list = themePokemons(catalog, t);
    // 自由テーマは1匹目が決まっていない（描く人が選ぶ）
    const f = t.kind === "free" ? null : (list[0] ?? null);
    return { slug: t.slug, name: t.name, description: t.description, group: t.group, total: list.length, first: f ? { id: f.id, name: f.name } : null };
  });
}

/** 全ポケモン一覧（図鑑番号順。お題順は出さない） */
export async function listDex(db: Db): Promise<DexEntry[]> {
  const [catalog, counts] = await Promise.all([getCatalog(db), getPokemonCounts(db)]);
  return catalog.pokemons.map((p) => ({ id: p.id, name: p.name, generation: p.generation, count: counts.get(p.id) ?? 0 }));
}

// ---------- つながり（系譜） ----------

/**
 * 指定した絵から親をたどって、最初の絵までを古い順に返す（非表示の絵も含む）。
 * 一本道は長いので、たどるときに列をまとめて持ち運び（読み直さない）、ポケモンの名前と「次のポケモン」は
 * 覚えてあるお題データから求める（D1 の読む行数を1枚あたり約5行から約2行に減らす）
 */
async function ancestors(db: Db, id: string): Promise<SubmissionRow[]> {
  const [rows, catalog] = await Promise.all([
    db.all<Omit<SubmissionRow, "pokemon_name" | "pokemon_order" | "next_id" | "next_name">>(
      `WITH RECURSIVE up AS (
         SELECT * FROM submissions WHERE id = ?
         UNION ALL
         SELECT s.* FROM up JOIN submissions s ON s.id = up.parent_id
       )
       SELECT * FROM up`,
      [id],
    ),
    getCatalog(db),
  ]);
  rows.sort((a, b) => a.depth - b.depth);
  // 無効にしたポケモンはお題データに入っていないので、そのぶんだけ読む（ふつうは0件）
  const missing = [...new Set(rows.map((r) => r.pokemon_id).filter((pid) => !catalog.byId.has(pid)))];
  const extra = new Map(
    missing.length
      ? (await db.all<{ id: number; name: string; order: number }>(`SELECT id, name, "order" FROM pokemons WHERE id IN (${missing.map(() => "?").join(", ")})`, missing)).map(
          (p) => [p.id, p],
        )
      : [],
  );
  return rows.map((r) => {
    const p = catalog.byId.get(r.pokemon_id) ?? extra.get(r.pokemon_id);
    const order = p?.order ?? 0;
    const next = nextInCatalog(catalog, r.theme, r.pokemon_id, order);
    return { ...r, pokemon_name: p?.name ?? "", pokemon_order: order, next_id: next?.id ?? null, next_name: next?.name ?? null } as SubmissionRow;
  });
}

/**
 * 一本道の先端：子のうち subtree_depth（その先の公開中の絵の一番深い深さ）が大きいほうを上からたどる。
 * 途中の消された絵（穴）は越えるが、先に公開中の絵がない枝（先端で消された絵）には入らないので、
 * たどり着く先はいつも公開中の絵。読む行数は「深さ × 枝の数」程度で、枝全体の大きさによらない
 */
export async function deepestDescendant(db: Db, id: string) {
  const row = await db.first<{ id: string }>(
    `WITH RECURSIVE path(id) AS (
       SELECT ?
       UNION ALL
       SELECT (SELECT c.id FROM submissions c WHERE c.parent_id = path.id AND c.subtree_depth > 0
               ORDER BY c.subtree_depth DESC, (c.status = 'visible') DESC, c.id ASC LIMIT 1)
       FROM path WHERE path.id IS NOT NULL
     )
     SELECT s.id FROM path JOIN submissions s ON s.id = path.id WHERE s.status = 'visible' ORDER BY s.depth DESC LIMIT 1`,
    [id],
  );
  return row?.id ?? id;
}

/**
 * 絵の公開・非公開が変わったとき、その絵と先祖の subtree_depth を計算し直す（1つのSQLで、根までたどる）。
 * 先祖の値は「自分が公開中なら自分の深さ」「ほかの子の値」「たどってきた子の新しい値」の最大
 */
function recomputeSubtreeDepth(id: string): Statement {
  return {
    sql: `WITH RECURSIVE up(id, parent_id, val) AS (
            SELECT s.id, s.parent_id,
              MAX(CASE WHEN s.status = 'visible' THEN s.depth ELSE 0 END,
                  COALESCE((SELECT MAX(c.subtree_depth) FROM submissions c WHERE c.parent_id = s.id), 0))
            FROM submissions s WHERE s.id = ?1
            UNION ALL
            SELECT p.id, p.parent_id,
              MAX(up.val, CASE WHEN p.status = 'visible' THEN p.depth ELSE 0 END,
                  COALESCE((SELECT MAX(c.subtree_depth) FROM submissions c WHERE c.parent_id = p.id AND c.id != up.id), 0))
            FROM up JOIN submissions p ON p.id = up.parent_id
          )
          UPDATE submissions SET subtree_depth = up.val FROM up WHERE up.id = submissions.id`,
    params: [id],
  };
}

/** 公開していない絵の、つながりでの表示（確認中か削除済みか、穴埋めできるか） */
function removedItem(r: SubmissionRow, fillable: boolean): LineageItem {
  return {
    id: r.id,
    hidden: true,
    removed: r.status === "deleted" ? "deleted" : "hidden",
    pokemon: { id: r.pokemon_id, name: r.pokemon_name },
    depth: r.depth,
    fillable,
  };
}

export async function getLineage(deps: Deps, id: string): Promise<LineageData | null> {
  const self = await getSubmissionById(deps.db, id);
  if (!self || self.status !== "visible") return null;
  const leafId = await deepestDescendant(deps.db, id);
  const rows = await ancestors(deps.db, leafId);
  const currentIndex = rows.findIndex((r) => r.id === id);
  // 先端はいつも公開中の絵（先端で消された絵は、つながりに出さない）
  const last = rows[rows.length - 1];
  const theme = themeOf(self.theme);
  return {
    theme: { slug: theme.slug, name: theme.name },
    items: rows.map((r, i): LineageItem =>
      r.status === "visible"
        ? { ...toSummary(deps.config, r), hidden: false }
        : removedItem(
            r,
            // 削除された絵で、前の絵が公開中（または1匹目）、まだ埋まっておらず、後ろに続きがあれば穴埋めできる。
            // 通報で確認中の絵は、運営が戻すかもしれないので埋めさせない
            r.status === "deleted" &&
              !r.replaced_by &&
              rows.slice(i + 1).some((x) => x.status === "visible") &&
              (i === 0 ? r.parent_id === null : rows[i - 1].status === "visible"),
          ),
    ),
    currentIndex,
    lastHasNext: last.next_id !== null || isFreeTheme(last.theme),
    adsAllowed: rows.every((r) => r.status !== "visible" || adsAllowedFor(deps, r)),
  };
}

// ---------- 続きが描かれたお知らせ ----------

/** お知らせを確かめる自分の絵の数の上限（新しいものから） */
export const MY_UPDATES_MAX_IDS = 100;

/**
 * 自分の絵（ids）に、since より後に「ほかの人」が描いた公開中の続き。
 * 自分で続けて描いた分（連続チャレンジ）は知らせない
 */
export async function listContinuations(deps: Deps, ids: string[], since: string, authorTokenHash: string): Promise<ContinuationNotice[]> {
  if (ids.length === 0) return [];
  const marks = ids.map(() => "?").join(", ");
  const rows = await deps.db.all<SubmissionRow & { new_count: number }>(
    `SELECT ${SUB_COLS}, n.new_count FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id
     JOIN (
       SELECT parent_id AS pid, COUNT(*) AS new_count, MAX(created_at) AS latest_at
       FROM submissions
       WHERE parent_id IN (${marks}) AND status = 'visible' AND created_at > ? AND author_token_hash != ?
       GROUP BY parent_id
     ) n ON n.pid = s.parent_id AND n.latest_at = s.created_at
     WHERE s.status = 'visible' AND s.author_token_hash != ?
     ORDER BY s.created_at DESC`,
    [...ids, since, authorTokenHash, authorTokenHash],
  );
  if (rows.length === 0) return [];
  const parents = await deps.db.all<{ id: string; depth: number; pokemon_id: number; name: string }>(
    `SELECT s.id, s.depth, s.pokemon_id, p.name FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id
     WHERE s.id IN (${rows.map(() => "?").join(", ")}) AND s.status = 'visible'`,
    rows.map((r) => r.parent_id!),
  );
  const byId = new Map(parents.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const out: ContinuationNotice[] = [];
  for (const r of rows) {
    const p = byId.get(r.parent_id!);
    if (!p || seen.has(p.id)) continue; // 同じ時刻の続きが2つあっても1件にまとめる
    seen.add(p.id);
    out.push({
      parent: { id: p.id, pokemon: { id: p.pokemon_id, name: p.name }, depth: p.depth },
      count: Number(r.new_count),
      latest: toSummary(deps.config, r),
    });
  }
  return out;
}

// ---------- 穴埋め ----------

/**
 * 穴：削除された絵（本人または運営が削除）のうち、通報で確認中の絵は含めない。まだ埋まっておらず、前の絵が公開中（または1匹目）で、
 * 後ろに公開中の続きがあるもの（すぐ後ろが穴で、その後ろに続きがある場合も含む）
 */
export const OPEN_HOLE_WHERE = `s.status = 'deleted' AND s.replaced_by IS NULL AND s.subtree_depth > 0
  AND (s.parent_id IS NULL OR EXISTS (SELECT 1 FROM submissions pa WHERE pa.id = s.parent_id AND pa.status = 'visible'))`;

export async function getOpenHole(db: Db, id: string) {
  return db.first<SubmissionRow>(`${SUB_SELECT} WHERE s.id = ? AND ${OPEN_HOLE_WHERE}`, [id]);
}

/** 穴の前後の絵（前の絵と、すぐ後ろの公開中の絵のうち古いもの） */
async function holeNeighbors(deps: Deps, hole: SubmissionRow) {
  const [parent, next] = await Promise.all([
    hole.parent_id ? getSubmissionById(deps.db, hole.parent_id) : Promise.resolve(null),
    deps.db.first<SubmissionRow>(
      `${SUB_SELECT} WHERE s.parent_id = ? AND s.status = 'visible' ORDER BY s.created_at ASC, s.id ASC LIMIT 1`,
      [hole.id],
    ),
  ]);
  return {
    before: parent && parent.status === "visible" ? toSummary(deps.config, parent) : null,
    after: next ? toSummary(deps.config, next) : null,
  };
}

function holeSummary(deps: Deps, hole: SubmissionRow, n: { before: SubmissionSummary | null; after: SubmissionSummary | null }): HoleSummary {
  const theme = themeOf(hole.theme);
  return {
    id: hole.id,
    theme: { slug: theme.slug, name: theme.name },
    pokemon: { id: hole.pokemon_id, name: hole.pokemon_name },
    depth: hole.depth,
    fromMemory: hole.from_memory === 1,
    before: n.before,
    after: n.after,
  };
}

/** 穴があいたリレーの一覧（新しい穴から） */
export async function listHoles(deps: Deps, limit = 24): Promise<HoleSummary[]> {
  const rows = await deps.db.all<SubmissionRow>(`${SUB_SELECT} WHERE ${OPEN_HOLE_WHERE} ORDER BY s.created_at DESC LIMIT ?`, [limit]);
  return Promise.all(rows.map(async (r) => holeSummary(deps, r, await holeNeighbors(deps, r))));
}

/** 穴埋めで描くときのお題。埋まっていたら、埋めた絵のIDを返す */
export async function getHoleInfo(deps: Deps, id: string): Promise<HoleInfo> {
  const hole = await getOpenHole(deps.db, id);
  if (!hole) {
    const row = await getSubmissionById(deps.db, id);
    if (row?.replaced_by) {
      const filled = await resolveReplacement(deps.db, row);
      if (filled) throw new HttpError(409, t("err.holeFilled"), "hole_filled", { replacedBy: filled.id });
    }
    throw new HttpError(404, t("err.notFound9"), "not_found");
  }
  const following = isFreeTheme(hole.theme) ? null : await getNextPokemon(deps.db, hole.theme, hole.pokemon_id);
  return {
    ...holeSummary(deps, hole, await holeNeighbors(deps, hole)),
    following: following ? { id: following.id, name: following.name } : null,
  };
}

/** 非表示の絵が穴埋めされていれば、いま公開中の代わりの絵（代打がさらに埋められていればその先）をたどる */
export async function resolveReplacement(db: Db, row: SubmissionRow): Promise<SubmissionRow | null> {
  let cur: SubmissionRow | null = row;
  for (let i = 0; i < 10 && cur; i++) {
    if (cur.status === "visible") return cur;
    if (!cur.replaced_by) return null;
    cur = await getSubmissionById(db, cur.replaced_by);
  }
  return null;
}

// ---------- 投稿の作成 ----------

export interface CreateInput {
  parentToken: string | null;
  /** 穴埋め：埋める穴（非表示・削除された絵）のID */
  fillId?: string | null;
  /** 新しくリレーを始めるときのテーマ（続きのときは親のテーマを引き継ぐ） */
  theme?: string;
  /** うろ覚えのリレーとして始める（最初の1匹のときだけ有効。続きは親から引き継ぐ） */
  fromMemory?: boolean;
  startPokemonId: number | null;
  pokemonId: number;
  authorTokenHash: string;
  nickname: string | null;
  image: { data: ArrayBuffer; ext: "webp" | "png" | "jpg"; contentType: string };
  ogp: { data: ArrayBuffer } | null;
}

interface Placement {
  parent: SubmissionRow | null;
  pokemon: PokemonRow;
  depth: number;
  rootId: string | null;
  theme: string;
  /** 穴埋めのとき、埋める穴 */
  fill?: SubmissionRow | null;
  /** 穴埋めのとき、うろ覚えかどうかは穴から引き継ぐ */
  fromMemory?: number;
  /** 描いている途中に前の絵が消され、消された絵の後ろにつないだ（そこが穴になる） */
  parentRemoved?: boolean;
}

/**
 * 順番が決まったモードで、前の絵の続きとして描いた絵が、その前の絵のすぐ後ろの穴と同じポケモンなら、その穴を埋めたことにする
 * （古い共有リンクや前の絵の「続きを描く」から描いた人も、穴埋めのページから描いた人と同じ扱いにする）。
 * 穴を通報した人の絵では埋めない（ふつうの枝になる）
 */
async function holeUnder(db: Db, parent: SubmissionRow, pokemonId: number, authorTokenHash: string) {
  if (parent.status !== "visible") return null;
  const hole = await db.first<SubmissionRow>(
    `${SUB_SELECT} WHERE s.parent_id = ? AND s.pokemon_id = ? AND ${OPEN_HOLE_WHERE}
       AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.submission_id = s.id AND r.reporter_token_hash = ?)
     ORDER BY s.subtree_depth DESC, s.created_at ASC LIMIT 1`,
    [parent.id, pokemonId, authorTokenHash],
  );
  return hole ?? null;
}

/** お題の正しさを検証して、親・深さ・木の起点を決める */
export async function resolvePlacement(
  db: Db,
  input: Pick<CreateInput, "parentToken" | "startPokemonId" | "pokemonId" | "theme" | "fillId" | "authorTokenHash">,
  allowEmptyStart = false,
): Promise<Placement> {
  if (input.fillId) {
    // 穴埋め：抜けた絵と同じ位置（同じ前の絵・同じ番号）に、同じポケモンを描く
    const row = await getSubmissionById(db, input.fillId);
    if (!row) throw new HttpError(404, t("err.notFound7"), "not_found");
    if (row.status === "hidden") throw new HttpError(409, t("err.underReview"), "under_review");
    if (row.pokemon_id !== input.pokemonId) throw new HttpError(409, t("err.wrongPokemon"), "wrong_pokemon");
    const reported = await db.first(`SELECT 1 FROM reports WHERE submission_id = ? AND reporter_token_hash = ?`, [row.id, input.authorTokenHash]);
    if (reported) throw new HttpError(403, t("err.reporterCannotFill"), "reporter_cannot_fill");
    const parent = row.parent_id ? await getSubmissionById(db, row.parent_id) : null;
    const pokemon = await getPokemon(db, row.pokemon_id);
    if (!pokemon) throw new HttpError(404, t("err.notFound"), "not_found");
    // 描いている途中に、元の絵が戻された・ほかの人が先に埋めた・後ろの続きが消された場合は、
    // ふつうの枝（前の絵の続き。1匹目なら新しいバトン）として投稿する
    const open = row.status === "deleted" && !row.replaced_by && (row.subtree_depth ?? 0) > 0;
    return {
      parent,
      pokemon,
      depth: row.depth,
      rootId: parent || open ? row.root_id : null,
      theme: row.theme,
      fill: open ? row : null,
      fromMemory: row.from_memory,
      // 前の絵まで消されていても、描いた絵は捨てずにその後ろにつなぐ（前の絵が新しい穴になる）
      parentRemoved: !!parent && parent.status !== "visible",
    };
  }
  if (input.parentToken) {
    let parent = await getSubmissionByToken(db, input.parentToken);
    if (!parent) throw new HttpError(404, t("err.parentUnavailable2"), "parent_unavailable");
    let parentRemoved = false;
    if (parent.status !== "visible") {
      // 描いている途中に前の絵が消された：ほかの人が埋めていればその絵の続きにする。
      // そうでなければ消された絵の後ろにつなぐ（描いた絵は捨てない。前の絵は穴になり、ほかの人が埋められる）
      const replacement = parent.replaced_by ? await resolveReplacement(db, parent) : null;
      if (replacement) parent = replacement;
      else parentRemoved = true;
    }
    if (isFreeTheme(parent.theme)) {
      // なんでもOKモード：描く人が選んだポケモン（有効なものならなんでも）
      const chosen = await getPokemon(db, input.pokemonId);
      if (!chosen || !chosen.is_active) throw new HttpError(400, t("err.badPokemon"), "bad_pokemon");
      // 描くポケモンを選べるので、穴と同じポケモンでも別の枝のつもりかもしれない。自動では埋めない
      return { parent, pokemon: chosen, depth: parent.depth + 1, rootId: parent.root_id, theme: parent.theme, parentRemoved };
    }
    if (parent.next_id === null) throw new HttpError(409, t("err.chainEnd"), "chain_end");
    if (parent.next_id !== input.pokemonId) throw new HttpError(409, t("err.wrongPokemon"), "wrong_pokemon");
    const next = await getPokemon(db, parent.next_id);
    if (!next) throw new HttpError(404, t("err.notFound"), "not_found");
    const fill = await holeUnder(db, parent, next.id, input.authorTokenHash);
    return { parent, pokemon: next, depth: parent.depth + 1, rootId: parent.root_id, theme: parent.theme, parentRemoved, fill };
  }
  if (input.startPokemonId == null || input.startPokemonId !== input.pokemonId) {
    throw new HttpError(400, t("err.badRequest4"), "bad_request");
  }
  const pokemon = await getPokemon(db, input.pokemonId);
  if (!pokemon) throw new HttpError(404, t("err.notFound"), "not_found");
  const theme = input.theme ?? DEFAULT_THEME;
  const check = await checkStartable(db, pokemon, allowEmptyStart, theme);
  if (!check.allowed) throw new HttpError(409, check.reason ?? t("err.notStartable"), "not_startable");
  return { parent: null, pokemon, depth: 1, rootId: null, theme };
}

export async function createSubmission(deps: Deps, input: CreateInput) {
  const placement = await resolvePlacement(deps.db, input, deps.config.allowEmptyStart);
  const now = deps.now();
  const id = ulid(now.getTime());
  const shareToken = randomToken(12);
  const imageKey = imageKeyFor(id, input.image.ext);

  // 穴埋め：先に穴を押さえる（同時に2人が埋めたら、あとの人はふつうの枝になる）
  let fill = placement.fill ?? null;
  if (fill) {
    const claimed = await deps.db.run(
      `UPDATE submissions SET replaced_by = ? WHERE id = ? AND replaced_by IS NULL AND status != 'visible'`,
      [id, fill.id],
    );
    if (claimed.changes === 0) {
      fill = null;
      if (!placement.parent) placement.rootId = null;
    }
  }
  const releaseClaim = () =>
    fill ? deps.db.run(`UPDATE submissions SET replaced_by = NULL WHERE id = ? AND replaced_by = ?`, [fill.id, id]) : null;

  try {
    await deps.storage.put(imageKey, input.image.data, input.image.contentType);
  } catch (e) {
    await releaseClaim();
    throw e;
  }
  if (input.ogp) await deps.storage.put(ogpKey(id), input.ogp.data, "image/jpeg");

  const statements: Statement[] = [
    {
      sql: `INSERT INTO submissions (id, pokemon_id, parent_id, root_id, depth, share_token, image_key, author_token_hash, nickname, status, report_count, child_count, created_at, theme, from_memory, fills_id, subtree_depth)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'visible', 0, 0, ?, ?, ?, ?, ?5)`,
      params: [
        id,
        placement.pokemon.id,
        placement.parent?.id ?? null,
        placement.rootId ?? id,
        placement.depth,
        shareToken,
        imageKey,
        input.authorTokenHash,
        input.nickname,
        now.toISOString(),
        placement.theme,
        // うろ覚えかどうかはリレー単位：最初の1匹を描いた人が決め、続きは引き継ぐ
        placement.fromMemory ?? (placement.parent ? placement.parent.from_memory : input.fromMemory ? 1 : 0),
        fill?.id ?? null,
      ],
    },
    statsDelta(placement.pokemon.id, 1),
    // リレーの参加人数（同じ人は1回だけ数える）
    { sql: `INSERT OR IGNORE INTO relay_people (root_id, author_token_hash) VALUES (?, ?)`, params: [placement.rootId ?? id, input.authorTokenHash] },
    {
      sql: `INSERT INTO relay_stats (root_id, people) VALUES (?1, (SELECT COUNT(*) FROM relay_people WHERE root_id = ?1))
            ON CONFLICT(root_id) DO UPDATE SET people = excluded.people`,
      params: [placement.rootId ?? id],
    },
  ];
  if (placement.parent) {
    statements.push({ sql: `UPDATE submissions SET child_count = child_count + 1 WHERE id = ?`, params: [placement.parent.id] });
    // 先祖の subtree_depth を伸ばす（すでに同じか深い先祖で止まるので、たいていは数行だけ）
    statements.push({
      sql: `UPDATE submissions SET subtree_depth = ?1 WHERE id IN (
              WITH RECURSIVE up(id) AS (
                SELECT id FROM submissions WHERE id = ?2 AND subtree_depth < ?1
                UNION ALL
                SELECT p.id FROM up JOIN submissions c ON c.id = up.id JOIN submissions p ON p.id = c.parent_id WHERE p.subtree_depth < ?1
              )
              SELECT id FROM up)`,
      params: [placement.depth, placement.parent.id],
    });
  }
  if (fill) {
    // 穴の後ろの続きを、埋めた絵の後ろにつなぎ直す
    statements.push(
      { sql: `UPDATE submissions SET parent_id = ? WHERE parent_id = ?`, params: [id, fill.id] },
      {
        sql: `UPDATE submissions SET child_count = (SELECT COUNT(*) FROM submissions c WHERE c.parent_id = ?1 AND c.status = 'visible') WHERE id = ?1`,
        params: [id],
      },
      { sql: `UPDATE submissions SET child_count = 0 WHERE id = ?`, params: [fill.id] },
      // 穴の先の深さは埋めた絵が引き継ぎ、穴は行き止まりにする（一本道が穴の側へ迷い込まないように）
      { sql: `UPDATE submissions SET subtree_depth = MAX(depth, ?2) WHERE id = ?1`, params: [id, fill.subtree_depth ?? 0] },
      { sql: `UPDATE submissions SET subtree_depth = 0 WHERE id = ?`, params: [fill.id] },
    );
  }
  try {
    await deps.db.batch(statements);
    invalidatePokemonCounts();
  } catch (e) {
    await Promise.allSettled([deps.storage.delete(imageKey), input.ogp ? deps.storage.delete(ogpKey(id)) : null, releaseClaim()]);
    throw e;
  }
  return { id, shareToken, pokemon: placement.pokemon, depth: placement.depth, filled: !!fill, parentRemoved: !!placement.parentRemoved };
}

function statsDelta(pokemonId: number, delta: number): Statement {
  return {
    sql: `INSERT INTO pokemon_stats (pokemon_id, visible_count) VALUES (?, MAX(?, 0))
          ON CONFLICT(pokemon_id) DO UPDATE SET visible_count = MAX(visible_count + ?, 0)`,
    params: [pokemonId, delta, delta],
  };
}

// ---------- レート制限 ----------

/**
 * 固定ウィンドウ方式で回数を数え、このウィンドウでの回数を返す。
 * offsetSec でウィンドウの区切りをずらせる（1日の区切りを日本時間の0時にするなど）
 */
export async function countRateLimit(deps: Deps, key: string, windowSec: number, offsetSec = 0) {
  const t = Math.floor(deps.now().getTime() / 1000);
  const windowStart = Math.floor((t + offsetSec) / windowSec) * windowSec - offsetSec;
  const row = await deps.db.first<{ count: number }>(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
       window_start = excluded.window_start
     RETURNING count`,
    [key, windowStart],
  );
  return row?.count ?? 1;
}

/** 上限を超えたら false */
export async function hitRateLimit(deps: Deps, key: string, max: number, windowSec: number) {
  return (await countRateLimit(deps, key, windowSec)) <= max;
}

/** 日本時間の0時で区切る */
const JST_OFFSET_SEC = 9 * 3600;

export type PostLimitHit = { kind: "browser" | "ip" | "daily"; limit: number; first: boolean };

/**
 * 投稿の安全装置（費用の暴走を防ぐ）。同じブラウザ・同じIP・サイト全体の1日の枚数に上限を設ける。
 * 個人の上限に引っかかった投稿はサイト全体の枚数に数えない。上限に達したら HttpError(429) を投げる
 */
export async function checkPostLimits(
  deps: Deps,
  who: { authorHash: string; ipHash: string | null },
  onHit?: (hit: PostLimitHit) => void,
) {
  const { postLimitPerBrowser, postLimitPerIp, postLimitDaily } = deps.config;
  const over = (kind: PostLimitHit["kind"], count: number, limit: number) => {
    if (count <= limit) return false;
    onHit?.({ kind, limit, first: count === limit + 1 });
    return true;
  };
  if (postLimitPerBrowser > 0 && over("browser", await countRateLimit(deps, `post:tok:${who.authorHash}`, 3600), postLimitPerBrowser)) {
    throw new HttpError(429, t("err.postLimit"), "post_limit");
  }
  if (postLimitPerIp > 0 && who.ipHash && over("ip", await countRateLimit(deps, `post:ip:${who.ipHash}`, 3600), postLimitPerIp)) {
    throw new HttpError(429, t("err.postLimit2"), "post_limit");
  }
  if (postLimitDaily > 0 && over("daily", await countRateLimit(deps, "post:all", 86400, JST_OFFSET_SEC), postLimitDaily)) {
    throw new HttpError(503, t("err.dailyLimit"), "daily_limit");
  }
}

export function pruneRateLimits(deps: Deps) {
  const cutoff = Math.floor(deps.now().getTime() / 1000) - 86400;
  return deps.db.run(`DELETE FROM rate_limits WHERE window_start < ?`, [cutoff]);
}

// ---------- モデレーション ----------

/** 投稿の公開状態を変える。visible ↔ 非公開の切り替えで画像の退避・集計の増減も行う */
export async function setStatus(deps: Deps, id: string, status: SubmissionStatus) {
  const row = await getSubmissionById(deps.db, id);
  if (!row) throw new HttpError(404, t("err.notFound5"), "not_found");
  if (row.status === status) return row;
  const wasVisible = row.status === "visible";
  const willBeVisible = status === "visible";

  if (wasVisible !== willBeVisible) {
    // 画像を公開バケットから非公開バケットへ退避（復元時は戻す）。CDN上のキャッシュは最大10分で切れる
    for (const key of [row.image_key, ogpKey(row.id)]) {
      if (willBeVisible) await deps.storage.restore(key);
      else await deps.storage.quarantine(key);
    }
  }

  const statements: Statement[] = [
    // 穴埋めされたあとに元の絵を戻したら、埋めた絵とは別の、ふつうの枝として扱う
    { sql: `UPDATE submissions SET status = ?1, replaced_by = CASE WHEN ?3 THEN NULL ELSE replaced_by END WHERE id = ?2`, params: [status, id, willBeVisible ? 1 : 0] },
  ];
  if (wasVisible !== willBeVisible) {
    const delta = willBeVisible ? 1 : -1;
    statements.push(statsDelta(row.pokemon_id, delta));
    if (row.parent_id) {
      statements.push({
        sql: `UPDATE submissions SET child_count = MAX(child_count + ?, 0) WHERE id = ?`,
        params: [delta, row.parent_id],
      });
    }
    // 一本道の先端の判定（先に公開中の絵があるか）を、この絵と先祖について計算し直す
    statements.push(recomputeSubtreeDepth(id));
  }
  await deps.db.batch(statements);
  invalidatePokemonCounts();
  return { ...row, status };
}

export async function reportSubmission(deps: Deps, id: string, reason: string, reporterHash: string) {
  const row = await getSubmissionById(deps.db, id);
  if (!row || row.status !== "visible") throw new HttpError(404, t("err.notFound5"), "not_found");
  const inserted = await deps.db.run(
    `INSERT OR IGNORE INTO reports (submission_id, reason, reporter_token_hash, created_at) VALUES (?, ?, ?, ?)`,
    [id, reason, reporterHash, deps.now().toISOString()],
  );
  if (inserted.changes === 0) return { hidden: false, duplicate: true, row, reportCount: row.report_count };
  const updated = await deps.db.first<{ report_count: number; view_count: number }>(
    `UPDATE submissions SET report_count = report_count + 1 WHERE id = ? RETURNING report_count, view_count`,
    [id],
  );
  const reportCount = updated?.report_count ?? row.report_count + 1;
  if (updated && shouldAutoHide(deps.config, updated.report_count, updated.view_count)) {
    await setStatus(deps, id, "hidden");
    return { hidden: true, duplicate: false, row, reportCount };
  }
  return { hidden: false, duplicate: false, row, reportCount };
}

/** 投稿者本人による削除。投稿したブラウザの匿名トークンと一致するときだけ。管理画面からは復元できる（ソフト削除） */
export async function deleteOwnSubmission(deps: Deps, id: string, authorHash: string) {
  const row = await getSubmissionById(deps.db, id);
  if (!row || row.status === "deleted" || row.author_token_hash !== authorHash) {
    // 他人の投稿かどうかを区別させない
    throw new HttpError(404, t("err.notFound8"), "not_found");
  }
  await setStatus(deps, id, "deleted");
}

/** いいね（1人1回）。like = true で付ける、false で外す。結果の状態と件数を返す */
export async function setLike(deps: Deps, id: string, authorHash: string, like: boolean): Promise<LikeResult> {
  const row = await getSubmissionById(deps.db, id);
  if (!row || row.status !== "visible") throw new HttpError(404, t("err.notFound5"), "not_found");
  if (like) {
    const r = await deps.db.run(
      `INSERT OR IGNORE INTO reactions (submission_id, kind, author_token_hash, created_at) VALUES (?, 'like', ?, ?)`,
      [id, authorHash, deps.now().toISOString()],
    );
    if (r.changes > 0) await deps.db.run(`UPDATE submissions SET like_count = like_count + 1 WHERE id = ?`, [id]);
  } else {
    const r = await deps.db.run(`DELETE FROM reactions WHERE submission_id = ? AND kind = 'like' AND author_token_hash = ?`, [id, authorHash]);
    if (r.changes > 0) await deps.db.run(`UPDATE submissions SET like_count = MAX(like_count - 1, 0) WHERE id = ?`, [id]);
  }
  const c = await deps.db.first<{ like_count: number }>(`SELECT like_count FROM submissions WHERE id = ?`, [id]);
  return { liked: like, likeCount: c?.like_count ?? 0 };
}

export async function listNgWords(db: Db) {
  return (await db.all<{ word: string }>(`SELECT word FROM ng_words ORDER BY word`)).map((r) => r.word);
}
