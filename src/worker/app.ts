import { Hono } from "hono";
import type { Deps, Env } from "./env";
import { api } from "./routes/api";
import { admin } from "./routes/admin";
import { maintenancePage, pages } from "./routes/pages";
import { seo } from "./routes/seo";
import { HttpError } from "./services/relay";
import { notifyError } from "./lib/alerts";
import { ensureSchema, loadOrCreatePepper } from "./lib/schema";
import { t } from "../shared/i18n";

export type AppEnv = { Bindings: Env; Variables: { deps: Deps; adminEmail: string } };

/** データベースの書き出し（バックアップ）中で一時的に使えないときのエラーか */
export function isDbBusy(err: unknown) {
  return /long-running export/i.test(err instanceof Error ? err.message : String(err));
}

/** 書き出し中に断ったとき、何秒後にやり直してほしいか */
export const DB_BUSY_RETRY_SEC = 60;

export function createApp(makeDeps: (env: Env) => Deps) {
  const app = new Hono<AppEnv>();

  app.use("*", async (c, next) => {
    const deps = makeDeps(c.env);
    c.set("deps", deps);
    // メンテナンスモード：環境変数ひとつで全ページ・全API・画像を止める
    if (deps.config.maintenance) {
      if (c.req.path.startsWith("/api/")) {
        return c.json({ error: t("err.maintenance"), code: "maintenance" }, 503, { "Retry-After": "3600" });
      }
      return c.html(maintenancePage(deps.config.siteName, deps.config.contactEmail), 503, { "Retry-After": "3600" });
    }
    // 独自ドメイン（SITE_ORIGIN）があるときは、workers.dev など別ホストへのページアクセスを転送して重複を防ぐ
    const origin = deps.config.siteOrigin;
    if (origin && !deps.config.isDev && (c.req.method === "GET" || c.req.method === "HEAD") && !c.req.path.startsWith("/api/")) {
      const url = new URL(c.req.url);
      if (url.origin !== origin) return c.redirect(origin + url.pathname + url.search, 301);
    }
    // 初回は足りないテーブルを自動で作る（以降はWorkerのメモリに覚えておくので速い）
    await ensureSchema(deps.db);
    if (!deps.config.tokenPepper && c.req.method !== "GET") deps.config.tokenPepper = await loadOrCreatePepper(deps.db);
    await next();
  });

  // API の JSON は検索結果に出さない（クローラーが画面を組み立てるために読むのは構わない）
  app.use("/api/*", async (c, next) => {
    await next();
    c.header("X-Robots-Tag", "noindex");
  });
  app.route("/api/admin", admin);
  app.route("/api", api);
  app.all("/api/*", (c) => c.json({ error: "Not Found", code: "not_found" }, 404));
  app.route("/", seo);
  app.route("/", pages);

  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ ...err.extra, error: err.message, code: err.code }, err.status);
    // 毎週のバックアップ（D1 の書き出し）の数十秒間は、データベースが読み書きを受け付けない。
    // サーバーエラーとして通知せず、「少し待って」と返す（描きかけの絵はブラウザに残っている）
    if (isDbBusy(err)) {
      console.warn("データベースの書き出し中のため断りました", c.req.method, c.req.path);
      const headers = { "Retry-After": String(DB_BUSY_RETRY_SEC) };
      if (c.req.path.startsWith("/api/")) return c.json({ error: t("err.dbBusy"), code: "db_busy" }, 503, headers);
      const deps = c.get("deps") as Deps | undefined;
      return c.html(maintenancePage(deps?.config.siteName ?? "", deps?.config.contactEmail ?? ""), 503, headers);
    }
    console.error(err);
    const deps = c.get("deps") as Deps | undefined;
    if (deps) {
      const p = notifyError(deps, `${c.req.method} ${new URL(c.req.url).pathname}`, err);
      try {
        c.executionCtx.waitUntil(p);
      } catch {
        /* テストなど executionCtx がない環境 */
      }
    }
    return c.json({ error: t("err.internal"), code: "internal" }, 500);
  });

  return app;
}
