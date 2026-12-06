import { DatabaseSync } from "node:sqlite";
import type { Db, SqlValue, Statement } from "../src/worker/adapters/db";
import type { Storage, StoredObject } from "../src/worker/adapters/storage";
import { parseConfig, type AppConfig, type Deps, type Env } from "../src/worker/env";
import { createApp } from "../src/worker/app";
import { buildSeedStatements, parsePokemonCsv } from "../src/shared/pokemonCsv";
import { MIGRATIONS } from "../src/worker/schema.generated";
import { resetCatalogCache } from "../src/worker/lib/catalog";

/** テスト用：Node 組み込みの SQLite で Db アダプターを実装（D1 と同じ SQL がそのまま動く） */
export class SqliteDb implements Db {
  readonly raw = new DatabaseSync(":memory:");
  private conv(params: SqlValue[]) {
    return params.map((p) => (p instanceof ArrayBuffer ? new Uint8Array(p) : p)) as (string | number | null | Uint8Array)[];
  }
  async all<T>(sql: string, params: SqlValue[] = []) {
    return this.raw.prepare(sql).all(...this.conv(params)) as T[];
  }
  async first<T>(sql: string, params: SqlValue[] = []) {
    return (this.raw.prepare(sql).get(...this.conv(params)) as T | undefined) ?? null;
  }
  async run(sql: string, params: SqlValue[] = []) {
    const r = this.raw.prepare(sql).run(...this.conv(params));
    return { changes: Number(r.changes) };
  }
  async batch(statements: Statement[]) {
    this.raw.exec("BEGIN");
    try {
      const out = statements.map((s) => ({ changes: Number(this.raw.prepare(s.sql).run(...this.conv(s.params ?? [])).changes) }));
      this.raw.exec("COMMIT");
      return out;
    } catch (e) {
      this.raw.exec("ROLLBACK");
      throw e;
    }
  }
}

export class MemoryStorage implements Storage {
  readonly kind = "d1" as const;
  readonly objects = new Map<string, { data: ArrayBuffer; contentType: string }>();
  async put(key: string, data: ArrayBuffer, contentType: string) {
    this.objects.set(key, { data, contentType });
  }
  async get(key: string): Promise<StoredObject | null> {
    const o = this.objects.get(key);
    return o ? { body: o.data, contentType: o.contentType, size: o.data.byteLength } : null;
  }
  async delete(key: string) {
    this.objects.delete(key);
  }
  /** 非公開バケットの代わり */
  readonly privateObjects = new Map<string, { data: ArrayBuffer; contentType: string }>();
  async quarantine(key: string) {
    const o = this.objects.get(key);
    if (!o) return false;
    this.privateObjects.set(key, o);
    this.objects.delete(key);
    return true;
  }
  async restore(key: string) {
    const o = this.privateObjects.get(key);
    if (!o) return false;
    this.objects.set(key, o);
    this.privateObjects.delete(key);
    return true;
  }
  async getQuarantined(key: string) {
    const o = this.privateObjects.get(key);
    return o ? { body: o.data, contentType: o.contentType, size: o.data.byteLength } : null;
  }
  async usage() {
    let bytes = 0;
    for (const o of [...this.objects.values(), ...this.privateObjects.values()]) bytes += o.data.byteLength;
    return { count: this.objects.size + this.privateObjects.size, bytes };
  }
}

export const SAMPLE_CSV = `order,dex,name,generation
1,25,ピカチュウ,1
2,1,フシギダネ,1
3,4,ヒトカゲ,1
4,7,ゼニガメ,1
5,133,イーブイ,1
`;

export function setupDb(csv = SAMPLE_CSV) {
  resetCatalogCache();
  const db = new SqliteDb();
  for (const m of MIGRATIONS) db.raw.exec(m.sql);
  for (const sql of buildSeedStatements(parsePokemonCsv(csv))) db.raw.exec(sql);
  return db;
}

export interface TestCtx {
  db: SqliteDb;
  storage: MemoryStorage;
  config: AppConfig;
  clock: { now: Date };
  turnstile: { ok: boolean };
  deps: Deps;
  app: ReturnType<typeof createApp>;
}

export function setup(envOverrides: Partial<Env> = {}): TestCtx {
  const db = setupDb();
  const storage = new MemoryStorage();
  // 既存テストは好きなポケモンから始める前提で書いているので、テストでは既定で有効にする
  const config = parseConfig({ ENVIRONMENT: "development", TOKEN_PEPPER: "test", ALLOW_EMPTY_START: "true", ...envOverrides });
  const clock = { now: new Date("2026-12-01T00:00:00Z") };
  const turnstile = { ok: true };
  const deps: Deps = { db, storage, config, now: () => clock.now, verifyTurnstile: async () => turnstile.ok };
  const app = createApp(() => deps);
  return { db, storage, config, clock, turnstile, deps, app };
}

/** ヘッダーだけ本物の最小 PNG（寸法検証用） */
export function fakePng(width: number, height: number, padTo = 64): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(Math.max(33, padTo));
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const dv = new DataView(b.buffer);
  dv.setUint32(8, 13);
  b.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR
  dv.setUint32(16, width);
  dv.setUint32(20, height);
  return b;
}

/** ヘッダーだけ本物の最小 JPEG（SOI + APP0 + SOF0） */
export function fakeJpeg(width: number, height: number, total = 64): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(total);
  const dv = new DataView(b.buffer);
  b.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10], 0);
  b.set([...new TextEncoder().encode("JFIF")], 6);
  // APP0 は 2+16 バイト → SOF0 は 20 から
  b.set([0xff, 0xc0], 20);
  dv.setUint16(22, 17);
  b[24] = 8;
  dv.setUint16(25, height);
  dv.setUint16(27, width);
  return b;
}

/** ヘッダーだけ本物の最小 WebP（VP8L） */
export function fakeWebp(width: number, height: number, total = 64): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(total);
  const dv = new DataView(b.buffer);
  b.set([...new TextEncoder().encode("RIFF")], 0);
  dv.setUint32(4, total - 8, true);
  b.set([...new TextEncoder().encode("WEBPVP8L")], 8);
  dv.setUint32(16, total - 20, true);
  b[20] = 0x2f;
  dv.setUint32(21, ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14), true);
  return b;
}

export function anonToken(n = 1) {
  return `test-anon-token-${String(n).padStart(4, "0")}`;
}

export interface PostOpts {
  parentToken?: string;
  fill?: string;
  start?: number;
  theme?: string;
  pokemonId: number;
  nickname?: string;
  anon?: string;
  ip?: string;
  image?: Uint8Array<ArrayBuffer>;
  ogp?: Uint8Array<ArrayBuffer>;
}

export async function post(ctx: TestCtx, o: PostOpts) {
  const form = new FormData();
  if (o.parentToken) form.set("parent_token", o.parentToken);
  if (o.fill) form.set("fill_id", o.fill);
  if (o.start != null) form.set("start_pokemon_id", String(o.start));
  if (o.theme) form.set("theme", o.theme);
  form.set("pokemon_id", String(o.pokemonId));
  if (o.nickname) form.set("nickname", o.nickname);
  form.set("cf-turnstile-response", "x");
  form.set("image", new Blob([o.image ?? fakeWebp(512, 512)], { type: "image/webp" }), "a.webp");
  form.set("ogp", new Blob([o.ogp ?? fakeJpeg(1200, 630)], { type: "image/jpeg" }), "o.jpg");
  const res = await ctx.app.request(
    "/api/submissions",
    { method: "POST", body: form, headers: { "X-Anon-Token": o.anon ?? anonToken(), "CF-Connecting-IP": o.ip ?? "203.0.113.1" } },
    {} as Env,
  );
  const body = (await res.json()) as { id?: string; shareToken?: string; filled?: boolean; parentRemoved?: boolean; error?: string; code?: string };
  return { status: res.status, body };
}

export async function get(ctx: TestCtx, path: string, headers: Record<string, string> = {}) {
  const res = await ctx.app.request(path, { headers }, {} as Env);
  return { status: res.status, body: (await res.json()) as any };
}
