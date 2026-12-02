import type { Context } from "hono";

/**
 * Workers の Cache API（カスタムドメインで有効）で GET レスポンスをエッジキャッシュし、D1の読み取りを減らす。
 * browserTtlSec を渡すと、ブラウザには長め・エッジ（共有キャッシュ）には ttlSec だけ覚えさせる。
 */
export async function edgeCached(
  c: Context,
  ttlSec: number,
  produce: () => Promise<Response>,
  browserTtlSec: number = ttlSec,
): Promise<Response> {
  const cache = typeof caches !== "undefined" ? (caches as unknown as { default?: Cache }).default : undefined;
  const key = new Request(c.req.url, { method: "GET" });
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const res = await produce();
  if (res.status !== 200) return res;
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", `public, max-age=${browserTtlSec}, s-maxage=${ttlSec}`);
  if (cache) {
    const put = cache.put(key, out.clone());
    try {
      c.executionCtx.waitUntil(put);
    } catch {
      await put;
    }
  }
  return out;
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

/** <script> 内に埋め込む JSON（</script> での脱出を防ぐ） */
export function scriptJson(v: unknown) {
  return JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
