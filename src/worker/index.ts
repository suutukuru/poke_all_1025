import { createApp } from "./app";
import { D1Db } from "./adapters/db";
import { DbStorage, R2Storage } from "./adapters/storage";
import { parseConfig, type Deps, type Env } from "./env";
import { verifyTurnstileToken } from "./lib/turnstile";
import { pruneRateLimits } from "./services/relay";

function makeDeps(env: Env): Deps {
  const config = parseConfig(env);
  const db = new D1Db(env.DB);
  return {
    db,
    storage: env.BUCKET && env.PRIVATE_BUCKET ? new R2Storage(env.BUCKET, env.PRIVATE_BUCKET) : new DbStorage(db),
    config,
    now: () => new Date(),
    verifyTurnstile: async (token, ip) => {
      if (config.turnstileSecret) return verifyTurnstileToken(config.turnstileSecret, token, ip);
      // 秘密鍵未設定で検証を飛ばしてよいのは開発環境だけ
      if (config.isDev) return true;
      console.error("TURNSTILE_SECRET_KEY が設定されていません");
      return false;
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
