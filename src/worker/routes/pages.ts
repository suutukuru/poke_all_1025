// HTML（SPA）の配信。OGPメタタグと公開設定を index.html に差し込む。画像の配信もここ
import { Hono, type Context } from "hono";
import type { AppEnv } from "../app";
import type { AppConfig } from "../env";
import { isFreeTheme, regionOf } from "../../shared/themes";
import { getLineage, getPokemon, getSubmissionById, getSubmissionByToken, imageUrl, ogpKey, resolveReplacement } from "../services/relay";
import { IMAGE_BROWSER_TTL, IMAGE_EDGE_TTL } from "../adapters/storage";
import { dayRange, resolveDailyDate } from "../services/daily";
import { edgeCached, escapeHtml, scriptJson } from "../lib/http";
import { SHARE_TOKEN_RE, ULID_RE } from "../lib/ids";
import { STATIC_PATHS, siteOrigin } from "./seo";
import { DISCLAIMER, X_ACCOUNT } from "../../shared/constants";
import type { PublicConfig } from "../../shared/types";
import { t } from "../../shared/i18n";
import { getCatalog, getPokemonCounts } from "../lib/catalog";
import type { Db } from "../adapters/db";
import { aboutBody, artGrid, detailBody, dexLinks, faqBody, homeBody, legalBody, listBody, pokemonBody, shell, type PrerenderArt } from "../lib/prerender";

export const pages = new Hono<AppEnv>();

const IMAGE_PATH_RE = /^(s|o)\/[0-9A-HJKMNP-TV-Z]{26}\.(webp|png|jpg)$/;

pages.get("/img/*", (c) =>
  edgeCached(
    c,
    IMAGE_EDGE_TTL,
    async () => {
    const key = c.req.path.slice("/img/".length);
    if (!IMAGE_PATH_RE.test(key)) return c.notFound();
    const obj = await c.var.deps.storage.get(key);
    if (!obj) return c.notFound();
    return new Response(obj.body, {
      headers: { "Content-Type": obj.contentType, "X-Content-Type-Options": "nosniff" },
    });
    },
    IMAGE_BROWSER_TTL,
  ),
);

/** 既定の共有カード画像（scripts/gen-brand-images.cjs で作る。公式素材は不使用） */
const DEFAULT_OGP = "/og.jpg?v=3"; // 画像を差し替えたら v を上げる（X などが古い画像を読み直すように）
/**
 * 絵ごとの共有カードのURLにつける版。カードのデザインを変えて管理画面で作り直したら上げる
 * （X やブラウザが古いカードを覚えていても、URLが変われば読み直す）
 */
const OGP_CARD_VERSION = 2;
const ogpUrl = (config: AppConfig, id: string) => `${imageUrl(config, ogpKey(id))}?v=${OGP_CARD_VERSION}`;

interface Meta {
  title: string;
  description: string;
  image?: string;
  noindex?: boolean;
  /** 検索エンジンに伝える正規のパス（重複や末尾スラッシュ違いをまとめる） */
  canonical?: string;
  /** #root に最初から入れておく本文の HTML（JavaScript を動かさなくても読める中身。lib/prerender.ts） */
  body?: string;
}

/** 最近の公開中の絵（通報のないもの）。pokemonId を渡すとそのポケモンだけ */
async function recentArt(db: Db, config: AppConfig, limit: number, pokemonId?: number): Promise<PrerenderArt[]> {
  const rows = await db.all<{ id: string; image_key: string; nickname: string | null; name: string }>(
    `SELECT s.id, s.image_key, s.nickname, p.name FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id
     WHERE s.status = 'visible' AND s.report_count = 0${pokemonId !== undefined ? " AND s.pokemon_id = ?" : ""}
     ORDER BY s.created_at DESC LIMIT ?`,
    pokemonId !== undefined ? [pokemonId, limit] : [limit],
  );
  return rows.map((r) => ({ id: r.id, imageUrl: imageUrl(config, r.image_key), pokemonName: r.name, nickname: r.nickname }));
}

function absolute(origin: string, url: string) {
  return url.startsWith("http") ? url : origin + url;
}

async function metaFor(c: Context<AppEnv>, path: string): Promise<Meta> {
  const { config, db } = c.var.deps;
  const site = config.siteName;
  const base: Meta = {
    title: `${site} — ${t("site.tagline")}`,
    description: t("site.description", { site }),
  };
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/r\/([^/]+)\/?$/)) && SHARE_TOKEN_RE.test(m[1])) {
    // 非表示になった絵の共有リンクは、穴埋めされていれば代わりの絵のカードを出す
    const row = await getSubmissionByToken(db, m[1]);
    const s = row ? await resolveReplacement(db, row) : null;
    if (!s) return { ...base, noindex: true };
    const next = s.next_id !== null ? { name: s.next_name! } : isFreeTheme(s.theme) ? { name: t("meta.free") } : null;
    return {
      title: `${next ? t("meta.nextTitle", { name: s.pokemon_name, next: next.name }) : t("meta.goalTitle", { name: s.pokemon_name })} — ${site}`,
      description: next ? t("meta.shareDescNext", { name: s.pokemon_name, next: next.name }) : t("meta.shareDescGoal", { name: s.pokemon_name }),
      image: ogpUrl(config, s.id),
      noindex: true,
    };
  }
  if ((m = path.match(/^\/s\/([^/]+)\/?$/)) && ULID_RE.test(m[1])) {
    const s = await getSubmissionById(db, m[1]);
    if (!s || s.status !== "visible") return { ...base, noindex: true };
    const next = s.next_id !== null ? { name: s.next_name! } : isFreeTheme(s.theme) ? { name: t("meta.free") } : null;
    const description = t("meta.detailDesc", {
      by: s.nickname ? t("meta.byNickname", { nickname: s.nickname }) : "",
      name: s.pokemon_name,
      after: next ? t("meta.detailNext", { next: next.name }) : t("meta.detailGoal"),
    });
    const parent = s.parent_id
      ? await db.first<{ id: string; name: string }>(
          `SELECT s.id, p.name FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id WHERE s.id = ? AND s.status = 'visible'`,
          [s.parent_id],
        )
      : null;
    return {
      title: `${next ? t("meta.nextTitle", { name: s.pokemon_name, next: next.name }) : t("meta.goalTitle", { name: s.pokemon_name })} — ${site}`,
      description,
      image: ogpUrl(config, s.id),
      canonical: `/s/${s.id}`,
      body: detailBody({
        title: t("detailPage.title", { name: s.pokemon_name, depth: s.depth }),
        description,
        imageUrl: imageUrl(config, s.image_key),
        pokemonId: s.pokemon_id,
        pokemonName: s.pokemon_name,
        nickname: s.nickname,
        createdAt: s.created_at,
        parent,
      }),
    };
  }
  if ((m = path.match(/^\/s\/([^/]+)\/fill\/?$/)) && ULID_RE.test(m[1])) {
    // 穴埋めの呼びかけを共有したときのカード（前の絵の画像を出す）
    const h = await db.first<{ depth: number; name: string; parent_id: string | null; parent_visible: number | null }>(
      `SELECT s.depth, p.name, s.parent_id, (SELECT par.status = 'visible' FROM submissions par WHERE par.id = s.parent_id) AS parent_visible
       FROM submissions s JOIN pokemons p ON p.id = s.pokemon_id
       WHERE s.id = ? AND s.status = 'deleted' AND s.replaced_by IS NULL`,
      [m[1]],
    );
    if (!h) return { ...base, noindex: true };
    return {
      title: `${t("meta.holeTitle", { depth: h.depth, name: h.name })} — ${site}`,
      description: t("meta.holeDesc", { depth: h.depth, name: h.name }),
      image: h.parent_id && h.parent_visible ? ogpUrl(config, h.parent_id) : undefined,
      noindex: true,
    };
  }
  if ((m = path.match(/^\/s\/([^/]+)\/chain\/?$/)) && ULID_RE.test(m[1])) {
    // 一本道を大きく見るページ：どこから始まった何匹のバトンかと、先頭の絵のカード
    const lineage = await getLineage(c.var.deps, m[1]);
    if (!lineage) return { ...base, noindex: true };
    const items = lineage.items;
    const first = items[0].pokemon.name;
    const last = items[items.length - 1];
    const n = items.length;
    const goal = !lineage.lastHasNext;
    const vars = { first, last: last.pokemon.name, n, theme: lineage.theme.name };
    return {
      title: `${t(goal ? "meta.chainTitleGoal" : "meta.chainTitle", vars)} — ${site}`,
      description: t(goal ? "meta.chainDescGoal" : "meta.chainDesc", vars),
      image: last.hidden ? undefined : ogpUrl(config, last.id),
      // 同じバトンのどの絵からも開けるので、検索には出さない
      noindex: true,
    };
  }
  if ((m = path.match(/^\/p\/(\d+)\/?$/))) {
    const p = await getPokemon(db, Number(m[1]));
    if (p) {
      const st = await db.first<{ visible_count: number }>(`SELECT visible_count FROM pokemon_stats WHERE pokemon_id = ?`, [p.id]);
      const n = st?.visible_count ?? 0;
      const region = regionOf(p.id);
      // カードには、そのポケモンでいちばん「いいね」の多い絵（通報のない公開中の絵）
      const top =
        n > 0
          ? await db.first<{ id: string }>(
              `SELECT id FROM submissions WHERE pokemon_id = ? AND status = 'visible' AND report_count = 0
               ORDER BY like_count DESC, created_at ASC LIMIT 1`,
              [p.id],
            )
          : null;
      return {
        image: top ? ogpUrl(config, top.id) : undefined,
        title: `${t("meta.pokemonTitle", { name: p.name, count: n > 0 ? t("meta.pokemonCount", { n }) : "" })} — ${site}`,
        description: t("meta.pokemonDesc", {
          no: String(p.id).padStart(4, "0"),
          name: p.name,
          region: region ? t("meta.pokemonRegion", { region: region.name }) : "",
          count: n > 0 ? t("meta.pokemonCountDesc", { n }) : "",
        }),
        // 絵のないページは中身が薄いので検索に出さない
        noindex: n === 0,
        canonical: `/p/${p.id}`,
        body: pokemonBody({ name: p.name, region: region?.name ?? null, count: n, items: n > 0 ? await recentArt(db, config, 24, p.id) : [] }),
      };
    }
  }
  if ((m = path.match(/^\/daily(?:\/(\d{4}-\d{2}-\d{2}))?\/?$/))) {
    const date = resolveDailyDate(c.var.deps, m[1]);
    if (!date) return { ...base, noindex: true };
    const [, mo, d] = date.split("-").map(Number);
    // カードには、その日いちばん「いいね」の多い絵（まとめ画像と同じ選び方の1枚目）
    const [from, to] = dayRange(date);
    const top = await db.first<{ id: string }>(
      `SELECT id FROM submissions WHERE status = 'visible' AND report_count = 0 AND created_at >= ? AND created_at < ?
       ORDER BY like_count DESC, view_count DESC, created_at ASC LIMIT 1`,
      [from, to],
    );
    return {
      image: top ? ogpUrl(config, top.id) : undefined,
      title: `${t("daily.title", { m: mo, d })} — ${site}`,
      description: t("meta.dailyDesc", { m: mo, d, site }),
      noindex: true,
    };
  }
  if (/^\/(admin|me)|\/done\/?$|\/draw\/?$|\/fill\/?$/.test(path)) return { ...base, noindex: true };
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const prSite = { siteName: site, contactEmail: config.contactEmail };
  if (normalized === "/about") {
    return {
      title: `${t("meta.aboutTitle")} — ${site}`,
      description: t("meta.aboutDesc", { site }),
      canonical: normalized,
      body: aboutBody(prSite),
    };
  }
  if (normalized === "/faq") {
    return {
      title: `${t("faq.title")} — ${site}`,
      description: t("meta.faqDesc", { site }),
      canonical: normalized,
      body: faqBody(),
    };
  }
  if (normalized === "/terms" || normalized === "/privacy") {
    const doc = normalized === "/terms" ? "terms" : "privacy";
    return {
      title: `${t(`${doc}.title`)} — ${site}`,
      description: t(doc === "terms" ? "meta.termsDesc" : "meta.privacyDesc", { site }),
      canonical: normalized,
      body: legalBody(prSite, doc),
    };
  }
  if (normalized === "/") {
    return { ...base, canonical: "/", body: homeBody(prSite, await recentArt(db, config, 12)) };
  }
  if (normalized === "/recent") {
    return {
      title: `${t("homePage.recent")} — ${site}`,
      description: t("meta.recentDesc", { site }),
      canonical: normalized,
      body: listBody(t("homePage.recent"), t("meta.recentDesc", { site }), artGrid(await recentArt(db, config, 24))),
    };
  }
  if (normalized === "/dex") {
    // お題データと枚数はキャッシュから読む（D1 の読み取りはほぼ増えない）
    const [catalog, counts] = await Promise.all([getCatalog(db), getPokemonCounts(db)]);
    const entries = catalog.pokemons.filter((x) => (counts.get(x.id) ?? 0) > 0).map((x) => ({ id: x.id, name: x.name, count: counts.get(x.id)! }));
    return {
      title: `${t("nav.dex")} — ${site}`,
      description: t("meta.dexDesc"),
      canonical: normalized,
      body: listBody(t("nav.dex"), t("meta.dexDesc"), dexLinks(entries)),
    };
  }
  const listPages: Record<string, { title: string; description: string }> = {
    "/batons": { title: t("nav.batons"), description: t("meta.batonsDesc") },
  };
  const lp = listPages[normalized];
  if (lp) {
    return {
      title: `${lp.title} — ${site}`,
      description: lp.description,
      canonical: normalized,
      body: listBody(lp.title, lp.description, `<p><a href="/recent">${escapeHtml(t("homePage.recent"))}</a> ・ <a href="/about">${escapeHtml(t("about.title"))}</a></p>`),
    };
  }
  if (STATIC_PATHS.includes(normalized)) return { ...base, canonical: normalized };
  return base;
}

export function publicConfig(config: AppConfig): PublicConfig {
  return {
    siteName: config.siteName,
    turnstileSiteKey: config.turnstileSiteKey,
    adsEnabled: config.adsEnabled,
    adsPreview: config.adsPreview,
    adsenseClient: config.adsenseClient,
    adsenseSlot: config.adsenseSlot,
    adsenseSlots: config.adsenseSlots,
    contactEmail: config.contactEmail,
    maintenance: config.maintenance,
    allowEmptyStart: config.allowEmptyStart,
    siteOrigin: config.siteOrigin,
  };
}

function renderHead(meta: Meta, origin: string, url: string, config: AppConfig) {
  const title = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${d}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtml(config.siteName)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical ? origin + meta.canonical : url)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:site" content="@${X_ACCOUNT}">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${d}">`,
  ];
  // 絵のないページ（ポケモン別・遊び方など）も、既定の共有カードを出す
  const image = meta.image ?? DEFAULT_OGP;
  {
    const img = escapeHtml(absolute(origin, image));
    tags.push(
      `<meta property="og:image" content="${img}">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta name="twitter:image" content="${img}">`,
    );
  }
  if (meta.canonical === "/") {
    // サイト名と読み（カタカナ）を検索エンジンに伝える。検索結果のサイト名にも使われる
    const site = { "@context": "https://schema.org", "@type": "WebSite", name: config.siteName, alternateName: [t("site.reading"), config.siteName.replace(/\s+/g, "")], url: origin + "/" };
    tags.push(`<script type="application/ld+json">${scriptJson(site)}</script>`);
  }
  if (meta.noindex) tags.push(`<meta name="robots" content="noindex">`);
  else if (meta.canonical) tags.push(`<link rel="canonical" href="${escapeHtml(origin + meta.canonical)}">`);
  // AdSense のサイト確認用（広告を出す前の審査でも使う）
  if (/^ca-pub-\d+$/.test(config.adsenseClient)) tags.push(`<meta name="google-adsense-account" content="${config.adsenseClient}">`);
  tags.push(`<script>window.__APP_CONFIG__=${scriptJson(publicConfig(config))}</script>`);
  if (config.webAnalyticsToken) {
    // Cloudflare Web Analytics（Cookie を使わないアクセス解析。画面の切り替えも数える）
    tags.push(
      `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="${escapeHtml(JSON.stringify({ token: config.webAnalyticsToken, spa: true }))}"></script>`,
    );
  }
  return tags.join("\n    ");
}

pages.get("*", async (c) => {
  const res = await c.env.ASSETS.fetch(c.req.raw);
  if (!(res.headers.get("Content-Type") ?? "").includes("text/html")) return res;
  const url = new URL(c.req.url);
  const origin = siteOrigin(c.var.deps.config, c.req.url);
  const meta = await metaFor(c, url.pathname);
  let html = (await res.text()).replace("<!--app-head-->", renderHead(meta, origin, origin + url.pathname, c.var.deps.config));
  if (meta.body && res.status === 200) {
    const { siteName, contactEmail } = c.var.deps.config;
    html = html.replace('<div id="root"></div>', `<div id="root">${shell({ siteName, contactEmail }, meta.body)}</div>`);
  }
  return new Response(html, {
    status: res.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
});

export function maintenancePage(siteName: string, contactEmail: string) {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(t("maintenance.title"))} — ${escapeHtml(siteName)}</title>
<style>body{font-family:system-ui,sans-serif;background:#fffbea;color:#333;margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;text-align:center}h1{font-size:1.4rem}footer{margin-top:48px;font-size:.75rem;color:#777;max-width:560px}</style></head>
<body><h1>${escapeHtml(t("maintenance.heading"))}</h1><p>${escapeHtml(t("maintenance.body"))}</p>${contactEmail ? `<p>${escapeHtml(t("maintenance.contact", { email: contactEmail }))}</p>` : ""}<footer>${escapeHtml(DISCLAIMER)}</footer></body></html>`;
}
