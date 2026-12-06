import { afterEach, describe, expect, it, vi } from "vitest";
import { anonToken, post, setup } from "./helpers";
import { parseConfig, type Env } from "../src/worker/env";

const assetsEnv = {
  ASSETS: {
    fetch: async () => new Response("<html><head><!--app-head--></head><body></body></html>", { headers: { "Content-Type": "text/html" } }),
  },
} as unknown as Env;

afterEach(() => vi.unstubAllGlobals());

describe("公開前の設定", () => {
  it("ADSENSE_SLOTS を枠ごとのIDに分け、SITE_ORIGIN と一緒に画面へ渡す", async () => {
    const cfg = parseConfig({ ADSENSE_SLOTS: "home=111, detail : 222\ndraw_top=333, bad=abc, X=1" });
    expect(cfg.adsenseSlots).toEqual({ home: "111", detail: "222", draw_top: "333" });

    const ctx = setup({ ADSENSE_SLOTS: "home=111", SITE_ORIGIN: "https://relay.example" });
    const html = await (await ctx.app.request("http://relay.example/", {}, assetsEnv)).text();
    expect(html).toContain(`"adsenseSlots":{"home":"111"}`);
    expect(html).toContain(`"siteOrigin":"https://relay.example"`);
  });

  it("ADSENSE_CLIENT があれば AdSense のサイト確認用 meta を入れる", async () => {
    expect(await (await setup().app.request("/", {}, assetsEnv)).text()).not.toContain("google-adsense-account");
    const html = await (await setup({ ADSENSE_CLIENT: "ca-pub-123" }).app.request("/", {}, assetsEnv)).text();
    expect(html).toContain(`<meta name="google-adsense-account" content="ca-pub-123">`);
  });

  it("WEB_ANALYTICS_TOKEN があればアクセス解析のスクリプトを入れる", async () => {
    expect(await (await setup().app.request("/", {}, assetsEnv)).text()).not.toContain("cloudflareinsights");
    const html = await (await setup({ WEB_ANALYTICS_TOKEN: "abc123" }).app.request("/", {}, assetsEnv)).text();
    expect(html).toContain(`src="https://static.cloudflareinsights.com/beacon.min.js"`);
    expect(html).toContain(`data-cf-beacon="{&quot;token&quot;:&quot;abc123&quot;,&quot;spa&quot;:true}"`);
  });

  it("通報と自動非表示を Webhook で知らせる（重複した通報は知らせない）", async () => {
    const sent: any[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      sent.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("ok");
    });
    const ctx = setup({ NOTIFY_WEBHOOK_URL: "https://hooks.example/abc", SITE_ORIGIN: "https://relay.example" });
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const report = (n: number) =>
      ctx.app.request(
        `/api/submissions/${a.body.id}/report`,
        { method: "POST", body: JSON.stringify({ reason: "sexual" }), headers: { "Content-Type": "application/json", "X-Anon-Token": anonToken(n) } },
        {} as Env,
      );
    await report(1);
    await report(1);
    await report(2);
    await report(3);
    await new Promise((r) => setTimeout(r, 10));
    expect(sent).toHaveLength(3);
    expect(sent[0].url).toBe("https://hooks.example/abc");
    expect(sent[0].body.content).toContain("🚩 通報がありました：「ピカチュウ」");
    expect(sent[0].body.content).toContain(`https://relay.example/s/${a.body.id}`);
    expect(sent[0].body.text).toBe(sent[0].body.content);
    expect(sent[2].body.content).toContain("🚫 自動で非表示にしました");
  });
});
