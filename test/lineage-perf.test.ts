import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anonToken, get, post, setup, setupDb } from "./helpers";
import { deepestDescendant, setStatus } from "../src/worker/services/relay";

type Node = { id: string; parent: string | null; depth: number; status: string };

/** 決まった乱数（テストを毎回同じにする） */
function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

function descendants(nodes: Node[], id: string): Node[] {
  const out: Node[] = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const n of nodes) if (n.parent === cur) (out.push(n), stack.push(n.id));
  }
  return out;
}

const BACKFILL =
  readFileSync(new URL("../migrations/0015_subtree_depth.sql", import.meta.url), "utf8").replace(/^ALTER TABLE.*$/m, "") +
  readFileSync(new URL("../migrations/0016_visible_subtree_depth.sql", import.meta.url), "utf8");

/** 公開中の絵の一番深い深さ（なければ 0） */
const visMax = (sub: Node[]) => Math.max(0, ...sub.filter((m) => m.status === "visible").map((m) => m.depth));

describe("一本道の先端（subtree_depth）", () => {
  it("既存データの埋め直し：各投稿に公開中の子孫の一番深い深さが入り、先端は枝全体をたどる方法と同じ深さになる", async () => {
    const db = setupDb();
    const rand = rng(7);
    const nodes: Node[] = [];
    for (let i = 0; i < 300; i++) {
      const parent = i === 0 || rand() < 0.03 ? null : nodes[Math.floor(rand() * nodes.length)];
      const id = `N${String(i).padStart(4, "0")}`;
      nodes.push({ id, parent: parent?.id ?? null, depth: parent ? parent.depth + 1 : 1, status: "visible" });
    }
    // 子のある絵の一部を非表示にする（一本道は穴を通り抜ける）。先端の絵も一部消す
    for (const n of nodes) if (rand() < 0.15) n.status = rand() < 0.5 ? "hidden" : "deleted";
    for (const n of nodes) {
      const root = (() => {
        let cur = n;
        while (cur.parent) cur = nodes.find((m) => m.id === cur.parent)!;
        return cur.id;
      })();
      db.raw
        .prepare(
          `INSERT INTO submissions (id, pokemon_id, parent_id, root_id, depth, share_token, image_key, author_token_hash, status, created_at)
           VALUES (?, 25, ?, ?, ?, ?, 'x', 'a', ?, '2026-12-01T00:00:00Z')`,
        )
        .run(n.id, n.parent, root, n.depth, `t${n.id}`, n.status);
    }
    db.raw.exec(BACKFILL);

    for (const n of nodes) {
      const sub = [n, ...descendants(nodes, n.id)];
      const got = (db.raw.prepare(`SELECT subtree_depth FROM submissions WHERE id = ?`).get(n.id) as any).subtree_depth;
      expect(got).toBe(visMax(sub));
      if (n.status !== "visible") continue;
      const leafId = await deepestDescendant(db, n.id);
      const leaf = nodes.find((m) => m.id === leafId)!;
      expect(leaf.status).toBe("visible");
      expect(sub.some((m) => m.id === leafId)).toBe(true);
      expect(leaf.depth).toBe(Math.max(...sub.filter((m) => m.status === "visible").map((m) => m.depth)));
    }
  });

  it("投稿・枝分かれ・穴埋めのたびに subtree_depth を保ち、一本道は穴を埋めた側を通る", async () => {
    const ctx = setup();
    const sd = (id: string) => (ctx.db.raw.prepare(`SELECT subtree_depth FROM submissions WHERE id = ?`).get(id) as any).subtree_depth;
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    const b = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1 });
    const b2 = await post(ctx, { parentToken: a.body.shareToken, pokemonId: 1, anon: anonToken(2) });
    const c = await post(ctx, { parentToken: b.body.shareToken, pokemonId: 4 });
    expect([sd(a.body.id!), sd(b.body.id!), sd(b2.body.id!), sd(c.body.id!)]).toEqual([3, 3, 2, 3]);
    const d = await post(ctx, { parentToken: b2.body.shareToken, pokemonId: 4, anon: anonToken(3) });
    const e = await post(ctx, { parentToken: d.body.shareToken, pokemonId: 7, anon: anonToken(3) });
    expect([sd(a.body.id!), sd(b.body.id!), sd(b2.body.id!), sd(d.body.id!)]).toEqual([4, 3, 4, 4]);
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.items.map((it: any) => it.id)).toEqual([
      a.body.id,
      b2.body.id,
      d.body.id,
      e.body.id,
    ]);

    // b2 を非表示にして埋める → 一本道は埋めた絵を通る
    await setStatus(ctx.deps, b2.body.id!, "deleted");
    const f = await post(ctx, { fill: b2.body.id!, pokemonId: 1, anon: anonToken(4) });
    expect(f.body.filled).toBe(true);
    expect([sd(f.body.id!), sd(b2.body.id!)]).toEqual([4, 0]);
    expect((await get(ctx, `/api/s/${a.body.id}/lineage`)).body.items.map((it: any) => it.id)).toEqual([
      a.body.id,
      f.body.id,
      d.body.id,
      e.body.id,
    ]);
  });
});

describe("公開・非公開の切り替えと subtree_depth", () => {
  it("消す・戻すをくり返しても、各投稿の値は公開中の子孫の一番深い深さと一致し、先端はいつも公開中の絵", async () => {
    const ctx = setup();
    const rand = rng(11);
    const nodes: (Node & { token: string })[] = [];
    for (let i = 0; i < 60; i++) {
      const visible = nodes.filter((n) => n.status === "visible");
      const parent = i === 0 || rand() < 0.1 || visible.length === 0 ? null : visible[Math.floor(rand() * visible.length)];
      const r = parent
        ? await post(ctx, { parentToken: parent.token, pokemonId: 25, anon: anonToken(i) })
        : await post(ctx, { start: 25, theme: "free", pokemonId: 25, anon: anonToken(i) });
      expect(r.status).toBe(201);
      nodes.push({ id: r.body.id!, token: r.body.shareToken!, parent: parent?.id ?? null, depth: parent ? parent.depth + 1 : 1, status: "visible" });
      // ときどき、どれかの絵を消したり戻したりする
      if (rand() < 0.4) {
        const n = nodes[Math.floor(rand() * nodes.length)];
        n.status = n.status === "visible" ? (rand() < 0.5 ? "hidden" : "deleted") : "visible";
        await setStatus(ctx.deps, n.id, n.status as "visible" | "hidden" | "deleted");
      }
    }
    for (const n of nodes) {
      const sub = [n, ...descendants(nodes, n.id)];
      const got = (ctx.db.raw.prepare(`SELECT subtree_depth FROM submissions WHERE id = ?`).get(n.id) as any).subtree_depth;
      expect(got).toBe(visMax(sub));
      if (n.status !== "visible") continue;
      const leafId = await deepestDescendant(ctx.db, n.id);
      const leaf = nodes.find((m) => m.id === leafId);
      expect(leaf?.status).toBe("visible");
      expect(leaf?.depth).toBe(visMax(sub));
    }
  });
});

describe("一覧・ホームの広告", () => {
  it("並んでいる絵に通報がついたばかりのものがあれば、一覧とホームの広告を止める", async () => {
    const ctx = setup();
    const a = await post(ctx, { start: 25, pokemonId: 25 });
    expect((await get(ctx, "/api/recent")).body.adsAllowed).toBe(true);
    expect((await get(ctx, "/api/home")).body.adsAllowed).toBe(true);
    expect((await get(ctx, "/api/p/25")).body.page.adsAllowed).toBe(true);
    await ctx.db.run(`UPDATE submissions SET report_count = 1 WHERE id = ?`, [a.body.id!]);
    expect((await get(ctx, "/api/recent?x=1")).body.adsAllowed).toBe(false);
    expect((await get(ctx, "/api/home?x=1")).body.adsAllowed).toBe(false);
    expect((await get(ctx, "/api/p/25?x=1")).body.page.adsAllowed).toBe(false);
  });
});
