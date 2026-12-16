// 運営者への通知（Discord / Slack の Incoming Webhook）。失敗してもサイトの動作には影響させない
import type { Context } from "hono";

/** Discord で、リンクのプレビュー（埋め込み）を出さない印 */
const SUPPRESS_EMBEDS = 1 << 2;

export async function sendWebhook(url: string, message: string, opts: { noPreview?: boolean } = {}) {
  if (!url) return;
  try {
    // Discord は content、Slack は text を読む（どちらも知らない項目は無視する）。
    // 文に投稿者やメールの件名が入るので、@everyone などのメンションは鳴らさない
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: message,
        text: message,
        allowed_mentions: { parse: [] },
        ...(opts.noPreview ? { flags: SUPPRESS_EMBEDS } : {}),
      }),
    });
  } catch (e) {
    console.error("通知の送信に失敗しました", e);
  }
}

/** レスポンスを返したあとに通知を送る */
export function notifyLater(c: Context, url: string, message: string) {
  if (!url) return;
  const p = sendWebhook(url, message);
  try {
    c.executionCtx.waitUntil(p);
  } catch {
    /* テストなど executionCtx がない環境 */
  }
}
