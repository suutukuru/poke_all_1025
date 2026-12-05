import { describe, expect, it } from "vitest";
import { anonToken, fakeJpeg, fakePng, fakeWebp, get, post, setup } from "./helpers";
import { setStatus } from "../src/worker/services/relay";

describe("開始投稿（parent_id = NULL）", () => {
  it("1匹目（order=1）からは何度でも始められる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    expect(a.status).toBe(201);
    const b = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(2) });
    expect(b.status).toBe(201);
    const row = ctx.db.raw.prepare("SELECT parent_id, root_id, depth FROM submissions WHERE id = ?").get(a.body.id!) as any;
    expect(row).toEqual({ parent_id: null, root_id: a.body.id, depth: 1 });
  });

  it("投稿0件のポケモンからは始められるが、投稿があるとリンク経由のみ", async () => {
    const ctx = setup();
    expect((await get(ctx, "/api/start/4")).body.allowed).toBe(true);
    expect((await post(ctx, { start: 4, pokemonId: 4 })).status).toBe(201);
    expect((await get(ctx, "/api/start/4")).body.allowed).toBe(false);
    const again = await post(ctx, { start: 4, pokemonId: 4, anon: anonToken(2) });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("not_startable");
  });

  it("唯一の投稿が非表示になったら、また空きお題に戻る", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 4, pokemonId: 4 });
    await setStatus(ctx.deps, a.body.id!, "hidden");
    expect((await get(ctx, "/api/start/4")).body.allowed).toBe(true);
  });

  it("既定（ALLOW_EMPTY_START なし）では1匹目からしか始められず、ホームの空きお題も出ない", async () => {
    const ctx = setup({ ALLOW_EMPTY_START: "false" });
    expect((await post(ctx, { start: 25, pokemonId: 25 })).status).toBe(201);
    const res = await post(ctx, { start: 4, pokemonId: 4 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("not_startable");
    const start = await get(ctx, "/api/start/4");
    expect(start.body.allowed).toBe(false);
    expect(start.body.reason).toContain("ピカチュウ");
    expect((await get(ctx, "/api/home")).body.empty).toEqual([]);
    expect((await get(ctx, "/api/p/4")).body.startable).toBe(false);
    expect((await get(ctx, "/api/p/25")).body.startable).toBe(true);
  });

  it("start と pokemon_id が食い違うと拒否", async () => {
    const ctx = setup();
    expect((await post(ctx, { start: 25, pokemonId: 1 })).status).toBe(400);
  });
});

describe("子投稿のお題検証", () => {
  it("親の order + 1 のポケモンだけ許可し、root_id / depth / child_count を正しく設定する", async () => {
    const ctx = setup();
    const root = await post(ctx, { start: 25, pokemonId: 25 });
    const wrong = await post(ctx, { parentToken: root.body.shareToken, pokemonId: 4 });
    expect(wrong.status).toBe(409);
    expect(wrong.body.code).toBe("wrong_pokemon");

    const child = await post(ctx, { parentToken: root.body.shareToken, pokemonId: 1 });
    expect(child.status).toBe(201);
    const grand = await post(ctx, { parentToken: child.body.shareToken, pokemonId: 4 });
    expect(grand.status).toBe(201);
    const row = ctx.db.raw.prepare("SELECT parent_id, root_id, depth FROM submissions WHERE id = ?").get(grand.body.id!) as any;
    expect(row).toEqual({ parent_id: child.body.id, root_id: root.body.id, depth: 3 });
    const parent = ctx.db.raw.prepare("SELECT child_count FROM submissions WHERE id = ?").get(root.body.id!) as any;
    expect(parent.child_count).toBe(1);
  });

  it("同じリンクから何人でも投稿でき、別々の子になる", async () => {
    const ctx = setup();
    const root = await post(ctx, { start: 25, pokemonId: 25 });
    for (let i = 0; i < 3; i++) {
      expect((await post(ctx, { parentToken: root.body.shareToken, pokemonId: 1, anon: anonToken(10 + i) })).status).toBe(201);
    }
    const detail = await get(ctx, `/api/s/${root.body.id}`);
    expect(detail.body.children).toHaveLength(3);
    expect(detail.body.childCount).toBe(3);
  });

  it("最後のポケモンの次はない", async () => {
    const ctx = setup();
    const last = await post(ctx, { start: 133, pokemonId: 133 });
    const res = await post(ctx, { parentToken: last.body.shareToken, pokemonId: 25 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("chain_end");
    expect((await get(ctx, `/api/r/${last.body.shareToken}`)).body.hasNext).toBe(false);
  });

  it("is_active = 0 のポケモンは飛ばす", async () => {
    const ctx = setup();
    ctx.db.raw.exec("UPDATE pokemons SET is_active = 0 WHERE id = 1");
    const root = await post(ctx, { start: 25, pokemonId: 25 });
    expect((await get(ctx, `/api/r/${root.body.shareToken}/next`)).body.pokemon).toEqual({ id: 4, name: "ヒトカゲ" });
    expect((await post(ctx, { parentToken: root.body.shareToken, pokemonId: 4 })).status).toBe(201);
  });

  it("親が hidden / deleted ならリンクは無効。描いている途中に消された場合は、消された絵の後ろにつながる", async () => {
    const ctx = setup();
    for (const status of ["hidden", "deleted"] as const) {
      const root = await post(ctx, { start: 25, pokemonId: 25, anon: anonToken(status === "hidden" ? 1 : 2) });
      await setStatus(ctx.deps, root.body.id!, status);
      expect((await get(ctx, `/api/r/${root.body.shareToken}`)).status).toBe(404);
      expect((await get(ctx, `/api/r/${root.body.shareToken}/next`)).status).toBe(404);
      expect((await get(ctx, `/api/s/${root.body.id}`)).status).toBe(404);
      // 描き始めたあとに消された：描いた絵は捨てずにつなぐ
      const res = await post(ctx, { parentToken: root.body.shareToken, pokemonId: 1 });
      expect(res.status).toBe(201);
      expect(res.body.parentRemoved).toBe(true);
      const lineage = (await get(ctx, `/api/s/${res.body.id}/lineage`)).body;
      expect(lineage.items.map((it: any) => [it.hidden, it.removed ?? null, it.fillable ?? null])).toEqual([
        // 削除なら穴として埋められる。確認中は埋められない
        [true, status, status === "deleted"],
        [false, null, null],
      ]);
    }
  });

  it("存在しないトークンは404", async () => {
    const ctx = setup();
    expect((await post(ctx, { parentToken: "doesNotExist123", pokemonId: 1 })).status).toBe(404);
  });
});

describe("次のお題", () => {
  it("リンク着地・詳細で次のポケモンがわかり、/next はさらに次も返す", async () => {
    const ctx = setup();
    const root = await post(ctx, { start: 25, pokemonId: 25 });
    const landing = await get(ctx, `/api/r/${root.body.shareToken}`);
    expect(landing.body.next).toEqual({ id: 1, name: "フシギダネ" });
    expect((await get(ctx, `/api/s/${root.body.id}`)).body.next).toEqual({ id: 1, name: "フシギダネ" });
    const next = await get(ctx, `/api/r/${root.body.shareToken}/next`);
    expect(next.body).toEqual({
      theme: { slug: "allstars", name: "オールスターズ1025" },
      free: false,
      pokemon: { id: 1, name: "フシギダネ" },
      depth: 2,
      fromMemory: false,
      following: { id: 4, name: "ヒトカゲ" },
    });
    expect((await get(ctx, "/api/start/25")).body.following).toEqual({ id: 1, name: "フシギダネ" });
  });

  it("枝（子）は古い順に並ぶ", async () => {
    const ctx = setup();
    const root = await post(ctx, { start: 25, pokemonId: 25 });
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      ctx.clock.now = new Date(ctx.clock.now.getTime() + 1000);
      ids.push((await post(ctx, { parentToken: root.body.shareToken, pokemonId: 1, anon: anonToken(20 + i) })).body.id!);
    }
    expect((await get(ctx, `/api/s/${root.body.id}`)).body.children.map((c: any) => c.id)).toEqual(ids);
  });

  it("全ポケモン一覧は図鑑番号順で、お題順を含まない", async () => {
    const ctx = setup();
    const dex = await get(ctx, "/api/dex");
    expect(dex.body.map((p: any) => p.id)).toEqual([1, 4, 7, 25, 133]);
    expect(Object.keys(dex.body[0]).sort()).toEqual(["count", "generation", "id", "name"]);
  });
});

describe("画像の検証", () => {
  it("WebP と PNG の 512x512 を受け付ける", async () => {
    const ctx = setup();
    expect((await post(ctx, { start: 25, pokemonId: 25, image: fakePng(512, 512) })).status).toBe(201);
    expect((await post(ctx, { start: 25, pokemonId: 25, image: fakeWebp(512, 512) })).status).toBe(201);
    expect([...ctx.storage.objects.keys()].some((k) => k.endsWith(".png") && k.startsWith("s/"))).toBe(true);
  });

  it("寸法違い・形式違い・サイズ超過は400", async () => {
    const ctx = setup();
    const cases = [
      fakeWebp(500, 512),
      fakePng(512, 511),
      new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
      fakeWebp(512, 512, 300 * 1024 + 2),
    ];
    for (const image of cases) {
      const res = await post(ctx, { start: 25, pokemonId: 25, image, anon: anonToken(Math.floor(Math.random() * 9999)) });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("bad_image");
    }
  });

  it("RIFF のサイズが実データと合わない WebP は拒否", async () => {
    const ctx = setup();
    const img = fakeWebp(512, 512);
    new DataView(img.buffer).setUint32(4, 9999, true);
    expect((await post(ctx, { start: 25, pokemonId: 25, image: img })).body.code).toBe("bad_image");
  });

  it("OGP画像は 1200x630 の JPEG のみ", async () => {
    const ctx = setup();
    expect((await post(ctx, { start: 25, pokemonId: 25, ogp: fakeJpeg(1200, 600) })).body.code).toBe("bad_ogp");
    expect((await post(ctx, { start: 25, pokemonId: 25, ogp: fakePng(1200, 630) })).body.code).toBe("bad_ogp");
    expect((await post(ctx, { start: 25, pokemonId: 25, ogp: fakeWebp(1200, 630) })).body.code).toBe("bad_ogp");
  });
});

describe("連続投稿・Turnstile・匿名トークン", () => {
  it("連続投稿は制限しない（同じ匿名トークン・同じIPで30件続けても通る）", async () => {
    const ctx = setup();
    for (let i = 0; i < 30; i++) {
      expect((await post(ctx, { start: 25, pokemonId: 25 })).status).toBe(201);
    }
  });

  it("Turnstile に失敗したら403", async () => {
    const ctx = setup();
    ctx.turnstile.ok = false;
    expect((await post(ctx, { start: 25, pokemonId: 25 })).status).toBe(403);
  });

  it("匿名トークンがなければ400、DBにはハッシュだけ保存", async () => {
    const ctx = setup();
    expect((await post(ctx, { start: 25, pokemonId: 25, anon: "short" })).status).toBe(400);
    const ok = await post(ctx, { start: 25, pokemonId: 25 });
    const row = ctx.db.raw.prepare("SELECT author_token_hash FROM submissions WHERE id = ?").get(ok.body.id!) as any;
    expect(row.author_token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.author_token_hash).not.toContain(anonToken());
  });
});

describe("ニックネーム", () => {
  it("NGワードは表記ゆれ込みで弾く", async () => {
    const ctx = setup();
    ctx.db.raw.exec("INSERT INTO ng_words (word, created_at) VALUES ('ばか', 'x')");
    for (const nickname of ["バカ", "ﾊﾞｶ太郎", "ば か"]) {
      const res = await post(ctx, { start: 25, pokemonId: 25, nickname, anon: anonToken(nickname.length + 50) });
      expect(res.body.code).toBe("ng_word");
    }
  });

  it("URL・長すぎる名前は弾き、普通の名前は通す", async () => {
    const ctx = setup();
    expect((await post(ctx, { start: 25, pokemonId: 25, nickname: "https://spam.example" })).body.code).toBe("bad_nickname");
    expect((await post(ctx, { start: 25, pokemonId: 25, nickname: "あ".repeat(17) })).body.code).toBe("bad_nickname");
    const ok = await post(ctx, { start: 25, pokemonId: 25, nickname: "  ピカ好き  " });
    expect(ok.status).toBe(201);
    expect((await get(ctx, `/api/s/${ok.body.id}`)).body.nickname).toBe("ピカ好き");
  });
});

describe("つながり（系譜）", () => {
  it("最初の絵から、この絵を通って、いちばん先まで続く枝の最後までを順に返す", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const b2 = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) }); // 別の枝
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    const d = await post(ctx, { parentToken: c.body.shareToken, pokemonId: 7 });

    const fromB = (await get(ctx, `/api/s/${b.body.id}/lineage`)).body;
    expect(fromB.items.map((i: any) => i.id)).toEqual([a.body.id, b.body.id, c.body.id, d.body.id]);
    expect(fromB.currentIndex).toBe(1);
    expect(fromB.items.map((i: any) => i.pokemon.name)).toEqual(["ピカチュウ", "フシギダネ", "ヒトカゲ", "ゼニガメ"]);
    expect(fromB.lastHasNext).toBe(true);
    expect(fromB.theme.name).toBe("オールスターズ1025");

    // 別の枝から見ると、その枝までのつながり
    const fromB2 = (await get(ctx, `/api/s/${b2.body.id}/lineage`)).body;
    expect(fromB2.items.map((i: any) => i.id)).toEqual([a.body.id, b2.body.id]);

    // 最初の絵から見ると、いちばん長い枝をたどる
    const fromA = (await get(ctx, `/api/s/${a.body.id}/lineage`)).body;
    expect(fromA.items).toHaveLength(4);
    expect(fromA.currentIndex).toBe(0);
  });

  it("途中の絵が非表示なら画像を出さず、一本道はその先まで表示して、そこを穴埋めできる印を付ける", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await setStatus(ctx.deps, b.body.id!, "hidden");
    const fromC = (await get(ctx, `/api/s/${c.body.id}/lineage`)).body;
    // 通報で確認中の絵は「確認中」の印だけで、代わりに描くことはできない
    expect(fromC.items[1]).toEqual({ id: b.body.id, hidden: true, removed: "hidden", pokemon: { id: 1, name: "フシギダネ" }, depth: 2, fillable: false });
    expect(fromC.items[1].imageUrl).toBeUndefined();
    const fromA = (await get(ctx, `/api/s/${a.body.id}/lineage`)).body;
    expect(fromA.items.map((it: any) => it.id)).toEqual([a.body.id, b.body.id, c.body.id]);
    expect((await get(ctx, `/api/s/${b.body.id}/lineage`)).status).toBe(404);
    // 削除されたら穴埋めできる
    await setStatus(ctx.deps, b.body.id!, "deleted");
    const after = (await get(ctx, `/api/s/${c.body.id}/lineage`)).body;
    expect(after.items[1]).toMatchObject({ hidden: true, removed: "deleted", fillable: true });
  });

  it("確認中の絵は代わりに描けない（運営が戻すことがあるため）", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await setStatus(ctx.deps, b.body.id!, "hidden");
    expect((await get(ctx, "/api/holes")).body.items).toEqual([]);
    const res = await post(ctx, { fill: b.body.id, pokemonId: 1, anon: anonToken(3) });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("under_review");
  });

  it("先端の絵が消されたら、つながりと枝の一覧には出さず、その前の絵が先端になる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    // 先端から2枚続けて消す
    await setStatus(ctx.deps, c.body.id!, "deleted");
    await setStatus(ctx.deps, b.body.id!, "hidden");
    const fromA = (await get(ctx, `/api/s/${a.body.id}/lineage`)).body;
    expect(fromA.items.map((it: any) => it.id)).toEqual([a.body.id]);
    expect(fromA.lastHasNext).toBe(true);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.children).toEqual([]);
    // 続きのない絵として、迷子のバトンに戻る
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 7 * 86400_000);
    expect((await get(ctx, "/api/batons")).body.items.map((s: any) => s.id)).toContain(a.body.id);

    // 戻すと、元どおり先端に出る
    await setStatus(ctx.deps, b.body.id!, "visible");
    await setStatus(ctx.deps, c.body.id!, "visible");
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.items.map((it: any) => it.id)).toEqual([a.body.id, b.body.id, c.body.id]);
    expect((await get(ctx, "/api/batons")).body.items.map((s: any) => s.id)).not.toContain(a.body.id);
  });

  it("長い枝の先端が消されたら、一本道は公開中の絵がある別の枝をたどる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    const b2 = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) });
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.items.map((it: any) => it.id)).toEqual([a.body.id, b.body.id, c.body.id]);
    await setStatus(ctx.deps, c.body.id!, "deleted");
    await setStatus(ctx.deps, b.body.id!, "deleted");
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.items.map((it: any) => it.id)).toEqual([a.body.id, b2.body.id]);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.children.map((x: any) => x.id)).toEqual([b2.body.id]);
  });

  it("途中が穴の枝：穴は印つきで残り、前の絵は迷子のバトンに入らない。穴の先の先端が消えたら穴も消える", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await setStatus(ctx.deps, b.body.id!, "deleted");
    ctx.clock.now = new Date(ctx.clock.now.getTime() + 7 * 86400_000);
    expect((await get(ctx, "/api/batons")).body.items.map((s: any) => s.id)).toEqual([c.body.id]);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.children).toEqual([
      expect.objectContaining({ id: b.body.id, hidden: true, removed: "deleted", fillable: true }),
    ]);
    expect((await get(ctx, "/api/holes")).body.items.map((h: any) => h.id)).toEqual([b.body.id]);

    // 穴の先の絵も消されたら、穴ではなくなり、a が先端に戻る
    await setStatus(ctx.deps, c.body.id!, "deleted");
    expect((await get(ctx, "/api/holes")).body.items).toEqual([]);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.children).toEqual([]);
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.items.map((it: any) => it.id)).toEqual([a.body.id]);
    expect((await get(ctx, "/api/batons")).body.items.map((s: any) => s.id)).toContain(a.body.id);
  });

  it("穴埋めの途中に元の絵が戻されたら、前の絵の続きのふつうの枝として投稿される", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    await setStatus(ctx.deps, b.body.id!, "deleted");
    await setStatus(ctx.deps, b.body.id!, "visible");
    const f = await post(ctx, { fill: b.body.id, pokemonId: 1, anon: anonToken(5) });
    expect(f.status).toBe(201);
    expect(f.body.filled).toBe(false);
    expect((await get(ctx, `/api/s/${a.body.id}`)).body.children.map((x: any) => x.id).sort()).toEqual([b.body.id, f.body.id].sort());
  });

  it("穴埋めの途中に前の絵まで消されたら、埋めた絵はつながり、前の絵が新しい穴になる", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    const d = await post(ctx, { parentToken: c.body.shareToken, pokemonId: 7 });
    await setStatus(ctx.deps, c.body.id!, "deleted");
    await setStatus(ctx.deps, b.body.id!, "deleted");
    const f = await post(ctx, { fill: c.body.id, pokemonId: 4, anon: anonToken(5) });
    expect(f.status).toBe(201);
    expect(f.body.filled).toBe(true);
    expect(f.body.parentRemoved).toBe(true);
    const lineage = (await get(ctx, `/api/s/${a.body.id}/lineage`)).body;
    expect(lineage.items.map((it: any) => [it.id, it.hidden])).toEqual([
      [a.body.id, false],
      [b.body.id, true],
      [f.body.id, false],
      [d.body.id, false],
    ]);
    expect(lineage.items[1].fillable).toBe(true);
  });
});

describe("うろ覚えモード", () => {
  it("from_memory=1 で投稿すると fromMemory が付き、なしなら付かない", async () => {
    const ctx = setup();
    const form = (extra: Record<string, string>) => {
      const f = new FormData();
      f.set("start_pokemon_id", "25");
      f.set("pokemon_id", "25");
      for (const [k, v] of Object.entries(extra)) f.set(k, v);
      return f;
    };
    const { fakeWebp, fakeJpeg } = await import("./helpers");
    const send = async (extra: Record<string, string>) => {
      const f = form(extra);
      f.set("image", new Blob([fakeWebp(512, 512)]), "a.webp");
      f.set("ogp", new Blob([fakeJpeg(1200, 630)]), "o.jpg");
      const res = await ctx.app.request("/api/submissions", { method: "POST", body: f, headers: { "X-Anon-Token": anonToken() } }, {} as any);
      return ((await res.json()) as any).id as string;
    };
    const a = await send({ from_memory: "1" });
    const b = await send({});
    expect((await get(ctx, `/api/s/${a}`)).body.fromMemory).toBe(true);
    expect((await get(ctx, `/api/s/${b}`)).body.fromMemory).toBe(false);
  });

  it("うろ覚えはリレー単位：続きは親を引き継ぎ、続きの人は変えられない", async () => {
    const ctx = setup();
    const { fakeWebp, fakeJpeg } = await import("./helpers");
    const send = async (fields: Record<string, string>) => {
      const f = new FormData();
      for (const [k, v] of Object.entries(fields)) f.set(k, v);
      f.set("image", new Blob([fakeWebp(512, 512)]), "a.webp");
      f.set("ogp", new Blob([fakeJpeg(1200, 630)]), "o.jpg");
      const res = await ctx.app.request("/api/submissions", { method: "POST", body: f, headers: { "X-Anon-Token": anonToken() } }, {} as any);
      return (await res.json()) as any;
    };
    const memRoot = await send({ start_pokemon_id: "25", pokemon_id: "25", from_memory: "1" });
    const memChild = await send({ parent_token: memRoot.shareToken, pokemon_id: "1" }); // チェックなしで続けても引き継ぐ
    expect((await get(ctx, `/api/s/${memChild.id}`)).body.fromMemory).toBe(true);
    expect((await get(ctx, `/api/r/${memChild.shareToken}/next`)).body.fromMemory).toBe(true);

    const normalRoot = await send({ start_pokemon_id: "25", pokemon_id: "25" });
    const normalChild = await send({ parent_token: normalRoot.shareToken, pokemon_id: "1", from_memory: "1" }); // 続きの人は変えられない
    expect((await get(ctx, `/api/s/${normalChild.id}`)).body.fromMemory).toBe(false);
  });
});
