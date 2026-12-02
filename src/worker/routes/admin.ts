import { Hono } from "hono";
import type { AppEnv } from "../app";
import { HttpError, getSubmissionById, ogpKey, setStatus, type SubmissionRow } from "../services/relay";
import { verifyAccessJwt } from "../lib/access";
import { ULID_RE } from "../lib/ids";
import type { AdminSubmission, SubmissionStatus } from "../../shared/types";
import { buildSeedStatements, parsePokemonCsv } from "../../shared/pokemonCsv";
import { THEMES, THEME_LIST } from "../../shared/themes";
import { themeOrderStatements, themeTotal } from "../services/themes";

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
  return c.json({ ok: true, count: def.kind === "allstars" ? rows.length : await themeTotal(c.var.deps.db, theme) });
});
