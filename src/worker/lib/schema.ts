// 起動時に足りないテーブルを自動で作る。どのマイグレーションも IF NOT EXISTS で書いてあるので、
// wrangler のマイグレーションで先に作ってあっても二重に作られることはない。
import type { Db } from "../adapters/db";
import { MIGRATIONS } from "../schema.generated";

export function splitSql(sql: string): string[] {
  return sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

let ready: Promise<void> | null = null;

export function ensureSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = apply(db).catch((e) => {
      ready = null; // 次のリクエストでもう一度試す
      throw e;
    });
  }
  return ready;
}

/** テスト用 */
export function resetSchemaCache() {
  ready = null;
}

async function apply(db: Db) {
  await db.run(`CREATE TABLE IF NOT EXISTS _app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
  const done = new Set((await db.all<{ name: string }>(`SELECT name FROM _app_migrations`)).map((r) => r.name));
  for (const m of MIGRATIONS) {
    if (done.has(m.name)) continue;
    const record = { sql: `INSERT OR IGNORE INTO _app_migrations (name, applied_at) VALUES (?, ?)`, params: [m.name, new Date().toISOString()] };
    try {
      await db.batch([...splitSql(m.sql).map((sql) => ({ sql })), record]);
    } catch (e) {
      // wrangler のマイグレーションで先に列を足してあった場合など：1文ずつ流し、「もうある」エラーだけ無視する
      if (!/duplicate column|already exists/i.test(String(e))) throw e;
      for (const sql of splitSql(m.sql)) {
        try {
          await db.run(sql);
        } catch (err) {
          if (!/duplicate column|already exists/i.test(String(err))) throw err;
        }
      }
      await db.run(record.sql, record.params);
    }
  }
}

let pepperCache: string | null = null;

/** 匿名トークンのハッシュ用ペッパー。環境変数がなければ初回に自動生成してDBに保存する */
export async function loadOrCreatePepper(db: Db): Promise<string> {
  if (pepperCache) return pepperCache;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const candidate = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  await db.run(`INSERT OR IGNORE INTO app_settings (name, value) VALUES ('token_pepper', ?)`, [candidate]);
  const row = await db.first<{ value: string }>(`SELECT value FROM app_settings WHERE name = 'token_pepper'`);
  pepperCache = row?.value ?? candidate;
  return pepperCache;
}
