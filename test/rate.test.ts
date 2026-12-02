import { describe, expect, it } from "vitest";
import { anonToken, get, post, setup } from "./helpers";
import type { Env } from "../src/worker/env";

type Ctx = ReturnType<typeof setup>;

async function postJson(ctx: Ctx, path: string, body: object, headers: Record<string, string> = {}) {
  const res = await ctx.app.request(
    path,
    { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", "X-Anon-Token": anonToken(), ...headers } },
    {} as Env,
  );
  return { status: res.status, body: (await res.json()) as any };
}

const report = (ctx: Ctx, id: string, n: number) =>
  postJson(ctx, `/api/submissions/${id}/report`, { reason: "sexual" }, { "X-Anon-Token": anonToken(100 + n) });
const view = (ctx: Ctx, id: string, ip = "203.0.113.9") => postJson(ctx, `/api/submissions/${id}/view`, {}, { "CF-Connecting-IP": ip });
const status = (ctx: Ctx, id: string) => ctx.db.raw.prepare(`SELECT status, view_count FROM submissions WHERE id = ?`).get(id) as any;
const setViews = (ctx: Ctx, id: string, n: number) => ctx.db.run(`UPDATE submissions SET view_count = ? WHERE id = ?`, [n, id]);
const later = (ctx: Ctx, hours: number) => (ctx.clock.now = new Date(ctx.clock.now.getTime() + hours * 3600_000));

describe("閲覧数", () => {
  it("公開中の絵だけ数え、同じIPからの連打は上限で止める", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    expect((await view(ctx, a.body.id!)).body.counted).toBe(true);
    expect(status(ctx, a.body.id!).view_count).toBe(1);
    for (let i = 0; i < 299; i++) await view(ctx, a.body.id!);
    expect((await view(ctx, a.body.id!)).body.counted).toBe(false);
    expect(status(ctx, a.body.id!).view_count).toBe(300);
    // 別のIPは数える
    expect((await view(ctx, a.body.id!, "203.0.113.10")).body.counted).toBe(true);

    await ctx.db.run(`UPDATE submissions SET status = 'hidden' WHERE id = ?`, [a.body.id!]);
    expect((await view(ctx, a.body.id!, "203.0.113.11")).body.counted).toBe(false);
  });
});

describe("通報の割合による自動非表示", () => {
  it("閲覧が少ないうちは最低件数（3件）で非表示になる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    await setViews(ctx, a.body.id!, 10);
    await report(ctx, a.body.id!, 1);
    await report(ctx, a.body.id!, 2);
    expect(status(ctx, a.body.id!).status).toBe("visible");
    await report(ctx, a.body.id!, 3);
    expect(status(ctx, a.body.id!).status).toBe("hidden");
  });

  it("よく見られている絵は、通報の割合が5%に届くまで非表示にしない", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    await setViews(ctx, a.body.id!, 100);
    for (let i = 1; i <= 4; i++) await report(ctx, a.body.id!, i);
    expect(status(ctx, a.body.id!).status).toBe("visible"); // 4 / 100 = 4%
    await report(ctx, a.body.id!, 5);
    expect(status(ctx, a.body.id!).status).toBe("hidden"); // 5 / 100 = 5%
  });

  it("割合・最低件数は変数で変えられる", async () => {
    const ctx = setup({ REPORT_HIDE_THRESHOLD: "2", REPORT_HIDE_RATE: "0.5" });
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    await setViews(ctx, a.body.id!, 4);
    await report(ctx, a.body.id!, 1);
    await report(ctx, a.body.id!, 2);
    expect(status(ctx, a.body.id!).status).toBe("visible"); // 2 / max(4, 20) = 10% < 50%
  });

  it("管理画面に閲覧数と通報の割合を出す", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    await setViews(ctx, a.body.id!, 200);
    await report(ctx, a.body.id!, 1);
    const res = await ctx.app.request("/api/admin/submissions?filter=reported", {}, {} as Env);
    const item = ((await res.json()) as any).items[0];
    expect(item.viewCount).toBe(200);
    expect(item.reportRate).toBeCloseTo(0.005);
  });
});

describe("広告を出してよいか（管理者の確認は不要）", () => {
  it("通報がなければ投稿直後から出し、24時間以内に通報がついたら止める", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.adsAllowed).toBe(true);
    expect((await get(ctx, `/api/r/${a.body.shareToken}`)).body.adsAllowed).toBe(true);
    await setViews(ctx, a.body.id!, 1000);
    await report(ctx, a.body.id!, 1);
    // 割合は低くても、24時間たつまでは止めたまま
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.adsAllowed).toBe(false);
    expect((await get(ctx, `/api/r/${a.body.shareToken}`)).body.adsAllowed).toBe(false);
    later(ctx, 24);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.adsAllowed).toBe(true); // 1 / 1000 = 0.1%
  });

  it("通報の割合が1%以上なら出さない（よく見られている絵は1件では止めない）", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    later(ctx, 25);
    await report(ctx, a.body.id!, 1);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.adsAllowed).toBe(false); // 1 / max(0, 20) = 5%
    await setViews(ctx, a.body.id!, 200);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.adsAllowed).toBe(true); // 1 / 200 = 0.5%
  });

  it("つながりのページは、並んでいる絵がすべて条件を満たすときだけ出す", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.adsAllowed).toBe(true);
    await report(ctx, b.body.id!, 1);
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.adsAllowed).toBe(false);
  });
});

describe("投稿者本人による削除", () => {
  it("投稿したブラウザ（匿名トークン）からだけ削除でき、管理画面から復元できる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(1) });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) });
    const id = b.body.id!;

    // 他人は消せない（存在するかどうかも区別させない）
    expect((await postJson(ctx, `/api/submissions/${id}/delete`, {}, { "X-Anon-Token": anonToken(1) })).status).toBe(404);
    expect(status(ctx, id).status).toBe("visible");

    expect((await postJson(ctx, `/api/submissions/${id}/delete`, {}, { "X-Anon-Token": anonToken(2) })).status).toBe(200);
    expect(status(ctx, id).status).toBe("deleted");
    expect(ctx.storage.objects.has(`s/${id}.webp`)).toBe(false);
    expect((await get(ctx, `/api/s/${id}`)).status).toBe(404);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.childCount).toBe(0);
    // 2回目は見つからない
    expect((await postJson(ctx, `/api/submissions/${id}/delete`, {}, { "X-Anon-Token": anonToken(2) })).status).toBe(404);

    const restore = await ctx.app.request(
      `/api/admin/submissions/${id}/status`,
      { method: "POST", body: JSON.stringify({ status: "visible" }), headers: { "Content-Type": "application/json", "X-Admin-Request": "1" } },
      {} as Env,
    );
    expect(restore.status).toBe(200);
    expect(status(ctx, id).status).toBe("visible");
  });
});
