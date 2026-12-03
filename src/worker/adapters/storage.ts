// 画像ストレージのアダプター層。
// - DbStorage：画像をDB（D1）に保存する。カード登録不要の無料枠だけで動く（既定）
// - R2Storage：Cloudflare R2 に保存する（R2 は S3 互換なので S3 互換の実装にも差し替えられる）
import type { Db } from "./db";

export interface StoredObject {
  body: ReadableStream | ArrayBuffer;
  contentType: string;
  size: number;
}

export type StorageKind = "d1" | "r2" | "r2+d1";

export interface Storage {
  /** 保存先：D1 だけ／R2 だけ／R2（D1 に残っている古い画像も読む移行中） */
  readonly kind: StorageKind;
  put(key: string, data: ArrayBuffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
  /** 非表示時：公開バケットから非公開の退避先へ移す */
  quarantine(key: string): Promise<boolean>;
  /** 復元時：退避先から公開バケットへ戻す */
  restore(key: string): Promise<boolean>;
  /** 管理画面用：退避中の画像を読む */
  getQuarantined(key: string): Promise<StoredObject | null>;
  /** 管理画面用：保存している画像の枚数と合計バイト数（数えられない保存先は null） */
  usage(): Promise<{ count: number; bytes: number } | null>;
}

/**
 * 画像のURLはIDごとに変わらないので、ブラウザには長く覚えさせる（再訪問時の転送とリクエスト数を減らす）。
 * エッジ（共有キャッシュ）は短くして、非表示にした画像が早く消えるようにする。
 */
export const IMAGE_BROWSER_TTL = 7 * 24 * 3600;
export const IMAGE_EDGE_TTL = 600;
const CACHE_CONTROL = `public, max-age=${IMAGE_BROWSER_TTL}, s-maxage=${IMAGE_EDGE_TTL}`;
export const QUARANTINE_PREFIX = "quarantine/";

/**
 * 公開用バケット（IMAGE_BASE_URL で直接公開してもよい）と、非公開バケット（退避した画像・バックアップ）を分ける。
 * 同じバケットの別パスに退避すると、公開ドメイン経由で URL を推測すれば見えてしまうため。
 */
export class R2Storage implements Storage {
  readonly kind: StorageKind = "r2";
  constructor(
    private readonly bucket: R2Bucket,
    private readonly privateBucket: R2Bucket,
  ) {}

  async put(key: string, data: ArrayBuffer, contentType: string) {
    await this.bucket.put(key, data, { httpMetadata: { contentType, cacheControl: CACHE_CONTROL } });
  }

  /** 移行用：非表示の画像は最初から非公開の退避先に置く */
  async putQuarantined(key: string, data: ArrayBuffer, contentType: string) {
    await this.privateBucket.put(QUARANTINE_PREFIX + key, data, { httpMetadata: { contentType, cacheControl: CACHE_CONTROL } });
  }

  async get(key: string): Promise<StoredObject | null> {
    const obj = await this.bucket.get(key);
    if (!obj) return null;
    return {
      body: obj.body,
      contentType: obj.httpMetadata?.contentType ?? "application/octet-stream",
      size: obj.size,
    };
  }

  async delete(key: string) {
    await this.bucket.delete(key);
  }

  private async transfer(from: R2Bucket, to: R2Bucket, key: string, toKey: string) {
    const obj = await from.get(key);
    if (!obj) return false;
    await to.put(toKey, await obj.arrayBuffer(), { httpMetadata: obj.httpMetadata });
    await from.delete(key);
    return true;
  }

  quarantine(key: string) {
    return this.transfer(this.bucket, this.privateBucket, key, QUARANTINE_PREFIX + key);
  }

  restore(key: string) {
    return this.transfer(this.privateBucket, this.bucket, QUARANTINE_PREFIX + key, key);
  }

  async getQuarantined(key: string): Promise<StoredObject | null> {
    const obj = await this.privateBucket.get(QUARANTINE_PREFIX + key);
    if (!obj) return null;
    return { body: obj.body, contentType: obj.httpMetadata?.contentType ?? "application/octet-stream", size: obj.size };
  }

  async usage() {
    return null; // R2 は容量の上限が大きく、数えるには全件の一覧が必要なので省略
  }
}

/** 画像をDBの images テーブルに保存する。素のSQLだけを使う */
export class DbStorage implements Storage {
  readonly kind: StorageKind = "d1";
  constructor(private readonly db: Db) {}

  async put(key: string, data: ArrayBuffer, contentType: string) {
    await this.db.run(
      `INSERT INTO images (key, content_type, data, is_private, created_at) VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(key) DO UPDATE SET content_type = excluded.content_type, data = excluded.data, is_private = 0`,
      [key, contentType, data, new Date().toISOString()],
    );
  }

  private async read(key: string, isPrivate: 0 | 1): Promise<StoredObject | null> {
    const row = await this.db.first<{ content_type: string; data: ArrayBuffer | Uint8Array | number[] }>(
      `SELECT content_type, data FROM images WHERE key = ? AND is_private = ?`,
      [key, isPrivate],
    );
    if (!row) return null;
    const bytes = row.data instanceof Uint8Array ? row.data : new Uint8Array(row.data as ArrayBuffer | number[]);
    const copy = bytes.slice().buffer as ArrayBuffer;
    return { body: copy, contentType: row.content_type, size: copy.byteLength };
  }

  get(key: string) {
    return this.read(key, 0);
  }

  async delete(key: string) {
    await this.db.run(`DELETE FROM images WHERE key = ?`, [key]);
  }

  async quarantine(key: string) {
    return (await this.db.run(`UPDATE images SET is_private = 1 WHERE key = ? AND is_private = 0`, [key])).changes > 0;
  }

  async restore(key: string) {
    return (await this.db.run(`UPDATE images SET is_private = 0 WHERE key = ? AND is_private = 1`, [key])).changes > 0;
  }

  getQuarantined(key: string) {
    return this.read(key, 1);
  }

  async usage() {
    const row = await this.db.first<{ count: number; bytes: number | null }>(
      `SELECT COUNT(*) AS count, SUM(LENGTH(data)) AS bytes FROM images`,
    );
    return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
  }
}

/**
 * D1 から R2 への移行中に使う。新しい画像は R2 に保存し、読むときは R2 → D1 の順に探す。
 * 管理画面の「R2へ移す」で、D1 に残っている画像を少しずつ R2 に移して D1 から消す。
 */
export class MigratingStorage implements Storage {
  readonly kind: StorageKind = "r2+d1";
  constructor(
    private readonly r2: R2Storage,
    private readonly d1: DbStorage,
    private readonly db: Db,
  ) {}

  put(key: string, data: ArrayBuffer, contentType: string) {
    return this.r2.put(key, data, contentType);
  }

  async get(key: string) {
    return (await this.r2.get(key)) ?? this.d1.get(key);
  }

  async delete(key: string) {
    await Promise.all([this.r2.delete(key), this.d1.delete(key)]);
  }

  async quarantine(key: string) {
    return (await this.r2.quarantine(key)) || this.d1.quarantine(key);
  }

  async restore(key: string) {
    return (await this.r2.restore(key)) || this.d1.restore(key);
  }

  async getQuarantined(key: string) {
    return (await this.r2.getQuarantined(key)) ?? this.d1.getQuarantined(key);
  }

  /** D1 に残っている（まだ移していない）画像 */
  usage() {
    return this.d1.usage();
  }

  /** D1 の画像を limit 枚 R2 に移す。移した枚数と、残りの枚数を返す */
  async migrateBatch(limit: number) {
    const rows = await this.db.all<{ key: string; content_type: string; data: ArrayBuffer | Uint8Array | number[]; is_private: number }>(
      `SELECT key, content_type, data, is_private FROM images ORDER BY key LIMIT ?`,
      [limit],
    );
    for (const r of rows) {
      const bytes = r.data instanceof Uint8Array ? r.data : new Uint8Array(r.data as ArrayBuffer | number[]);
      const buf = bytes.slice().buffer as ArrayBuffer;
      if (r.is_private) await this.r2.putQuarantined(r.key, buf, r.content_type);
      else await this.r2.put(r.key, buf, r.content_type);
      // R2 に置けたものだけ D1 から消す（途中で失敗しても、次に続きから移せる）
      await this.db.run(`DELETE FROM images WHERE key = ?`, [r.key]);
    }
    const left = await this.db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM images`);
    return { moved: rows.length, remaining: left?.n ?? 0 };
  }
}
