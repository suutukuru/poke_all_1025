import { createApp } from "./app";
import { D1Db } from "./adapters/db";
import { DbStorage, MigratingStorage, R2Storage } from "./adapters/storage";
import { parseConfig, type Deps, type Env } from "./env";
import { verifyTurnstileToken } from "./lib/turnstile";
import { pruneRateLimits } from "./services/relay";
import { checkStorage, notifyDaily } from "./lib/alerts";
import { handleEmail } from "./lib/mail";
import { checkUsage, reportUsage } from "./lib/usage";

/** 1日1回の定期実行（wrangler.jsonc の crons と合わせる）。それ以外は1時間ごとの使用量の確認 */
const DAILY_CRON = "30 2 * * *";

function makeDeps(env: Env): Deps {
  const config = parseConfig(env);
  const db = new D1Db(env.DB);
  return {
    db,
    // R2 があれば R2 に保存する。D1 に残っている古い画像も読めるよう、移行用のストレージを使う
    storage:
      env.BUCKET && env.PRIVATE_BUCKET ? new MigratingStorage(new R2Storage(env.BUCKET, env.PRIVATE_BUCKET), new DbStorage(db), db) : new DbStorage(db),
    config,
    now: () => new Date(),
    verifyTurnstile: async (token, ip) => {
      if (config.turnstileSecret) return verifyTurnstileToken(config.turnstileSecret, token, ip);
      // サイトキーだけ設定されていて秘密鍵がないのは設定ミスなので通さない
      if (config.turnstileSiteKey) {
        console.error("TURNSTILE_SECRET_KEY が設定されていません");
        return false;
      }
      // Turnstile を使わない設定（最初はこれで公開し、あとから追加できる）
      return true;
    },
  };
}

const app = createApp(makeDeps);

export default {
  fetch: app.fetch,
  // お問い合わせメール（Email Routing で contact@ をこの Worker に回す）
  async email(message: ForwardableEmailMessage, env: Env) {
    await handleEmail(message, env);
  },
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const deps = makeDeps(env);
    // 今日の使用量が上限に近づいていないか（毎時。止まってからでは通知できないので早めに知らせる）
    ctx.waitUntil(checkUsage(deps).then(() => undefined, (e) => console.error("使用量の確認に失敗しました", e)));
    if (controller.cron !== DAILY_CRON) return;
    // 前の日の使用量を知らせる
    ctx.waitUntil(reportUsage(deps).then(() => undefined, (e) => console.error("使用量の通知に失敗しました", e)));
    ctx.waitUntil(pruneRateLimits(deps).then(() => undefined));
    // 画像の保存容量が上限の8割を超えたら通知する（毎日1回）
    ctx.waitUntil(checkStorage(deps).then(() => undefined, (e) => console.error("容量の確認に失敗しました", e)));
    // 前の日のまとめ（紹介画像のページ）を知らせる
    ctx.waitUntil(notifyDaily(deps).then(() => undefined, (e) => console.error("まとめの通知に失敗しました", e)));
  },
} satisfies ExportedHandler<Env>;
