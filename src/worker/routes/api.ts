import { Hono } from "hono";
import type { AppEnv } from "../app";
import {
  HttpError,
  checkStartable,
  createSubmission,
  getDetail,
  getHome,
  getLineage,
  getNextPokemon,
  getPokemon,
  getVisibleByToken,
  hitRateLimit,
  listBatons,
  listByPokemon,
  listDex,
  listNgWords,
  listRecent,
  reportSubmission,
  setLike,
  toSummary,
} from "../services/relay";
import { edgeCached } from "../lib/http";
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
} from "../../shared/constants";
import type { CreateSubmissionResult, LandingData, NextData, PokemonPageData, StartData } from "../../shared/types";

export const api = new Hono<AppEnv>();

const LIST_TTL = 30;

function requirePepper(pepper: string) {
  if (!pepper) throw new HttpError(500, "サーバー設定エラー（TOKEN_PEPPER）", "misconfigured");
  return pepper;
}

async function anonHash(c: { req: { header(n: string): string | undefined } }, pepper: string) {
  const token = c.req.header("X-Anon-Token") ?? "";
  if (!ANON_TOKEN_RE.test(token)) throw new HttpError(400, "匿名トークンがありません。ページを再読み込みしてください", "no_token");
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
    if (!Number.isInteger(dex)) throw new HttpError(404, "ポケモンが見つかりません", "not_found");
    const pokemon = await getPokemon(c.var.deps.db, dex);
    if (!pokemon || !pokemon.is_active) throw new HttpError(404, "ポケモンが見つかりません", "not_found");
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

/** 空きお題・1匹目からの開始可否 */
api.get("/start/:dex", async (c) => {
  const pokemon = await getPokemon(c.var.deps.db, Number(c.req.param("dex")));
  if (!pokemon || !pokemon.is_active) throw new HttpError(404, "ポケモンが見つかりません", "not_found");
  const check = await checkStartable(c.var.deps.db, pokemon, c.var.deps.config.allowEmptyStart);
  const following = await getNextPokemon(c.var.deps.db, pokemon.order);
  const body: StartData = {
    pokemon: { id: pokemon.id, name: pokemon.name, generation: pokemon.generation },
    ...check,
    following: following ? { id: following.id, name: following.name } : null,
  };
  return c.json(body, 200, { "Cache-Control": "no-store" });
});

/** リンク着地：親投稿（次のお題名はまだ返さない） */
api.get("/r/:token", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const token = c.req.param("token");
    if (!SHARE_TOKEN_RE.test(token)) throw new HttpError(404, "このバトンは見つかりません", "not_found");
    const parent = await getVisibleByToken(c.var.deps.db, token);
    if (!parent) throw new HttpError(404, "このバトンは見つからないか、無効になっています", "not_found");
    const next = await getNextPokemon(c.var.deps.db, parent.pokemon_order);
    const body: LandingData = {
      parent: toSummary(c.var.deps.config, parent),
      shareToken: parent.share_token,
      hasNext: next !== null,
      next: next ? { id: next.id, name: next.name } : null,
      adsAllowed: parent.report_count === 0,
    };
    return c.json(body);
  }),
);

/** 「描く」を押したときに初めて次のお題名を返す */
api.get("/r/:token/next", async (c) => {
  const token = c.req.param("token");
  if (!SHARE_TOKEN_RE.test(token)) throw new HttpError(404, "このバトンは見つかりません", "not_found");
  const parent = await getVisibleByToken(c.var.deps.db, token);
  if (!parent) throw new HttpError(404, "このバトンは見つからないか、無効になっています", "not_found");
  const next = await getNextPokemon(c.var.deps.db, parent.pokemon_order);
  if (!next) throw new HttpError(409, "このリレーはゴールに到達しています", "chain_end");
  const following = await getNextPokemon(c.var.deps.db, next.order);
  const body: NextData = {
    pokemon: { id: next.id, name: next.name },
    depth: parent.depth + 1,
    following: following ? { id: following.id, name: following.name } : null,
  };
  return c.json(body, 200, { "Cache-Control": "no-store" });
});

api.get("/s/:id", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const id = c.req.param("id");
    if (!ULID_RE.test(id)) throw new HttpError(404, "投稿が見つかりません", "not_found");
    const detail = await getDetail(c.var.deps, id);
    if (!detail) throw new HttpError(404, "投稿が見つからないか、非表示になっています", "not_found");
    return c.json(detail);
  }),
);

/** つながり：最初の絵から、この絵を通って、いちばん先まで続いている枝の最後まで */
api.get("/s/:id/lineage", (c) =>
  edgeCached(c, LIST_TTL, async () => {
    const id = c.req.param("id");
    if (!ULID_RE.test(id)) throw new HttpError(404, "投稿が見つかりません", "not_found");
    const data = await getLineage(c.var.deps, id);
    if (!data) throw new HttpError(404, "投稿が見つからないか、非表示になっています", "not_found");
    return c.json(data);
  }),
);

/** 投稿：Turnstile → 入力検証 → お題検証 → 保存（連続投稿は制限しない） */
api.post("/submissions", async (c) => {
  const { deps } = c.var;
  const len = Number(c.req.header("Content-Length") ?? 0);
  if (len > IMAGE_MAX_BYTES + OGP_MAX_BYTES + 64 * 1024) throw new HttpError(413, "送信サイズが大きすぎます", "too_large");

  const authorHash = await anonHash(c, deps.config.tokenPepper);
  const ip = clientIp(c);

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw new HttpError(400, "送信内容を読み取れませんでした", "bad_request");
  }
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : null;
  };

  if (!(await deps.verifyTurnstile(str("cf-turnstile-response") ?? "", ip))) {
    throw new HttpError(403, "ボット判定に失敗しました。もう一度お試しください", "turnstile_failed");
  }

  const nickname = sanitizeNickname(str("nickname"), NICKNAME_MAX_LENGTH);
  if (!nickname.ok) throw new HttpError(400, nickname.error, "bad_nickname");
  if (nickname.value && containsNgWord(nickname.value, await listNgWords(deps.db))) {
    throw new HttpError(400, "そのニックネームは使えません", "ng_word");
  }

  const imageFile = form.get("image");
  const ogpFile = form.get("ogp");
  if (!(imageFile instanceof Blob) || !(ogpFile instanceof Blob)) throw new HttpError(400, "画像がありません", "bad_request");
  const imageBuf = await imageFile.arrayBuffer();
  const image = validateImage(imageBuf, { formats: ["webp", "png", "jpeg"], width: IMAGE_SIZE, height: IMAGE_SIZE, maxBytes: IMAGE_MAX_BYTES });
  if (!image.ok) throw new HttpError(400, image.error, "bad_image");
  const ogpBuf = await ogpFile.arrayBuffer();
  const ogp = validateImage(ogpBuf, { formats: ["jpeg"], width: OGP_WIDTH, height: OGP_HEIGHT, maxBytes: OGP_MAX_BYTES });
  if (!ogp.ok) throw new HttpError(400, `共有用画像: ${ogp.error}`, "bad_ogp");

  const parentToken = str("parent_token");
  if (parentToken && !SHARE_TOKEN_RE.test(parentToken)) throw new HttpError(404, "このバトンは見つかりません", "not_found");
  const startRaw = str("start_pokemon_id");
  const pokemonId = Number(str("pokemon_id"));
  if (!Number.isInteger(pokemonId)) throw new HttpError(400, "お題が指定されていません", "bad_request");

  const created = await createSubmission(deps, {
    parentToken: parentToken || null,
    startPokemonId: parentToken ? null : startRaw ? Number(startRaw) : null,
    pokemonId,
    authorTokenHash: authorHash,
    nickname: nickname.value,
    image: { data: imageBuf, ext: image.info.format === "jpeg" ? "jpg" : image.info.format, contentType: CONTENT_TYPES[image.info.format] },
    ogp: { data: ogpBuf },
  });
  const body: CreateSubmissionResult = { id: created.id, shareToken: created.shareToken };
  return c.json(body, 201);
});

api.post("/submissions/:id/report", async (c) => {
  const { deps } = c.var;
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, "投稿が見つかりません", "not_found");
  const reporter = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `report:tok:${reporter}`, 30, 600))) {
    throw new HttpError(429, "通報が多すぎます。しばらく待ってからどうぞ", "rate_limited");
  }
  const body = (await c.req.json().catch(() => ({}))) as { reason?: string };
  const reason = body.reason && body.reason in REPORT_REASONS ? body.reason : null;
  if (!reason) throw new HttpError(400, "通報の理由を選んでください", "bad_request");
  const result = await reportSubmission(deps, id, reason, reporter);
  return c.json({ ok: true, duplicate: result.duplicate });
});

api.post("/submissions/:id/like", async (c) => {
  const { deps } = c.var;
  const id = c.req.param("id");
  if (!ULID_RE.test(id)) throw new HttpError(404, "投稿が見つかりません", "not_found");
  const author = await anonHash(c, deps.config.tokenPepper);
  if (!(await hitRateLimit(deps, `like:tok:${author}`, 200, 600))) {
    throw new HttpError(429, "少し時間をおいてからどうぞ", "rate_limited");
  }
  const body = (await c.req.json().catch(() => ({}))) as { like?: boolean };
  return c.json(await setLike(deps, id, author, body.like !== false));
});
