import { Hono } from "hono";
import type { AppEnv } from "../app";
import { HttpError, getSubmissionById, ogpKey, reportRate, setStatus, type SubmissionRow } from "../services/relay";
import { verifyAccessJwt } from "../lib/access";
import { MigratingStorage } from "../adapters/storage";
import { ULID_RE } from "../lib/ids";
import type { AdminSubmission, SubmissionStatus } from "../../shared/types";
import { buildSeedStatements, parsePokemonCsv } from "../../shared/pokemonCsv";
import { SONG_VIDEOS, THEMES, THEME_LIST } from "../../shared/themes";
import type { SongMarkRow, SongMarksData } from "../../shared/types";
import { themeOrderStatements, themeTotal } from "../services/themes";
import { invalidateCatalog } from "../lib/catalog";
import { validateImage } from "../lib/image";
import { OGP_HEIGHT, OGP_MAX_BYTES, OGP_WIDTH } from "../../shared/constants";

export const admin = new Hono<AppEnv>();

/** 長さに関係なく一定時間で比較する */
async function safeEqual(a: string, b: string) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const MIN_PASSWORD_LENGTH = 16;

// 認証（どちらか）：
// 1. ADMIN_PASSWORD：Authorization: Bearer <パスワード>。カード登録不要
// 2. Cloudflare Access：JWT を検証し、ADMIN_EMAILS と照合する
admin.use("*", async (c, next) => {
  const cfg = c.var.deps.config;
  const bearer = (c.req.header("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (cfg.adminPassword.length >= MIN_PASSWORD_LENGTH && bearer) {
    if (!(await safeEqual(bearer, cfg.adminPassword))) throw new HttpError(403, "パスワードが違います", "forbidden");
    c.set("adminEmail", "password");
    await next();
    c.header("Cache-Control", "no-store");
    return;
  }
  let email: string | null = null;
  if (cfg.accessTeamDomain && cfg.accessAud) {
    const jwt = c.req.header("Cf-Access-Jwt-Assertion") ?? "";
    email = jwt ? await verifyAccessJwt(jwt, cfg.accessTeamDomain, cfg.accessAud) : null;
  } else if (cfg.isDev) {
    email = (c.req.header("Cf-Access-Authenticated-User-Email") ?? "dev@localhost").toLowerCase();
  }
  const allowed = email !== null && (cfg.adminEmails.includes(email) || (cfg.isDev && cfg.adminEmails.length === 0));
  if (!allowed) throw new HttpError(403, "管理画面へのアクセス権がありません", "forbidden");
  // CSRF 対策：変更系はカスタムヘッダー必須（他サイトのフォームからは付けられない）
  if (c.req.method !== "GET" && c.req.header("X-Admin-Request") !== "1") {
    throw new HttpError(403, "不正なリクエストです", "csrf");
  }
  c.set("adminEmail", email!);
  await next();
  c.header("Cache-Control", "no-store");
});

admin.get("/me", (c) => c.json({ email: c.var.adminEmail }));

admin.get("/submissions", async (c) => {
  const { deps } = c.var;
  const filter = c.req.query("filter") ?? "reported";
  const where =
    filter === "hidden"
      ? `s.status = 'hidden'`
      : filter === "deleted"
        ? `s.status = 'deleted'`
        : filter === "recent"
          ? `1 = 1`
          : `s.report_count > 0`;
  const order = filter === "reported" ? `s.status = 'visible' DESC, s.report_count DESC, s.created_at DESC` : `s.created_at DESC`;
  const rows = await deps.db.all<SubmissionRow>(
    `SELECT s.*, p.name AS pokemon_name, p."order" AS pokemon_order
     FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id WHERE ${where} ORDER BY ${order} LIMIT 100`,
  );
  const reasons = rows.length
    ? await deps.db.all<{ submission_id: string; reason: string; n: number }>(
        `SELECT submission_id, reason, COUNT(*) AS n FROM reports WHERE submission_id IN (${rows.map(() => "?").join(",")}) GROUP BY submission_id, reason`,
        rows.map((r) => r.id),
      )
    : [];
  const items: AdminSubmission[] = rows.map((r) => ({
    id: r.id,
    imageUrl: `/api/admin/image/${r.id}`,
    pokemon: { id: r.pokemon_id, name: r.pokemon_name },
    nickname: r.nickname,
    status: r.status,
    reportCount: r.report_count,
    viewCount: r.view_count ?? 0,
    reportRate: reportRate(deps.config, r.report_count, r.view_count ?? 0),
    depth: r.depth,
    createdAt: r.created_at,
    reasons: Object.fromEntries(reasons.filter((x) => x.submission_id === r.id).map((x) => [x.reason, x.n])),
  }));
  return c.json({ items });
});

/** 非表示中でも管理者は画像を確認できる */
admin.get("/image/:id", async (c) => {
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, "not found", "not_found");
  const row = await getSubmissionById(c.var.deps.db, id);
  if (!row) throw new HttpError(404, "not found", "not_found");
  const key = c.req.query("ogp") ? ogpKey(id) : row.image_key;
  const obj = (await c.var.deps.storage.get(key)) ?? (await c.var.deps.storage.getQuarantined(key));
  if (!obj) throw new HttpError(404, "not found", "not_found");
  return new Response(obj.body, { headers: { "Content-Type": obj.contentType, "Cache-Control": "private, no-store" } });
});

/** 共有カード（OGP画像）を作り直す対象：公開中の絵（古い順） */
admin.get("/ogp/targets", async (c) => {
  const rows = await c.var.deps.db.all<{ id: string }>(`SELECT id FROM submissions WHERE status = 'visible' ORDER BY created_at`);
  return c.json({ ids: rows.map((r) => r.id) });
});

/** 管理画面のブラウザで作り直した共有カードを保存する（カードのデザインやフォントを変えたとき用） */
admin.put("/ogp/:id", async (c) => {
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, "not found", "not_found");
  const row = await getSubmissionById(c.var.deps.db, id);
  if (!row) throw new HttpError(404, "not found", "not_found");
  const buf = await c.req.arrayBuffer();
  const v = validateImage(buf, { formats: ["jpeg"], width: OGP_WIDTH, height: OGP_HEIGHT, maxBytes: OGP_MAX_BYTES });
  if (!v.ok) throw new HttpError(400, v.error, "bad_image");
  await c.var.deps.storage.put(ogpKey(id), buf, "image/jpeg");
  return c.json({ ok: true });
});

admin.post("/submissions/:id/status", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { status?: string };
  const status = body.status as SubmissionStatus;
  if (!["visible", "hidden", "deleted"].includes(status)) throw new HttpError(400, "status が不正です", "bad_request");
  const row = await setStatus(c.var.deps, c.req.param("id"), status);
  return c.json({ id: row.id, status: row.status });
});

admin.get("/ngwords", async (c) => {
  const rows = await c.var.deps.db.all<{ word: string; created_at: string }>(`SELECT word, created_at FROM ng_words ORDER BY created_at DESC`);
  return c.json({ items: rows });
});

admin.post("/ngwords", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { word?: string };
  const word = (body.word ?? "").normalize("NFKC").trim();
  if (!word || word.length > 50) throw new HttpError(400, "NGワードは1〜50文字で入力してください", "bad_request");
  await c.var.deps.db.run(`INSERT OR IGNORE INTO ng_words (word, created_at) VALUES (?, ?)`, [word, c.var.deps.now().toISOString()]);
  return c.json({ ok: true });
});

admin.delete("/ngwords/:word", async (c) => {
  await c.var.deps.db.run(`DELETE FROM ng_words WHERE word = ?`, [c.req.param("word")]);
  return c.json({ ok: true });
});

/** 画像の保存容量。D1 に保存しているときは上限（DB_LIMIT_MB）に近づいたら管理画面で警告する */
admin.get("/storage", async (c) => {
  const { storage, db, config } = c.var.deps;
  const usage = await storage.usage();
  const subs = await db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM submissions`);
  return c.json({
    // r2+d1：R2 に保存中で、D1 にまだ移していない画像が残っている（imageCount / imageBytes はその残り）
    backend: storage.kind,
    imageCount: usage?.count ?? null,
    imageBytes: usage?.bytes ?? null,
    limitBytes: usage ? config.dbLimitMb * 1024 * 1024 : null,
    submissions: subs?.n ?? 0,
  });
});

/** D1 に残っている画像を R2 に少しずつ移す（R2 を有効にしたあと、管理画面のボタンから繰り返し呼ぶ） */
admin.post("/storage/migrate", async (c) => {
  const storage = c.var.deps.storage;
  if (!(storage instanceof MigratingStorage)) throw new HttpError(409, "R2 が有効になっていません（wrangler.jsonc の r2_buckets）", "no_r2");
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 30, 1), 100);
  return c.json(await storage.migrateBatch(limit));
});

/** お題データの件数（オールスターズ）と、CSVで順番を入れるモードの状況 */
admin.get("/pokemons", async (c) => {
  const row = await c.var.deps.db.first<{ total: number; active: number }>(
    `SELECT COUNT(*) AS total, COALESCE(SUM(is_active), 0) AS active FROM pokemons`,
  );
  const first = await c.var.deps.db.first<{ name: string }>(`SELECT name FROM pokemons WHERE is_active = 1 ORDER BY "order" LIMIT 1`);
  const lists = await Promise.all(
    THEME_LIST.filter((t) => t.kind === "list").map(async (t) => ({ slug: t.slug, name: t.name, total: await themeTotal(c.var.deps.db, t.slug) })),
  );
  return c.json({ total: row?.total ?? 0, active: row?.active ?? 0, first: first?.name ?? null, lists });
});

/** お題CSVのアップロード（歌詞順のデータを公開リポジトリに置かずに済むよう、管理画面から入れる） */
admin.post("/pokemons/import", async (c) => {
  const text = await c.req.text();
  if (text.length > 500_000) throw new HttpError(413, "CSVが大きすぎます", "too_large");
  let rows;
  try {
    rows = parsePokemonCsv(text);
  } catch (e) {
    throw new HttpError(400, e instanceof Error ? e.message : "CSVを読み取れませんでした", "bad_csv");
  }
  const theme = c.req.query("theme") ?? "allstars";
  const def = THEMES[theme];
  if (!def || def.kind === "dex") throw new HttpError(400, "このモードにはCSVを読み込めません", "bad_request");
  if (def.kind === "allstars") {
    await c.var.deps.db.batch(buildSeedStatements(rows).map((sql) => ({ sql })));
  } else {
    // 順番だけ使う。ポケモン自体（名前など）はオールスターズのデータに入っている必要がある
    const existing = new Set((await c.var.deps.db.all<{ id: number }>(`SELECT id FROM pokemons`)).map((r) => r.id));
    const { statements, skipped } = themeOrderStatements(theme, rows, existing);
    if (skipped === rows.length) throw new HttpError(400, "先にオールスターズのお題データを読み込んでください", "bad_csv");
    await c.var.deps.db.batch(statements);
  }
  // 覚えているお題データを捨てる（ほかのデータセンターのキャッシュは最大6時間で入れ替わる）
  await invalidateCatalog();
  return c.json({ ok: true, count: def.kind === "allstars" ? rows.length : await themeTotal(c.var.deps.db, theme) });
});

/** 曲のタイミング：テーマの順番どおりの全ポケモンと、記録済みの秒数 */
admin.get("/marks", async (c) => {
  const theme = c.req.query("theme") ?? "allstars";
  const def = THEMES[theme];
  const videoId = SONG_VIDEOS[theme];
  if (!def || !videoId) throw new HttpError(400, "このモードには曲の動画が設定されていません", "bad_request");
  const db = c.var.deps.db;
  const rows =
    def.kind === "allstars"
      ? await db.all<SongMarkRow>(
          `SELECT p."order" AS "order", p.id AS pokemonId, p.name AS name, m.seconds AS seconds
           FROM pokemons p LEFT JOIN song_marks m ON m.theme = ? AND m.pokemon_id = p.id
           WHERE p.is_active = 1 ORDER BY p."order"`,
          [theme],
        )
      : await db.all<SongMarkRow>(
          `SELECT a."order" AS "order", p.id AS pokemonId, p.name AS name, m.seconds AS seconds
           FROM theme_orders a JOIN pokemons p ON p.id = a.pokemon_id
           LEFT JOIN song_marks m ON m.theme = a.theme AND m.pokemon_id = p.id
           WHERE a.theme = ? ORDER BY a."order"`,
          [theme],
        );
  const body: SongMarksData = { theme, videoId, items: rows };
  return c.json(body);
});

/** 曲のタイミングを保存（seconds が null の行は記録を消す） */
admin.put("/marks", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { theme?: string; marks?: { pokemonId: number; seconds: number | null }[] };
  const theme = body.theme ?? "";
  if (!THEMES[theme] || !SONG_VIDEOS[theme]) throw new HttpError(400, "モードが不正です", "bad_request");
  const marks = Array.isArray(body.marks) ? body.marks.slice(0, 5000) : [];
  const ok = (m: { pokemonId: number; seconds: number | null }) =>
    Number.isInteger(m.pokemonId) && (m.seconds === null || (typeof m.seconds === "number" && m.seconds >= 0 && m.seconds < 36000));
  if (!marks.every(ok)) throw new HttpError(400, "データが不正です", "bad_request");
  const existing = new Set((await c.var.deps.db.all<{ id: number }>(`SELECT id FROM pokemons`)).map((r) => r.id));
  const set = marks.filter((m) => m.seconds !== null && existing.has(m.pokemonId));
  const del = marks.filter((m) => m.seconds === null);
  const statements: { sql: string; params?: (string | number)[] }[] = [];
  for (let i = 0; i < set.length; i += 300) {
    const part = set.slice(i, i + 300);
    // D1 はバインド変数が1文100個までなので、検証済みの値（数値と既知のテーマ名）を直接書く
    statements.push({
      sql: `INSERT INTO song_marks (theme, pokemon_id, seconds) VALUES ${part
        .map((m) => `('${theme}', ${Number(m.pokemonId)}, ${Math.round(m.seconds! * 1000) / 1000})`)
        .join(", ")}
            ON CONFLICT(theme, pokemon_id) DO UPDATE SET seconds = excluded.seconds`,
    });
  }
  for (let i = 0; i < del.length; i += 300) {
    const part = del.slice(i, i + 300);
    statements.push({
      sql: `DELETE FROM song_marks WHERE theme = '${theme}' AND pokemon_id IN (${part.map((m) => Number(m.pokemonId)).join(", ")})`,
    });
  }
  if (statements.length) await c.var.deps.db.batch(statements);
  return c.json({ ok: true, saved: set.length, cleared: del.length });
});

/** 曲のタイミングを全部まとめて ±秒 ずらす */
admin.post("/marks/shift", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { theme?: string; delta?: number };
  const theme = body.theme ?? "";
  const delta = Number(body.delta);
  if (!THEMES[theme] || !SONG_VIDEOS[theme]) throw new HttpError(400, "モードが不正です", "bad_request");
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 60) throw new HttpError(400, "ずらす秒数は -60〜60 で指定してください", "bad_request");
  const r = await c.var.deps.db.run(`UPDATE song_marks SET seconds = MAX(seconds + ?, 0) WHERE theme = ?`, [delta, theme]);
  return c.json({ ok: true, shifted: r.changes });
});
