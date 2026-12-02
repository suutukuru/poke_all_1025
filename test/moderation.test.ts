import { describe, expect, it } from "vitest";
import { anonToken, get, post, setup } from "./helpers";
import type { Env } from "../src/worker/env";

async function report(ctx: ReturnType<typeof setup>, id: string, anon: string, reason = "sexual") {
  const res = await ctx.app.request(
    `/api/submissions/${id}/report`,
    { method: "POST", body: JSON.stringify({ reason }), headers: { "Content-Type": "application/json", "X-Anon-Token": anon } },
    {} as Env,
  );
  return { status: res.status, body: (await res.json()) as any };
}

async function adminReq(ctx: ReturnType<typeof setup>, path: string, init: RequestInit = {}) {
  const res = await ctx.app.request(`/api/admin${path}`, init, {} as Env);
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

describe("通報と自動非表示", () => {
  it("異なる匿名トークンから3件で自動的に hidden になり、画像も公開パスから退避する", async () => {
    const ctx = setup();
    const root = await post(ctx, { start: 25, pokemonId: 25 });
    const child = await post(ctx, { parentToken: root.body.shareToken, pokemonId: 1 });
    const id = child.body.id!;
    expect(ctx.storage.objects.has(`s/${id}.webp`)).toBe(true);

    await report(ctx, id, anonToken(1));
    // 同じ人の重複通報は数えない
    expect((await report(ctx, id, anonToken(1))).body.duplicate).toBe(true);
    await report(ctx, id, anonToken(2));
    expect((await get(ctx, `/api/s/${id}`)).status).toBe(200);
    await report(ctx, id, anonToken(3));

    expect((await get(ctx, `/api/s/${id}`)).status).toBe(404);
    expect((await get(ctx, `/api/r/${child.body.shareToken}`)).status).toBe(404);
    expect(ctx.storage.objects.has(`s/${id}.webp`)).toBe(false);
    expect(ctx.storage.privateObjects.has(`s/${id}.webp`)).toBe(true);
    expect(ctx.storage.privateObjects.has(`o/${id}.jpg`)).toBe(true);
    // 公開側の画像配信でも見えない
    expect((await ctx.app.request(`/img/s/${id}.webp`, {}, {} as any)).status).toBe(404);
    // 親の child_count（visibleな子の数）も減る → 迷子のバトン判定に戻る
    expect((await get(ctx, `/api/s/${root.body.id}`)).body.childCount).toBe(0);
    // 一覧にも出ない
    expect((await get(ctx, "/api/recent")).body.items.map((s: any) => s.id)).not.toContain(id);
  });

  it("閾値は環境変数で変えられる", async () => {
    const ctx = setup({ REPORT_HIDE_THRESHOLD: "1" });
    const s = await post(ctx, { start: 25, pokemonId: 25 });
    await report(ctx, s.body.id!, anonToken(5));
    expect((await get(ctx, `/api/s/${s.body.id}`)).status).toBe(404);
  });

  it("理由が不正なら400", async () => {
    const ctx = setup();
    const s = await post(ctx, { start: 25, pokemonId: 25 });
    expect((await report(ctx, s.body.id!, anonToken(5), "nope")).status).toBe(400);
  });
});

describe("管理API", () => {
  it("開発環境では通報一覧・非表示・復元ができる", async () => {
    const ctx = setup();
    const s = await post(ctx, { start: 4, pokemonId: 4 });
    await report(ctx, s.body.id!, anonToken(7), "official");
    const list = await adminReq(ctx, "/submissions?filter=reported");
    expect(list.body.items[0]).toMatchObject({ id: s.body.id, reportCount: 1, reasons: { official: 1 } });

    const headers = { "Content-Type": "application/json", "X-Admin-Request": "1" };
    await adminReq(ctx, `/submissions/${s.body.id}/status`, { method: "POST", headers, body: JSON.stringify({ status: "deleted" }) });
    expect((await get(ctx, `/api/s/${s.body.id}`)).status).toBe(404);
    expect((await get(ctx, "/api/home")).body.progress.posted).toBe(0);
    // 非表示中でも管理者は画像を見られる
    const img = await ctx.app.request(`/api/admin/image/${s.body.id}`, {}, {} as Env);
    expect(img.status).toBe(200);

    await adminReq(ctx, `/submissions/${s.body.id}/status`, { method: "POST", headers, body: JSON.stringify({ status: "visible" }) });
    expect((await get(ctx, `/api/s/${s.body.id}`)).status).toBe(200);
    expect(ctx.storage.objects.has(`s/${s.body.id}.webp`)).toBe(true);
    expect((await get(ctx, "/api/home")).body.progress.posted).toBe(1);
  });

  it("変更系はカスタムヘッダーがないと拒否（CSRF対策）", async () => {
    const ctx = setup();
    const s = await post(ctx, { start: 25, pokemonId: 25 });
    const res = await adminReq(ctx, `/submissions/${s.body.id}/status`, { method: "POST", body: JSON.stringify({ status: "hidden" }) });
    expect(res.status).toBe(403);
  });

  it("ADMIN_EMAILS にないメールは拒否", async () => {
    const ctx = setup({ ADMIN_EMAILS: "boss@example.com" });
    expect((await adminReq(ctx, "/me", { headers: { "Cf-Access-Authenticated-User-Email": "other@example.com" } })).status).toBe(403);
    expect((await adminReq(ctx, "/me", { headers: { "Cf-Access-Authenticated-User-Email": "Boss@example.com" } })).status).toBe(200);
  });

  it("本番設定（開発でない・Access未設定）ではヘッダーを偽装しても入れない", async () => {
    const ctx = setup({ ENVIRONMENT: "production", ADMIN_EMAILS: "boss@example.com" });
    expect((await adminReq(ctx, "/me", { headers: { "Cf-Access-Authenticated-User-Email": "boss@example.com" } })).status).toBe(403);
  });

  it("NGワードを追加・削除できる", async () => {
    const ctx = setup();
    const headers = { "Content-Type": "application/json", "X-Admin-Request": "1" };
    await adminReq(ctx, "/ngwords", { method: "POST", headers, body: JSON.stringify({ word: "あほ" }) });
    expect((await post(ctx, { start: 25, pokemonId: 25, nickname: "アホ" })).body.code).toBe("ng_word");
    await adminReq(ctx, `/ngwords/${encodeURIComponent("あほ")}`, { method: "DELETE", headers });
    expect((await post(ctx, { start: 25, pokemonId: 25, nickname: "アホ" })).status).toBe(201);
  });
});

describe("ホーム・迷子のバトン・ランキング", () => {
  it("48時間子がつかない投稿が迷子のバトンになり、最後のポケモンは除外", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const last = await post(ctx, { start: 133, pokemonId: 133 });
    const withChild = await post(ctx, { start: 4, pokemonId: 4 });
    await post(ctx, { parentToken: withChild.body.shareToken, pokemonId: 7 });

    expect((await get(ctx, "/api/batons")).body.items).toHaveLength(0);
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 49 * 3600_000);
    const ids = (await get(ctx, "/api/batons")).body.items.map((s: any) => s.id);
    expect(ids).toContain(a.body.id);
    expect(ids).not.toContain(last.body.id);
    expect(ids).not.toContain(withChild.body.id);
  });

  it("進捗・空きお題・系譜ランキング", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await post(ctx, { start: 133, pokemonId: 133 });
    const home = (await get(ctx, "/api/home")).body;
    expect(home.progress).toEqual({ posted: 4, total: 5 });
    expect(home.empty).toEqual([{ id: 7, name: "ゼニガメ" }]);
    expect(home.longest[0].depth).toBe(3);
    expect(home.longest).toHaveLength(2);
    expect(home.firstPokemon).toEqual({ id: 25, name: "ピカチュウ" });
  });

  it("一覧はカーソルでページングできる", async () => {
    const ctx = setup();
    for (let i = 0; i < 5; i++) {
      ctx.clock.now = new Date(ctx.clock.now.getTime() + 1000);
      await post(ctx, { start: 25, pokemonId: 25 });
    }
    const p1 = await get(ctx, "/api/p/25");
    expect(p1.body.count).toBe(5);
    expect(p1.body.startable).toBe(true);
    const all: string[] = [];
    let cursor: string | null = null;
    do {
      const { body } = (await get(ctx, `/api/recent${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`)) as any;
      all.push(...body.items.map((s: any) => s.id));
      cursor = body.nextCursor;
      if (!cursor) break;
    } while (true);
    expect(new Set(all).size).toBe(5);
  });
});

describe("メンテナンスモード", () => {
  it("MAINTENANCE_MODE=true で API もページも 503", async () => {
    const ctx = setup({ MAINTENANCE_MODE: "true" });
    const api = await ctx.app.request("/api/home", {}, {} as Env);
    expect(api.status).toBe(503);
    const page = await ctx.app.request("/r/whatever", {}, {} as Env);
    expect(page.status).toBe(503);
    const html = await page.text();
    expect(html).toContain("メンテナンス");
    expect(html).toContain("株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは一切関係ありません");
  });
});

describe("管理パスワード", () => {
  const PW = "correct-horse-battery-staple-123";
  it("正しいパスワードなら本番設定でも入れる。違えば403", async () => {
    const ctx = setup({ ENVIRONMENT: "production", ADMIN_PASSWORD: PW });
    expect((await adminReq(ctx, "/me", { headers: { Authorization: `Bearer ${PW}` } })).status).toBe(200);
    expect((await adminReq(ctx, "/me", { headers: { Authorization: "Bearer wrong-password-wrong-password" } })).status).toBe(403);
    expect((await adminReq(ctx, "/me")).status).toBe(403);
  });
  it("短すぎるパスワードは設定しても無効", async () => {
    const ctx = setup({ ENVIRONMENT: "production", ADMIN_PASSWORD: "short-pw-15char" });
    expect((await adminReq(ctx, "/me", { headers: { Authorization: "Bearer short-pw-15char" } })).status).toBe(403);
  });
});

describe("お題CSVのアップロード（管理画面）", () => {
  it("CSVを読み込むと件数が変わり、不正なCSVは400", async () => {
    const ctx = setup();
    const headers = { "Content-Type": "text/csv", "X-Admin-Request": "1" };
    const ok = await adminReq(ctx, "/pokemons/import", { method: "POST", headers, body: "order,dex,name,generation\n1,25,ピカチュウ,1\n2,149,カイリュー,1\n" });
    expect(ok.body).toEqual({ ok: true, count: 2 });
    expect((await adminReq(ctx, "/pokemons")).body).toMatchObject({ total: 2, active: 2, first: "ピカチュウ" });
    const bad = await adminReq(ctx, "/pokemons/import", { method: "POST", headers, body: "order,dex,name,generation\n1,25,ピカチュウ,1\n1,149,カイリュー,1\n" });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatch(/重複/);
  });
});

describe("いいね", () => {
  async function like(ctx: ReturnType<typeof setup>, id: string, anon: string, like = true) {
    const res = await ctx.app.request(
      `/api/submissions/${id}/like`,
      { method: "POST", body: JSON.stringify({ like }), headers: { "Content-Type": "application/json", "X-Anon-Token": anon } },
      {} as Env,
    );
    return { status: res.status, body: (await res.json()) as any };
  }
  it("1人1回まで数え、外すと減る。一覧・詳細に件数が出る", async () => {
    const ctx = setup();
    const s = await post(ctx, { start: 25, pokemonId: 25 });
    const id = s.body.id!;
    expect((await like(ctx, id, anonToken(1))).body).toEqual({ liked: true, likeCount: 1 });
    expect((await like(ctx, id, anonToken(1))).body).toEqual({ liked: true, likeCount: 1 }); // 二重には数えない
    expect((await like(ctx, id, anonToken(2))).body).toEqual({ liked: true, likeCount: 2 });
    expect((await like(ctx, id, anonToken(1), false)).body).toEqual({ liked: false, likeCount: 1 });
    expect((await like(ctx, id, anonToken(1), false)).body.likeCount).toBe(1);
    expect((await get(ctx, `/api/s/${id}`)).body.likeCount).toBe(1);
    expect((await get(ctx, "/api/recent")).body.items[0]).toMatchObject({ likeCount: 1, nextName: "フシギダネ" });
  });
  it("非表示の投稿にはいいねできない", async () => {
    const ctx = setup({ REPORT_HIDE_THRESHOLD: "1" });
    const s = await post(ctx, { start: 25, pokemonId: 25 });
    await report(ctx, s.body.id!, anonToken(9));
    expect((await like(ctx, s.body.id!, anonToken(1))).status).toBe(404);
  });
});

describe("注目のリレー（ホームの一番上）", () => {
  it("いちばん伸びているリレーと、いちばん多くの人が関わっているリレーを返す", async () => {
    const ctx = setup();
    // リレーA：1人で4匹（いちばん長い）
    let a = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(1) });
    const aRoot = a.body.id;
    for (const pid of [1, 4, 7]) a = await post(ctx, { parentToken: a.body.shareToken, pokemonId: pid, anon: anonToken(1) });
    // リレーB：3人で3匹（人数がいちばん多い）
    let b = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(2) });
    const bRoot = b.body.id;
    b = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 1, anon: anonToken(3) });
    b = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4, anon: anonToken(4) });
    const f = (await get(ctx, "/api/home")).body.featured;
    expect(f.longest).toMatchObject({ rootId: aRoot, length: 4, people: 1, tip: { id: a.body.id } });
    expect(f.mostPeople).toMatchObject({ rootId: bRoot, length: 3, people: 3, tip: { id: b.body.id } });
  });

  it("同じ人が何枚描いても1人として数える", async () => {
    const ctx = setup();
    let a = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(1) });
    a = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(1) });
    a = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 4, anon: anonToken(2) });
    expect((await get(ctx, "/api/home")).body.featured.mostPeople.people).toBe(2);
  });
});
