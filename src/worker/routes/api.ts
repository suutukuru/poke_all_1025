import { Hono } from "hono";
import type { AppEnv } from "../app";
import {
  HttpError,
  adsAllowedFor,
  checkPostLimits,
  checkStartable,
  createSubmission,
  deleteOwnSubmission,
  getDetail,
  getHoleInfo,
  getHome,
  getLineage,
  getNextPokemon,
  getPokemon,
  getVisibleByToken,
  hitRateLimit,
  listBatons,
  listByPokemon,
  listContinuations,
  MY_UPDATES_MAX_IDS,
  listDex,
  listHoles,
  resolveReplacement,
  getSubmissionByToken,
  getSubmissionById,
  listNgWords,
  listRecent,
  recordView,
  reportRate,
  reportSubmission,
  setLike,
  toSummary,
} from "../services/relay";
import { edgeCached } from "../lib/http";
import { getDaily, resolveDailyDate } from "../services/daily";
import { notifyLater } from "../lib/notify";
import { ANON_TOKEN_RE, SHARE_TOKEN_RE, ULID_RE, hashWithPepper } from "../lib/ids";
import { CONTENT_TYPES, validateImage } from "../lib/image";
import { containsNgWord, sanitizeNickname } from "../lib/ngword";
import {
  IMAGE_MAX_BYTES,
  IMAGE_SIZE,
  NICKNAME_MAX_LENGTH,
  OGP_HEIGHT,
  OGP_MAX_BYTES,
  OGP_WIDTH,
  REPORT_REASONS,
  reportReasonLabel,
} from "../../shared/constants";
import { THEMES, isFreeTheme, themeOf } from "../../shared/themes";
import type { CreateSubmissionResult, LandingData, MySync, MyUpdates, NextData, PokemonPageData, StartData } from "../../shared/types";
import { t } from "../../shared/i18n";

export const api = new Hono<AppEnv>();

const LIST_TTL = 30;

function requirePepper(pepper: string) {
  if (!pepper) throw new HttpError(500, t("err.misconfigured"), "misconfigured");
  return pepper;
}

async function anonHash(c: { req: { header(n: string): string | undefined } }, pepper: string) {
  const token = c.req.header("X-Anon-Token") ?? "";
  if (!ANON_TOKEN_RE.test(token)) throw new HttpError(400, t("err.noToken"), "no_token");
  return hashWithPepper(requirePepper(pepper), "anon", token);
}

function clientIp(c: { req: { header(n: string): string | undefined } }) {
  return c.req.header("CF-Connecting-IP") ?? null;
}

function parseCursor(v: string | undefined) {
  return v && v.length < 100 ? v : null;
}

api.get("/home", (c) => edgeCached(c, LIST_TTL, async () => c.json(await getHome(c.var.deps))));

api.get("/recent", (c) =>
  edgeCached(c, LIST_TTL, async () => c.json(await listRecent(c.var.deps, parseCursor(c.req.query("cursor"))))),
);

api.get("/batons", (c) =>
  edgeCached(c, LIST_TTL, async () => c.json(await listBatons(c.var.deps, parseCursor(c.req.query("cursor"))))),
);

api.get("/dex", (c) => edgeCached(c, 300, async () => c.json(await listDex(c.var.deps.db))));

api.get("/p/:dex", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const dex = Number(c.req.param("dex"));
    if (!Number.isInteger(dex)) throw new HttpError(404, t("err.notFound"), "not_found");
    const pokemon = await getPokemon(c.var.deps.db, dex);
    if (!pokemon || !pokemon.is_active) throw new HttpError(404, t("err.notFound"), "not_found");
    const [page, start] = await Promise.all([
      listByPokemon(c.var.deps, dex, parseCursor(c.req.query("cursor"))),
      checkStartable(c.var.deps.db, pokemon, c.var.deps.config.allowEmptyStart),
    ]);
    const countRow = await c.var.deps.db.first<{ visible_count: number }>(
      `SELECT visible_count FROM pokemon_stats WHERE pokemon_id = ?`,
      [dex],
    );
    const body: PokemonPageData = {
      pokemon: { id: pokemon.id, name: pokemon.name, generation: pokemon.generation },
      count: countRow?.visible_count ?? 0,
      startable: start.allowed,
      page,
    };
    return c.json(body);
  }),
);

/** モード（テーマ）の1匹目からの開始可否。?theme=kanto など */
api.get("/start/:dex", async (c) => {
  const pokemon = await getPokemon(c.var.deps.db, Number(c.req.param("dex")));
  if (!pokemon || !pokemon.is_active) throw new HttpError(404, t("err.notFound"), "not_found");
  const theme = themeOf(c.req.query("theme"));
  const check = await checkStartable(c.var.deps.db, pokemon, c.var.deps.config.allowEmptyStart, theme.slug);
  const following = await getNextPokemon(c.var.deps.db, theme.slug, pokemon.id);
  const body: StartData = {
    theme: { slug: theme.slug, name: theme.name },
    pokemon: { id: pokemon.id, name: pokemon.name, generation: pokemon.generation },
    ...check,
    following: following ? { id: following.id, name: following.name } : null,
  };
  return c.json(body, 200, { "Cache-Control": "no-store" });
});

/** 共有リンク：親投稿と次のお題 */
api.get("/r/:token", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const token = c.req.param("token");
    if (!SHARE_TOKEN_RE.test(token)) throw new HttpError(404, t("err.notFound2"), "not_found");
    // 非表示になった絵の共有リンクは、穴埋めされていれば代わりの絵を開く
    const row = await getSubmissionByToken(c.var.deps.db, token);
    const parent = row ? await resolveReplacement(c.var.deps.db, row) : null;
    if (!parent) throw new HttpError(404, t("err.notFound3"), "not_found");
    const body: LandingData = {
      parent: toSummary(c.var.deps.config, parent),
      shareToken: parent.share_token,
      hasNext: parent.next_id !== null || isFreeTheme(parent.theme),
      next: parent.next_id !== null ? { id: parent.next_id, name: parent.next_name! } : null,
      adsAllowed: adsAllowedFor(c.var.deps, parent),
    };
    return c.json(body);
  }),
);

/** 続きを描くときのお題（と、そのさらに次） */
api.get("/r/:token/next", async (c) => {
  const token = c.req.param("token");
  if (!SHARE_TOKEN_RE.test(token)) throw new HttpError(404, t("err.notFound2"), "not_found");
  const parent = await getVisibleByToken(c.var.deps.db, token);
  if (!parent) throw new HttpError(404, t("err.notFound4"), "not_found");
  const theme = themeOf(parent.theme);
  if (isFreeTheme(parent.theme)) {
    const body: NextData = {
      theme: { slug: theme.slug, name: theme.name },
      pokemon: null,
      free: true,
      depth: parent.depth + 1,
      fromMemory: parent.from_memory === 1,
      following: null,
    };
    return c.json(body, 200, { "Cache-Control": "no-store" });
  }
  if (parent.next_id === null) throw new HttpError(409, t("err.chainEnd"), "chain_end");
  const next = { id: parent.next_id, name: parent.next_name! };
  const following = await getNextPokemon(c.var.deps.db, parent.theme, next.id);
  const body: NextData = {
    theme: { slug: theme.slug, name: theme.name },
    free: false,
    pokemon: { id: next.id, name: next.name },
    depth: parent.depth + 1,
    fromMemory: parent.from_memory === 1,
    following: following ? { id: following.id, name: following.name } : null,
  };
  return c.json(body, 200, { "Cache-Control": "no-store" });
});

api.get("/s/:id", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const id = c.req.param("id");
    if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound5"), "not_found");
    const detail = await getDetail(c.var.deps, id);
    if (!detail) {
      const row = await getSubmissionById(c.var.deps.db, id);
      const replacement = row && row.status !== "visible" ? await resolveReplacement(c.var.deps.db, row) : null;
      if (replacement) throw new HttpError(404, t("err.replaced"), "replaced", { replacedBy: replacement.id });
      throw new HttpError(404, t("err.notFound6"), "not_found");
    }
    return c.json(detail);
  }),
);

/** つながり：最初の絵から、この絵を通って、いちばん先まで続いている枝の最後まで */
api.get("/s/:id/lineage", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const id = c.req.param("id");
    if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound5"), "not_found");
    const data = await getLineage(c.var.deps, id);
    if (!data) throw new HttpError(404, t("err.notFound6"), "not_found");
    return c.json(data);
  }),
);

/** 穴があいたリレー（削除された絵を描き直して埋める。通報で確認中の絵は含めない） */
/** 1日のまとめ（紹介画像）。date がなければ前の日 */
api.get("/daily", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const date = resolveDailyDate(c.var.deps, c.req.query("date"));
    if (!date) throw new HttpError(404, t("err.dailyNotFound"), "not_found");
    return c.json(await getDaily(c.var.deps, date));
  }),
);

api.get("/holes", (c) => edgeCached(c, LIST_TTL, async () => c.json({ items: await listHoles(c.var.deps, 48) })));

/** 穴埋めで描くときのお題 */
api.get("/holes/:id", async (c) => {
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound7"), "not_found");
  return c.json(await getHoleInfo(c.var.deps, id), 200, { "Cache-Control": "no-store" });
});

/** 投稿：Turnstile → 入力検証 → 投稿数の上限 → お題検証 → 保存 */
api.post("/submissions", async (c) => {
  const { deps } = c.var;
  const len = Number(c.req.header("Content-Length") ?? 0);
  if (len > IMAGE_MAX_BYTES + OGP_MAX_BYTES + 64 * 1024) throw new HttpError(413, t("err.tooLarge"), "too_large");

  const authorHash = await anonHash(c, deps.config.tokenPepper);
  const ip = clientIp(c);

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw new HttpError(400, t("err.badRequest"), "bad_request");
  }
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : null;
  };

  if (!(await deps.verifyTurnstile(str("cf-turnstile-response") ?? "", ip))) {
    // 画面がボット対策を入れる前に開かれていた場合に備えて、サイトキーを返す（画面はそれで確認欄を出し直す）
    throw new HttpError(403, t("err.turnstileFailed"), "turnstile_failed", {
      siteKey: deps.config.turnstileSiteKey,
    });
  }

  const nickname = sanitizeNickname(str("nickname"), NICKNAME_MAX_LENGTH);
  if (!nickname.ok) throw new HttpError(400, nickname.error, "bad_nickname");
  if (nickname.value && containsNgWord(nickname.value, await listNgWords(deps.db))) {
    throw new HttpError(400, t("err.ngWord"), "ng_word");
  }

  const imageFile = form.get("image");
  const ogpFile = form.get("ogp");
  if (!(imageFile instanceof Blob) || !(ogpFile instanceof Blob)) throw new HttpError(400, t("err.badRequest2"), "bad_request");
  const imageBuf = await imageFile.arrayBuffer();
  const image = validateImage(imageBuf, { formats: ["webp", "png", "jpeg"], width: IMAGE_SIZE, height: IMAGE_SIZE, maxBytes: IMAGE_MAX_BYTES });
  if (!image.ok) throw new HttpError(400, image.error, "bad_image");
  const ogpBuf = await ogpFile.arrayBuffer();
  const ogp = validateImage(ogpBuf, { formats: ["jpeg"], width: OGP_WIDTH, height: OGP_HEIGHT, maxBytes: OGP_MAX_BYTES });
  if (!ogp.ok) throw new HttpError(400, t("err.badOgpPrefix", { error: ogp.error }), "bad_ogp");

  const fillId = str("fill_id");
  if (fillId && !ULID_RE.test(fillId)) throw new HttpError(404, t("err.notFound7"), "not_found");
  const parentToken = str("parent_token");
  if (parentToken && !SHARE_TOKEN_RE.test(parentToken)) throw new HttpError(404, t("err.notFound2"), "not_found");
  const startRaw = str("start_pokemon_id");
  const themeRaw = str("theme");
  if (themeRaw && !THEMES[themeRaw]) throw new HttpError(400, t("err.badRequest3"), "bad_request");
  const pokemonId = Number(str("pokemon_id"));
  if (!Number.isInteger(pokemonId)) throw new HttpError(400, t("err.badRequest4"), "bad_request");

  // 安全装置：ボットの連投で容量と費用が膨らむのを防ぐ（普通に描く人には届かない上限）
  const ipHash = ip ? await hashWithPepper(requirePepper(deps.config.tokenPepper), "ip", ip) : null;
  await checkPostLimits(deps, { authorHash, ipHash }, (hit) => {
    if (!hit.first) return; // 通知は上限に達した最初の1回だけ
    const what = { browser: "同じブラウザから1時間", ip: "同じIPから1時間", daily: "サイト全体で今日" }[hit.kind];
    notifyLater(
      c,
      deps.config.notifyWebhookUrl,
      `${hit.kind === "daily" ? "🛑" : "⚠️"} 投稿の上限に達しました：${what}に ${hit.limit}枚` +
        (hit.kind === "daily" ? "\n今日はこれ以上の投稿を受け付けません（閲覧は続きます）。上限は POST_LIMIT_DAILY で変えられます" : ""),
    );
  });

  const created = await createSubmission(deps, {
    fillId: fillId || null,
    parentToken: fillId ? null : parentToken || null,
    theme: themeRaw ?? undefined,
    fromMemory: str("from_memory") === "1",
    startPokemonId: parentToken ? null : startRaw ? Number(startRaw) : null,
    pokemonId,
    authorTokenHash: authorHash,
    nickname: nickname.value,
    image: { data: imageBuf, ext: image.info.format === "jpeg" ? "jpg" : image.info.format, contentType: CONTENT_TYPES[image.info.format] },
    ogp: { data: ogpBuf },
  });
  const body: CreateSubmissionResult = { id: created.id, shareToken: created.shareToken, filled: created.filled, parentRemoved: created.parentRemoved };
  return c.json(body, 201);
});

api.post("/submissions/:id/report", async (c) => {
  const { deps } = c.var;
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound5"), "not_found");
  const reporter = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `report:tok:${reporter}`, 30, 600))) {
    throw new HttpError(429, t("err.rateLimited"), "rate_limited");
  }
  const body = (await c.req.json().catch(() => ({}))) as { reason?: string };
  const reason = body.reason && body.reason in REPORT_REASONS ? body.reason : null;
  if (!reason) throw new HttpError(400, t("err.badRequest5"), "bad_request");
  const result = await reportSubmission(deps, id, reason, reporter);
  if (!result.duplicate) {
    const origin = deps.config.siteOrigin || new URL(c.req.url).origin;
    const r = result.row;
    const rate = (reportRate(deps.config, result.reportCount, r.view_count ?? 0) * 100).toFixed(1);
    notifyLater(
      c,
      deps.config.notifyWebhookUrl,
      `${result.hidden ? "🚫 自動で非表示にしました" : "🚩 通報がありました"}：「${r.pokemon_name}」（#${r.depth}）\n` +
        `理由：${reportReasonLabel(reason!)} ／ 通報 ${result.reportCount}件・閲覧 ${r.view_count ?? 0}回（${rate}%）\n` +
        `${origin}/s/${r.id}\n管理画面：${origin}/admin`,
    );
  }
  return c.json({ ok: true, duplicate: result.duplicate });
});

/**
 * 閲覧数を数える（詳細ページを開いたとき、ブラウザから1セッション1回送る）。
 * 閲覧数を水増しして通報の割合を下げられないよう、同じIP（なければ匿名トークン）からは10分に300回まで（学校など同じIPの利用者が多い場合を考えて多め）
 */
api.post("/submissions/:id/view", async (c) => {
  const { deps } = c.var;
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound5"), "not_found");
  const ip = clientIp(c);
  const who = ip ? await hashWithPepper(requirePepper(deps.config.tokenPepper), "ip", ip) : await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `view:${who}`, 300, 600))) return c.json({ ok: true, counted: false });
  return c.json({ ok: true, counted: await recordView(deps, id) });
});

/**
 * 自分の絵に続きが描かれたかどうか。自分の絵のIDはブラウザに控えてあるので、それを送ってもらう
 * （IDは公開されている情報。ほかの人が描いた続きだけを返す）
 */
api.post("/my/updates", async (c) => {
  const { deps } = c.var;
  const author = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `updates:${author}`, 120, 600))) return c.json({ items: [] } satisfies MyUpdates);
  const body = (await c.req.json().catch(() => null)) as { ids?: unknown; since?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string" && ULID_RE.test(x)).slice(0, MY_UPDATES_MAX_IDS) : [];
  const sinceRaw = typeof body?.since === "string" ? body.since : "";
  const since = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(sinceRaw) ? sinceRaw : new Date(0).toISOString();
  const items = await listContinuations(deps, ids, since, author);
  return c.json({ items } satisfies MyUpdates, 200, { "Cache-Control": "no-store" });
});

/**
 * 自分が描いた絵といいねの一覧（引き継ぎコードで別の端末に移ったとき、ブラウザの控えを作り直す）。
 * 本人の匿名トークンを持っている人にだけ返す
 */
api.post("/my/sync", async (c) => {
  const { deps } = c.var;
  const author = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `sync:${author}`, 20, 600))) throw new HttpError(429, t("err.rateLimited2"), "rate_limited");
  const [mine, likes] = await Promise.all([
    deps.db.all<{ id: string; share_token: string; name: string; depth: number; created_at: string }>(
      `SELECT s.id, s.share_token, p.name, s.depth, s.created_at FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id
       WHERE s.author_token_hash = ? AND s.status != 'deleted' ORDER BY s.created_at DESC LIMIT 200`,
      [author],
    ),
    deps.db.all<{ submission_id: string }>(
      `SELECT submission_id FROM reactions WHERE author_token_hash = ? AND kind = 'like' ORDER BY created_at DESC LIMIT 2000`,
      [author],
    ),
  ]);
  return c.json(
    {
      mine: mine.map((r) => ({ id: r.id, shareToken: r.share_token, pokemonName: r.name, depth: r.depth, createdAt: r.created_at })),
      likes: likes.map((r) => r.submission_id),
    } satisfies MySync,
    200,
    { "Cache-Control": "no-store" },
  );
});

/** 投稿者本人による削除（投稿したブラウザからだけ） */
api.post("/submissions/:id/delete", async (c) => {
  const { deps } = c.var;
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound8"), "not_found");
  const author = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `delete:tok:${author}`, 30, 600))) {
    throw new HttpError(429, t("err.rateLimited2"), "rate_limited");
  }
  await deleteOwnSubmission(deps, id, author);
  return c.json({ ok: true });
});

api.post("/submissions/:id/like", async (c) => {
  const { deps } = c.var;
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, t("err.notFound5"), "not_found");
  const author = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `like:tok:${author}`, 200, 600))) {
    throw new HttpError(429, t("err.rateLimited2"), "rate_limited");
  }
  const body = (await c.req.json().catch(() => ({}))) as { like?: boolean };
  return c.json(await setLike(deps, id, author, body.like !== false));
});
