import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anonToken, post, setup } from "./helpers";
import { checkStorage } from "../src/worker/lib/alerts";
import type { Env } from "../src/worker/env";

const HOOK = "https://discord.example/api/webhooks/1/abc";
let sent: string[] = [];

beforeEach(() => {
  sent = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)).content);
    return new Response("ok");
  });
});
afterEach(() => vi.unstubAllGlobals());

const later = (ctx: ReturnType<typeof setup>, sec: number) => (ctx.clock.now = new Date(ctx.clock.now.getTime() + sec * 1000));
/** 毎回別のリレーを始める（同じ絵の続きにしないので、お題の検証に影響しない） */
const start = (ctx: ReturnType<typeof setup>, o: { anon?: string; ip?: string } = {}) => post(ctx, { start: 25, pokemonId: 25, ...o });

describe("投稿の安全装置", () => {
  it("同じブラウザからは1時間に上限まで。1時間たてばまた投稿できる", async () => {
    const ctx = setup({ POST_LIMIT_PER_BROWSER: "3", NOTIFY_WEBHOOK_URL: HOOK });
    for (let i = 0; i < 3; i++) expect((await start(ctx)).status).toBe(201);
    const r = await start(ctx);
    expect(r.status).toBe(429);
    expect(r.body.code).toBe("post_limit");
    expect((await start(ctx)).status).toBe(429);
    // 別のブラウザは描ける
    expect((await start(ctx, { anon: anonToken(2) })).status).toBe(201);
    // 通知は上限に達した最初の1回だけ
    expect(sent.filter((m) => m.includes("同じブラウザ"))).toHaveLength(1);
    later(ctx, 3600);
    expect((await start(ctx)).status).toBe(201);
  });

  it("同じIPの上限は、別々のブラウザでも合わせて数える", async () => {
    const ctx = setup({ POST_LIMIT_PER_IP: "4" });
    for (let i = 0; i < 4; i++) expect((await start(ctx, { anon: anonToken(i + 1) })).status).toBe(201);
    expect((await start(ctx, { anon: anonToken(9) })).status).toBe(429);
    expect((await start(ctx, { anon: anonToken(9), ip: "198.51.100.7" })).status).toBe(201);
  });

  it("サイト全体の1日の上限を超えたら受付を止め、日本時間の0時に戻る。閲覧は続く", async () => {
    const ctx = setup({ POST_LIMIT_DAILY: "2", NOTIFY_WEBHOOK_URL: HOOK });
    ctx.clock.now = new Date("2026-12-01T14:00:00Z"); // 日本時間 23:00
    expect((await start(ctx, { anon: anonToken(1) })).status).toBe(201);
    expect((await start(ctx, { anon: anonToken(2) })).status).toBe(201);
    const r = await start(ctx, { anon: anonToken(3) });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe("daily_limit");
    expect(sent.some((m) => m.includes("サイト全体で今日"))).toBe(true);
    expect((await ctx.app.request("/api/home", {}, {} as Env)).status).toBe(200);
    later(ctx, 3600); // 日本時間 0:00
    expect((await start(ctx, { anon: anonToken(3) })).status).toBe(201);
  });

  it("個人の上限で断った投稿は、サイト全体の枚数に数えない", async () => {
    const ctx = setup({ POST_LIMIT_PER_BROWSER: "1", POST_LIMIT_DAILY: "2" });
    expect((await start(ctx)).status).toBe(201);
    for (let i = 0; i < 5; i++) expect((await start(ctx)).status).toBe(429);
    expect((await start(ctx, { anon: anonToken(2) })).status).toBe(201);
  });

  it("既定の上限：ブラウザ60枚・IP300枚・1日10000枚。0で無効", async () => {
    const ctx = setup();
    expect([ctx.config.postLimitPerBrowser, ctx.config.postLimitPerIp, ctx.config.postLimitDaily]).toEqual([60, 300, 10000]);
    const off = setup({ POST_LIMIT_PER_BROWSER: "0" });
    expect(off.config.postLimitPerBrowser).toBe(0);
    for (let i = 0; i < 3; i++) expect((await start(off)).status).toBe(201);
  });
});

describe("運営者への自動通知", () => {
  it("サーバーエラーを知らせ、10分間は続けて送らない", async () => {
    const ctx = setup({ NOTIFY_WEBHOOK_URL: HOOK });
    const a = await start(ctx);
    ctx.storage.get = async () => {
      throw new Error("こわれた");
    };
    const boom = () => ctx.app.request(`/img/s/${a.body.id}.webp`, {}, {} as Env);
    for (let i = 0; i < 3; i++) expect((await boom()).status).toBe(500);
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(`GET /img/s/${a.body.id}.webp`);
    expect(sent[0]).toContain("こわれた");
    later(ctx, 600);
    await boom();
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toHaveLength(2);
  });

  it("想定内のエラー（404 など）は知らせない", async () => {
    const ctx = setup({ NOTIFY_WEBHOOK_URL: HOOK });
    expect((await ctx.app.request("/api/s/01JZZZZZZZZZZZZZZZZZZZZZZZ", {}, {} as Env)).status).toBe(404);
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toHaveLength(0);
  });

  it("画像の容量が上限の8割を超えたら知らせる", async () => {
    const ctx = setup({ NOTIFY_WEBHOOK_URL: HOOK, DB_LIMIT_MB: "1" });
    await ctx.storage.put("a", new ArrayBuffer(700 * 1024), "image/webp");
    expect(await checkStorage(ctx.deps)).toBeLessThan(0.8);
    expect(sent).toHaveLength(0);
    await ctx.storage.put("b", new ArrayBuffer(200 * 1024), "image/webp");
    expect(await checkStorage(ctx.deps)).toBeGreaterThan(0.8);
    expect(sent[0]).toContain("上限に近づいています");
  });
});

describe("ボット対策", () => {
  it("判定に失敗したら、画面が確認欄を出し直せるようサイトキーを返す", async () => {
    const ctx = setup({ TURNSTILE_SITE_KEY: "0x4AAAA-test" });
    ctx.turnstile.ok = false;
    const r = await start(ctx);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe("turnstile_failed");
    expect((r.body as any).siteKey).toBe("0x4AAAA-test");
  });
});

describe("データベースの書き出し中", () => {
  it("バックアップの書き出し中は、サーバーエラーとして通知せず 503 で「少し待って」と返す", async () => {
    const ctx = setup({ NOTIFY_WEBHOOK_URL: HOOK });
    const orig = ctx.db.all.bind(ctx.db);
    ctx.db.all = async () => {
      throw new Error("D1_ERROR: Currently processing a long-running export.");
    };
    const res = await ctx.app.request("/api/recent", {}, {} as Env);
    expect(res.status).toBe(503);
    expect(res.headers.get("Retry-After")).toBe("60");
    expect(((await res.json()) as { code: string }).code).toBe("db_busy");
    expect(sent).toHaveLength(0);
    ctx.db.all = orig;
  });
});
