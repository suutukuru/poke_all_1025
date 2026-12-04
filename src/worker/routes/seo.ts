// 検索エンジン・広告向けのファイル：robots.txt / sitemap.xml / ads.txt
import { Hono, type Context } from "hono";
import type { AppEnv } from "../app";
import type { AppConfig } from "../env";
import { edgeCached, escapeHtml } from "../lib/http";

export const seo = new Hono<AppEnv>();

/** サイトマップ1ファイルあたりの絵の件数（上限は5万件だが、D1の読み取り量を抑えるため小さめ） */
export const SITEMAP_ART_PER_FILE = 10_000;
const SITEMAP_TTL = 3600;
/** 中身のある固定ページ（お絵描き・投稿完了・管理画面などは載せない） */
export const STATIC_PATHS = ["/", "/about", "/faq", "/streamers", "/dex", "/recent", "/batons", "/terms", "/privacy"];

/** 正規のURLの起点。SITE_ORIGIN（独自ドメイン）があればそれ、なければアクセスされたURL */
export function siteOrigin(config: AppConfig, requestUrl: string) {
  return config.siteOrigin || new URL(requestUrl).origin;
}

function xml(c: Context, body: string) {
  return c.body(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, 200, { "Content-Type": "application/xml; charset=utf-8" });
}

function urlEntry(loc: string, lastmod?: string) {
  return `<url><loc>${escapeHtml(loc)}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ""}</url>`;
}

seo.get("/robots.txt", (c) => {
  const origin = siteOrigin(c.var.deps.config, c.req.url);
  // /api/ は塞がない：画面は /api から中身を読むので、塞ぐと検索エンジンや広告のクローラーが中身を見られない
  const body = ["User-agent: *", "Disallow: /admin", "Disallow: /api/admin", "", `Sitemap: ${origin}/sitemap.xml`, ""].join("\n");
  return c.text(body, 200, { "Cache-Control": `public, max-age=${SITEMAP_TTL}` });
});

/** AdSense の ads.txt。ADSENSE_CLIENT（ca-pub-…）から作る。ADS_TXT があればそれをそのまま返す */
seo.get("/ads.txt", (c) => {
  const { adsTxt, adsenseClient } = c.var.deps.config;
  let body = adsTxt.replace(/\\n/g, "\n").trim();
  if (!body) {
    const pub = adsenseClient.replace(/^ca-/, "");
    if (!/^pub-\d+$/.test(pub)) return c.text("", 404);
    body = `google.com, ${pub}, DIRECT, f08c47fec0942fa0`;
  }
  return c.text(body + "\n", 200, { "Cache-Control": `public, max-age=${SITEMAP_TTL}` });
});

seo.get("/sitemap.xml", (c) =>
  edgeCached(c, SITEMAP_TTL, async () => {
    const origin = siteOrigin(c.var.deps.config, c.req.url);
    const row = await c.var.deps.db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM submissions WHERE status = 'visible'`);
    const files = Math.ceil((row?.n ?? 0) / SITEMAP_ART_PER_FILE);
    const locs = [`${origin}/sitemap-pages.xml`];
    for (let i = 1; i <= files; i++) locs.push(`${origin}/sitemap-art-${i}.xml`);
    return xml(
      c,
      `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs.map((l) => `<sitemap><loc>${escapeHtml(l)}</loc></sitemap>`).join("\n")}\n</sitemapindex>`,
    );
  }),
);

seo.get("/sitemap-pages.xml", (c) =>
  edgeCached(c, SITEMAP_TTL, async () => {
    const origin = siteOrigin(c.var.deps.config, c.req.url);
    // 絵が1枚もないポケモンのページは中身が薄いので載せない
    const pokemons = await c.var.deps.db.all<{ id: number }>(
      `SELECT p.id FROM pokemons p JOIN pokemon_stats st ON st.pokemon_id = p.id WHERE st.visible_count > 0 ORDER BY p.id`,
    );
    const urls = [...STATIC_PATHS.map((p) => urlEntry(origin + p)), ...pokemons.map((p) => urlEntry(`${origin}/p/${p.id}`))];
    return xml(c, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`);
  }),
);

seo.get("/:file{sitemap-art-[0-9]+\\.xml}", (c) =>
  edgeCached(c, SITEMAP_TTL, async () => {
    const n = Number(c.req.param("file").match(/\d+/)![0]);
    if (n < 1) return c.notFound();
    const origin = siteOrigin(c.var.deps.config, c.req.url);
    const rows = await c.var.deps.db.all<{ id: string; created_at: string }>(
      `SELECT id, created_at FROM submissions WHERE status = 'visible' ORDER BY created_at, id LIMIT ? OFFSET ?`,
      [SITEMAP_ART_PER_FILE, (n - 1) * SITEMAP_ART_PER_FILE],
    );
    if (rows.length === 0) return c.notFound();
    const urls = rows.map((r) => urlEntry(`${origin}/s/${r.id}`, r.created_at));
    return xml(c, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`);
  }),
);
