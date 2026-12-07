import { describe, expect, it } from "vitest";
import { post, setup } from "./helpers";
import type { Env } from "../src/worker/env";

const assetsEnv = {
  ASSETS: {
    fetch: async () => new Response("<html><head><!--app-head--></head><body></body></html>", { headers: { "Content-Type": "text/html" } }),
  },
} as unknown as Env;

async function text(ctx: ReturnType<typeof setup>, path: string, env: Env = {} as Env) {
  const res = await ctx.app.request(path, {}, env);
  return { status: res.status, headers: res.headers, body: await res.text() };
}

describe("robots.txt / ads.txt", () => {
  it("robots.txt はサイトマップを案内し、画面が読む /api は塞がない", async () => {
    const ctx = setup();
    const r = await text(ctx, "http://localhost/robots.txt");
    expect(r.status).toBe(200);
    expect(r.body).toContain("Sitemap: http://localhost/sitemap.xml");
    expect(r.body).toContain("Disallow: /admin");
    expect(r.body).not.toMatch(/Disallow: \/api\/\n/);
  });

  it("SITE_ORIGIN があればサイトマップのURLはそのドメインになる", async () => {
    const ctx = setup({ SITE_ORIGIN: "https://relay.example/" });
    expect((await text(ctx, "http://localhost/robots.txt")).body).toContain("Sitemap: https://relay.example/sitemap.xml");
  });

  it("ads.txt は ADSENSE_CLIENT から作り、未設定なら 404", async () => {
    expect((await text(setup(), "/ads.txt")).status).toBe(404);
    const r = await text(setup({ ADSENSE_CLIENT: "ca-pub-1234567890" }), "/ads.txt");
    expect(r.status).toBe(200);
    expect(r.body).toBe("google.com, pub-1234567890, DIRECT, f08c47fec0942fa0\n");
    const custom = await text(setup({ ADS_TXT: "a.com, 1, DIRECT\\nb.com, 2, RESELLER" }), "/ads.txt");
    expect(custom.body).toBe("a.com, 1, DIRECT\nb.com, 2, RESELLER\n");
  });
});

describe("サイトマップ", () => {
  it("絵のあるポケモンと公開中の絵だけを載せる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    await ctx.db.run(`UPDATE submissions SET status = 'hidden' WHERE id = ?`, [b.body.id!]);

    const index = await text(ctx, "http://localhost/sitemap.xml");
    expect(index.headers.get("Content-Type")).toContain("application/xml");
    expect(index.body).toContain("<loc>http://localhost/sitemap-pages.xml</loc>");
    expect(index.body).toContain("<loc>http://localhost/sitemap-art-1.xml</loc>");
    expect(index.body).not.toContain("sitemap-art-2.xml");

    const pages = (await text(ctx, "http://localhost/sitemap-pages.xml")).body;
    expect(pages).toContain("<loc>http://localhost/</loc>");
    expect(pages).toContain("<loc>http://localhost/p/25</loc>");
    expect(pages).not.toContain("/p/4<"); // 絵のないポケモンは載せない

    const art = (await text(ctx, "http://localhost/sitemap-art-1.xml")).body;
    expect(art).toContain(`<loc>http://localhost/s/${a.body.id}</loc><lastmod>2026-12-01</lastmod>`);
    expect(art).not.toContain(b.body.id!);
    expect((await text(ctx, "/sitemap-art-2.xml")).status).toBe(404);
  });
});

describe("サイト名の読み", () => {
  it("トップページだけに、読み（ポケバトン）を別名にした WebSite の構造化データを入れる", async () => {
    const ctx = setup();
    const top = (await text(ctx, "http://localhost/", assetsEnv)).body;
    expect(top).toContain(`<meta name="description" content="POKE BATON（ポケバトン）は、`);
    const ld = JSON.parse(top.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]);
    expect(ld).toMatchObject({ "@type": "WebSite", name: "POKE BATON", alternateName: ["ポケバトン", "POKEBATON"], url: "http://localhost/" });
    expect((await text(ctx, "http://localhost/about", assetsEnv)).body).not.toContain("application/ld+json");
  });
});

describe("ページごとの共有カード", () => {
  it("一本道・ポケモン別・毎日のまとめは絵のカード、一覧のページは専用のタイトルと説明を出す", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const chain = (await text(ctx, `http://localhost/s/${a.body.id}/chain`, assetsEnv)).body;
    expect(chain).toContain("「ピカチュウ」から始まった1匹のバトン — POKE BATON");
    expect(chain).toMatch(new RegExp(`og:image" content="[^"]*/img/o/${a.body.id}\\.jpg\\?v=`));
    expect(chain).toContain(`content="noindex"`);

    const p = (await text(ctx, "http://localhost/p/25", assetsEnv)).body;
    expect(p).toMatch(new RegExp(`og:image" content="[^"]*/img/o/${a.body.id}\\.jpg`));
    // 絵のないポケモンは既定の画像
    expect((await text(ctx, "http://localhost/p/4", assetsEnv)).body).toContain("/og.jpg");

    const daily = (await text(ctx, `http://localhost/daily/${ctx.clock.now.toISOString().slice(0, 10)}`, assetsEnv)).body;
    expect(daily).toContain("og:image");

    const dex = (await text(ctx, "http://localhost/dex", assetsEnv)).body;
    expect(dex).toContain("<title>ずかん — POKE BATON</title>");
    expect(dex).toContain("1025匹のポケモンを図鑑番号順に");
    expect((await text(ctx, "http://localhost/terms", assetsEnv)).body).toContain("<title>利用規約 — POKE BATON</title>");
  });
});

describe("正規URLと転送", () => {
  it("詳細・ポケモン別・固定ページに canonical を付け、noindex のページには付けない", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    expect((await text(ctx, `http://localhost/s/${a.body.id}/`, assetsEnv)).body).toContain(
      `<link rel="canonical" href="http://localhost/s/${a.body.id}">`,
    );
    expect((await text(ctx, "http://localhost/p/25", assetsEnv)).body).toContain(`<link rel="canonical" href="http://localhost/p/25">`);
    expect((await text(ctx, "http://localhost/dex/", assetsEnv)).body).toContain(`<link rel="canonical" href="http://localhost/dex">`);
    expect((await text(ctx, "http://localhost/about", assetsEnv)).body).toContain(`<link rel="canonical" href="http://localhost/about">`);
    // 絵のないポケモンのページは検索に出さない
    const empty = (await text(ctx, "http://localhost/p/4", assetsEnv)).body;
    expect(empty).toContain(`content="noindex"`);
    expect(empty).not.toContain("canonical");
    const share = (await text(ctx, `http://localhost/r/${a.body.shareToken}`, assetsEnv)).body;
    expect(share).toContain(`content="noindex"`);
    expect(share).not.toContain("canonical");
  });

  it("SITE_ORIGIN と違うホストのページは 301 で転送し、API は転送しない", async () => {
    const ctx = setup({ ENVIRONMENT: "production", SITE_ORIGIN: "https://relay.example" });
    const res = await ctx.app.request("https://x.workers.dev/p/25?a=1", {}, {} as Env);
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://relay.example/p/25?a=1");
    expect((await ctx.app.request("https://x.workers.dev/api/home", {}, {} as Env)).status).toBe(200);
    expect((await ctx.app.request("https://relay.example/robots.txt", {}, {} as Env)).status).toBe(200);
  });

  it("API の JSON には X-Robots-Tag: noindex を付ける", async () => {
    const ctx = setup();
    const res = await ctx.app.request("/api/home", {}, {} as Env);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
  });
});

describe("画像の配信と容量", () => {
  it("画像はブラウザに長く、エッジには短く覚えさせる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const res = await ctx.app.request(`/img/s/${a.body.id}.webp`, {}, {} as Env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=604800, s-maxage=600");
  });

  it("管理画面で画像の保存容量と上限を返す", async () => {
    const ctx = setup({ DB_LIMIT_MB: "10000" });
    await post(ctx, { start: 25, pokemonId: 25 });
    const res = await ctx.app.request("/api/admin/storage", {}, {} as Env);
    const body = (await res.json()) as any;
    expect(body.backend).toBe("d1");
    expect(body.imageCount).toBe(2);
    expect(body.imageBytes).toBeGreaterThan(0);
    expect(body.limitBytes).toBe(10000 * 1024 * 1024);
    expect(body.submissions).toBe(1);
  });
});

describe("穴埋めの呼びかけページ", () => {
  it("削除された絵の穴埋めページは、前の絵の画像と呼びかけのタイトルを出す", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await ctx.db.run(`UPDATE submissions SET status = 'deleted' WHERE id = ?`, [b.body.id!]);
    const r = await text(ctx, `http://localhost/s/${b.body.id}/fill`, assetsEnv);
    expect(r.body).toContain("2匹目の「フシギダネ」を描いてくれる人を探しています");
    expect(r.body).toContain(`o/${a.body.id}.jpg`);
    expect(r.body).toContain("noindex");

    // 確認中（通報で非表示）の絵は呼びかけない
    await ctx.db.run(`UPDATE submissions SET status = 'hidden' WHERE id = ?`, [b.body.id!]);
    const hidden = await text(ctx, `http://localhost/s/${b.body.id}/fill`, assetsEnv);
    expect(hidden.body).not.toContain("探しています");
  });
});

describe("SITE_ORIGIN の書き方", () => {
  it("https:// を付け忘れたり、最後に / や空白があっても読める", () => {
    for (const v of ["pokebaton.com", "https://pokebaton.com/", " https://pokebaton.com ", "pokebaton.com/"]) {
      expect(setup({ SITE_ORIGIN: v }).config.siteOrigin).toBe("https://pokebaton.com");
    }
    expect(setup({ SITE_ORIGIN: "" }).config.siteOrigin).toBe("");
    expect(setup({ SITE_ORIGIN: "http://localhost:8787" }).config.siteOrigin).toBe("http://localhost:8787");
  });
});
