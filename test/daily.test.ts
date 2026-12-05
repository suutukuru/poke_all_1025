import { afterEach, describe, expect, it, vi } from "vitest";
import { anonToken, get, post, setup } from "./helpers";
import { notifyDaily } from "../src/worker/lib/alerts";
import { addDays, jstDate, resolveDailyDate } from "../src/worker/services/daily";

afterEach(() => vi.unstubAllGlobals());

describe("1日のまとめ", () => {
  it("日本時間の日付で数え、人気の絵（通報のないもの）を並べる", async () => {
    const ctx = setup();
    // 2026-12-01 09:00（日本時間）
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4, anon: anonToken(2) });
    await ctx.db.run(`UPDATE submissions SET like_count = 5 WHERE id = ?`, [b.body.id!]);
    await ctx.db.run(`UPDATE submissions SET report_count = 1 WHERE id = ?`, [c.body.id!]);
    // 日本時間ではもう次の日（12-02 00:30）の投稿
    ctx.clock.now = new Date("2026-12-01T15:30:00Z");
    await post(ctx, { start: 7, pokemonId: 7, anon: anonToken(3) });

    ctx.clock.now = new Date("2026-12-02T03:17:00Z");
    const r = await get(ctx, "/api/daily");
    expect(r.status).toBe(200);
    expect(r.body.date).toBe("2026-12-01");
    expect(r.body.count).toBe(3);
    expect(r.body.people).toBe(2);
    expect(r.body.items.map((s: any) => s.id)).toEqual([b.body.id, a.body.id]); // いいね順・通報のついた絵は入れない
    expect(r.body.next).toBe("2026-12-02");
    expect(r.body.longest.length).toBe(3);

    const next = await get(ctx, "/api/daily?date=2026-12-02");
    expect(next.body.count).toBe(1);
    expect(next.body.next).toBeNull();
  });

  it("未来の日付・古すぎる日付・形の違う日付は見られない", async () => {
    const ctx = setup();
    expect((await get(ctx, "/api/daily?date=2026-12-02")).status).toBe(404);
    expect((await get(ctx, "/api/daily?date=2026-02-30")).status).toBe(404);
    expect((await get(ctx, "/api/daily?date=20261201")).status).toBe(404);
    expect(resolveDailyDate(ctx.deps, "2026-08-01")).toBeNull();
    expect(resolveDailyDate(ctx.deps, "2026-12-01")).toBe("2026-12-01");
    expect(jstDate(new Date("2026-12-01T15:00:00Z"))).toBe("2026-12-02");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("毎日の通知：前の日に投稿があればまとめのリンクを送り、なければ送らない", async () => {
    const ctx = setup({ NOTIFY_WEBHOOK_URL: "https://hooks.example/x", SITE_ORIGIN: "https://pokebaton.example" });
    const sent: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).content);
      return new Response("ok");
    });
    ctx.clock.now = new Date("2026-12-02T03:17:00Z");
    expect(await notifyDaily(ctx.deps)).toBeNull();
    ctx.clock.now = new Date("2026-12-01T00:00:00Z");
    await post(ctx, { start: 25, pokemonId: 25 });
    ctx.clock.now = new Date("2026-12-02T03:17:00Z");
    await notifyDaily(ctx.deps);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("12月1日のまとめ：1枚・1人");
    expect(sent[0]).toContain("https://pokebaton.example/daily/2026-12-01");
  });
});
