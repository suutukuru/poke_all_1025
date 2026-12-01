// 画像ストレージのアダプター層。Cloudflare R2 固有のAPIはこのファイルの R2Storage だけが触る。
// （R2 は S3 互換なので、S3 互換の実装に差し替えられる）

export interface StoredObject {
  body: ReadableStream | ArrayBuffer;
  contentType: string;
  size: number;
}

export interface Storage {
  put(key: string, data: ArrayBuffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
  /** 非表示時：公開バケットから非公開の退避先へ移す */
  quarantine(key: string): Promise<boolean>;
  /** 復元時：退避先から公開バケットへ戻す */
  restore(key: string): Promise<boolean>;
  /** 管理画面用：退避中の画像を読む */
  getQuarantined(key: string): Promise<StoredObject | null>;
}

const CACHE_CONTROL = "public, max-age=600";
export const QUARANTINE_PREFIX = "quarantine/";

/**
 * 公開用バケット（IMAGE_BASE_URL で直接公開してもよい）と、非公開バケット（退避した画像・バックアップ）を分ける。
 * 同じバケットの別パスに退避すると、公開ドメイン経由で URL を推測すれば見えてしまうため。
 */
export class R2Storage implements Storage {
  constructor(
    private readonly bucket: R2Bucket,
    private readonly privateBucket: R2Bucket,
  ) {}

  async put(key: string, data: ArrayBuffer, contentType: string) {
    await this.bucket.put(key, data, { httpMetadata: { contentType, cacheControl: CACHE_CONTROL } });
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
}
