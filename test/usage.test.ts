import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setup } from "./helpers";
import { checkUsage, reportUsage } from "../src/worker/lib/usage";
import { parseConfig } from "../src/worker/env";

const HOOK = "https://discord.example/api/webhooks/1/abc";
const CF = { NOTIFY_WEBHOOK_URL: HOOK, CF_ACCOUNT_ID: "acc123", CF_ANALYTICS_TOKEN: "tok" };
let sent: string[] = [];
let queried: { date: string; auth: string }[] = [];
let usage = { requests: 0, rowsRead: 0, rowsWritten: 0 };

beforeEach(() => {
  sent = [];
  queried = [];
  usage = { requests: 0, rowsRead: 0, rowsWritten: 0 };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.includes("api.cloudflare.com")) {
      queried.push({ date: body.variables.d, auth: (init.headers as Record<string, string>).Authorization });
      // ほかの Worker の分も合算されることを確かめるため、2行に分けて返す
      return Response.json({
        data: {
          viewer: {
            accounts: [
              {
                w: [{ sum: { requests: usage.requests - 10 } }, { sum: { requests: 10 } }],
                d: [{ sum: { rowsRead: usage.rowsRead, rowsWritten: usage.rowsWritten } }],
              },
            ],
          },
        },
      });
    }
    sent.push(body.content);
    return new Response("ok");
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("使用量の通知", () => {
  it("トークンがなければ何もしない", async () => {
    const ctx = setup({ NOTIFY_WEBHOOK_URL: HOOK });
    usage.requests = 99_000;
    expect(await checkUsage(ctx.deps)).toBeNull();
    expect(queried).toHaveLength(0);
  });

  it("今日（UTC）の使用量が50%・80%を超えたら、段階ごとに1日1回だけ知らせる", async () => {
    const ctx = setup(CF);
    ctx.clock.now = new Date("2026-12-06T20:47:00Z"); // 日本時間では12月7日の朝5時
    usage.requests = 40_000;
    expect(await checkUsage(ctx.deps)).toBeCloseTo(0.4);
    expect(sent).toHaveLength(0);
    expect(queried[0]).toEqual({ date: "2026-12-06", auth: "Bearer tok" });

    usage.requests = 55_000;
    await checkUsage(ctx.deps);
    await checkUsage(ctx.deps);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("50%");
    expect(sent[0]).toContain("55,000 / 100,000");

    // データベースの読み取りが先に80%に届いても知らせる
    usage.rowsRead = 4_100_000;
    await checkUsage(ctx.deps);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain("🚨");
    expect(sent[1]).toContain("WORKERS_PLAN");
    await checkUsage(ctx.deps);
    expect(sent).toHaveLength(2);

    // 次の日（UTC）はまた知らせる
    ctx.clock.now = new Date("2026-12-07T01:47:00Z");
    await checkUsage(ctx.deps);
    expect(sent).toHaveLength(3);
  });

  it("Workers Paid では月の込み分を1日あたりにした目安で見る", async () => {
    const ctx = setup({ ...CF, WORKERS_PLAN: "paid" });
    usage.requests = 150_000;
    expect(await checkUsage(ctx.deps)).toBeLessThan(0.5);
    expect(sent).toHaveLength(0);
  });

  it("毎日、前の日（UTC）の使用量を知らせる", async () => {
    const ctx = setup(CF);
    ctx.clock.now = new Date("2026-12-07T03:17:00Z");
    usage = { requests: 9_227, rowsRead: 517_113, rowsWritten: 1_414 };
    const msg = await reportUsage(ctx.deps);
    expect(queried[0].date).toBe("2026-12-06");
    expect(msg).toContain("12月6日");
    expect(msg).toContain("9,227 / 100,000（9%）");
    expect(msg).toContain("517,113 / 5,000,000（10%）");
    expect(sent).toHaveLength(1);
  });

  it("WORKERS_PLAN=paid なら容量の上限も 10000MB（DB_LIMIT_MB があればそちら）", () => {
    expect(parseConfig({}).dbLimitMb).toBe(500);
    expect(parseConfig({ WORKERS_PLAN: "paid" }).dbLimitMb).toBe(10000);
    expect(parseConfig({ WORKERS_PLAN: "paid", DB_LIMIT_MB: "8000" }).dbLimitMb).toBe(8000);
  });
});
