// 運営者向けの自動通知：サーバーエラーと容量の残り
import type { Deps } from "../env";
import { countRateLimit } from "../services/relay";
import { sendWebhook } from "./notify";
import { addDays, getDaily, jstDate } from "../services/daily";

/** エラー通知は10分に1回まで（続けて起きたぶんは件数だけ次の通知に載せる） */
export const ERROR_NOTIFY_WINDOW_SEC = 600;

/** サーバーエラー（500）を知らせる。通知の失敗やDBの不調でさらにエラーを出さない */
export async function notifyError(deps: Deps, where: string, err: unknown) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return;
  let count = 1;
  try {
    count = await countRateLimit(deps, "notify:error", ERROR_NOTIFY_WINDOW_SEC);
  } catch {
    // DB が落ちているときも通知は送る（このときは間引けない）
  }
  if (count !== 1) return;
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  await sendWebhook(
    url,
    `❗ サーバーエラーが発生しました\n${where}\n${msg.slice(0, 500)}\n（このあと10分間の同じ通知は送りません。くわしくは Cloudflare の Workers のログを見てください）`,
  );
}

/** 容量がこの割合を超えたら知らせる */
export const STORAGE_WARN_RATE = 0.8;

/** 毎日の定期実行で、画像の保存容量（D1）が上限に近づいていないか確かめる */
export async function checkStorage(deps: Deps) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return null;
  const usage = await deps.storage.usage();
  if (!usage) return null; // R2 だけのときは数えない
  const limit = deps.config.dbLimitMb * 1024 * 1024;
  const rate = usage.bytes / limit;
  if (rate < STORAGE_WARN_RATE) return rate;
  const mb = (n: number) => Math.round(n / 1024 / 1024);
  await sendWebhook(
    url,
    `💾 データベースの画像が上限に近づいています：${mb(usage.bytes)}MB / ${mb(limit)}MB（${Math.round(rate * 100)}%）\n` +
      (deps.storage.kind === "d1"
        ? "画像を R2 に移すと上限を気にしなくてよくなります（docs/DEPLOY.md の「容量」）"
        : "管理画面の「R2 へ移す」で、D1 に残っている画像を移してください"),
  );
  return rate;
}

/**
 * 毎日の定期実行で、前の日のまとめ（紹介画像のページ）を知らせる。投稿がなかった日は送らない。
 * 開いて「画像を作る」→ そのまま X などに投稿できる
 */
export async function notifyDaily(deps: Deps) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return null;
  const date = addDays(jstDate(deps.now()), -1);
  const d = await getDaily(deps, date);
  if (d.count === 0) return null;
  const [, m, day] = date.split("-").map(Number);
  const page = deps.config.siteOrigin ? `${deps.config.siteOrigin}/daily/${date}` : `/daily/${date}（変数 SITE_ORIGIN を入れるとリンクになります）`;
  const msg =
    `📅 ${m}月${day}日のまとめ：${d.count}枚・${d.people}人` +
    (d.holes > 0 ? `・代わりを募集中の穴 ${d.holes}か所` : "") +
    `\n紹介画像：${page}`;
  await sendWebhook(url, msg);
  return msg;
}
