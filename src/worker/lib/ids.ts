// ULID と共有トークンの生成
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function ulid(now: number = Date.now()): string {
  let t = now;
  let time = "";
  for (let i = 0; i < 10; i++) {
    time = CROCKFORD[t % 32] + time;
    t = Math.floor(t / 32);
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let rand = "";
  for (const b of bytes) rand += CROCKFORD[b % 32]; // 256 は 32 の倍数なので偏らない
  return time + rand;
}

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** 推測困難なランダム文字列（base62、既定12文字 ≒ 71bit） */
export function randomToken(length = 12): string {
  let out = "";
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < 248) out += BASE62[b % 62]; // 248 = 62*4。偏りを避けるため棄却サンプリング
      if (out.length === length) break;
    }
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** 匿名トークンやIPはペッパー付きハッシュだけを保存する */
export function hashWithPepper(pepper: string, kind: string, value: string) {
  return sha256Hex(`${pepper}:${kind}:${value}`);
}

export const ANON_TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;
export const SHARE_TOKEN_RE = /^[A-Za-z0-9]{10,64}$/;
export const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
