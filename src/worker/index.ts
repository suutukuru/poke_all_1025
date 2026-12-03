import { createApp } from "./app";
import { D1Db } from "./adapters/db";
import { DbStorage, MigratingStorage, R2Storage } from "./adapters/storage";
import { parseConfig, type Deps, type Env } from "./env";
import { verifyTurnstileToken } from "./lib/turnstile";
import { pruneRateLimits } from "./services/relay";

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
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(pruneRateLimits(makeDeps(env)).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
