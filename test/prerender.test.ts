import { describe, expect, it } from "vitest";
import { post, setup } from "./helpers";
import type { Env } from "../src/worker/env";

// 本番の index.html と同じ形（<div id="root"></div> に本文を入れる）
const assetsEnv = {
  ASSETS: {
    fetch: async () =>
      new Response('<html><head><!--app-head--></head><body><div id="root"></div></body></html>', { headers: { "Content-Type": "text/html" } }),
  },
} as unknown as Env;

async function html(ctx: ReturnType<typeof setup>, path: string) {
  const res = await ctx.app.request(path, {}, assetsEnv);
  return { status: res.status, body: await res.text() };
}

/** #root の中の文字（タグを除く） */
function rootText(body: string) {
  const m = body.match(/<div id="root">([\s\S]*)<\/div>\s*<\/body>/);
  return (m?.[1] ?? "").replace(/<[^>]+>/g, " ");
}

describe("JavaScript なしで読める本文", () => {
  it("遊び方・よくある質問・規約・プライバシーポリシーは、本文を HTML に入れる", async () => {
    const ctx = setup({ CONTACT_EMAIL: "contact@example.com" });
    const about = await html(ctx, "/about");
    expect(about.status).toBe(200);
    expect(rootText(about.body)).toContain("運営者について");
    expect(rootText(about.body)).toContain("株式会社ポケモン");
    expect(about.body).toContain('<a href="/terms#contact">');

    const faq = rootText((await html(ctx, "/faq")).body);
    expect(faq).toContain("Q. お金はかかりますか？");
    expect(faq).toContain("広告が出るのはなぜですか？");

    const terms = (await html(ctx, "/terms")).body;
    expect(terms).toContain('<h2 id="contact">');
    expect(terms).toContain('<a href="mailto:contact@example.com">contact@example.com</a>');
    expect(rootText(terms)).toContain("制定：");

    const privacy = (await html(ctx, "/privacy")).body;
    expect(privacy).toContain('href="https://policies.google.com/technologies/ads?hl=ja"');
    // ヘッダーとフッターも入っている
    expect(privacy).toContain('<header class="header">');
    expect(privacy).toContain('<footer class="footer">');
  });

  it("ホーム・最近の投稿・ポケモン別・絵のページに、絵と説明を入れる。非表示の絵は出さない", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25, nickname: "<b>たろう</b>" });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    expect(b.status).toBe(201);
    const hidden = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await ctx.db.run(`UPDATE submissions SET status = 'hidden' WHERE id = ?`, [hidden.body.id!]);

    const home = (await html(ctx, "/")).body;
    expect(home).toContain(`href="/s/${a.body.id}"`);
    expect(home).toContain(`href="/s/${b.body.id}"`);
    expect(home).not.toContain(`/s/${hidden.body.id}`);
    expect(home).toContain('alt="ピカチュウの絵"');
    // ニックネームはエスケープする
    expect(home).toContain("&lt;b&gt;たろう&lt;/b&gt;");
    expect(home).not.toContain("<b>たろう</b>");

    expect((await html(ctx, "/recent")).body).toContain(`href="/s/${b.body.id}"`);

    const pika = (await html(ctx, "/p/25")).body;
    expect(rootText(pika)).toContain("みんなの「ピカチュウ」");
    expect(pika).toContain(`href="/s/${a.body.id}"`);
    expect(pika).not.toContain(`href="/s/${b.body.id}"`);

    const detail = (await html(ctx, `/s/${b.body.id}`)).body;
    expect(detail).toContain(`href="/s/${a.body.id}"`); // 前の絵へのリンク
    expect(detail).toContain('href="/p/1"');
    expect(detail).toMatch(/<img src="\/img\/s\/[0-9A-Z]{26}\.(webp|png|jpg)" alt="フシギダネの絵"/);

    const dex = (await html(ctx, "/dex")).body;
    expect(dex).toContain('href="/p/25"');
    expect(dex).not.toContain('href="/p/7"'); // 絵のないポケモンは載せない
  });

  it("お絵描き・管理画面・見つからない絵には本文を入れない", async () => {
    const ctx = setup();
    for (const path of ["/free/draw", "/admin", "/s/01ARZ3NDEKTSV4RRFFQ69G5FAV", "/me"]) {
      expect((await html(ctx, path)).body).toContain('<div id="root"></div>');
    }
  });
});
