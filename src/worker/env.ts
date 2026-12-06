import type { Db } from "./adapters/db";
import type { Storage } from "./adapters/storage";

export interface Env {
  DB: D1Database;
  /** 任意：R2 を使う場合だけ（カード登録が必要）。未設定なら画像はD1に保存 */
  BUCKET?: R2Bucket;
  PRIVATE_BUCKET?: R2Bucket;
  ASSETS: Fetcher;
  ENVIRONMENT?: string; // "development" のときだけ開発用の緩和を許す
  MAINTENANCE_MODE?: string;
  SITE_NAME?: string;
  ADS_ENABLED?: string;
  /** "true" で広告の代わりに「広告枠」の目印を表示（配置の検討用） */
  ADS_PREVIEW?: string;
  ADSENSE_CLIENT?: string;
  ADSENSE_SLOT?: string;
  /** 広告枠ごとの広告ユニットID。「home=123,detail=456」の形（枠のキーは docs/DEPLOY.md） */
  ADSENSE_SLOTS?: string;
  /** Cloudflare Web Analytics のトークン（アクセス解析。Cookie を使わない） */
  WEB_ANALYTICS_TOKEN?: string;
  /** 通報・自動非表示を知らせる Webhook（Discord / Slack の Incoming Webhook のURL） */
  NOTIFY_WEBHOOK_URL?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  TOKEN_PEPPER?: string;
  /** 自動で非表示にするのに最低限必要な通報の件数（既定3） */
  REPORT_HIDE_THRESHOLD?: string;
  /** 自動で非表示にする通報の割合（通報数 ÷ 閲覧数。既定0.05＝5%） */
  REPORT_HIDE_RATE?: string;
  /** 割合を計算するときの閲覧数の下限（閲覧が少ないうちに1件で割合が跳ね上がらないように。既定20） */
  REPORT_MIN_VIEWS?: string;
  /** 通報がついた絵は、投稿からこの時間（時間）が経つまで広告を出さない（既定24） */
  ADS_MIN_AGE_HOURS?: string;
  /** 通報の割合がこれ以上の絵のページには広告を出さない（既定0.01＝1%） */
  ADS_REPORT_RATE?: string;
  BATON_HOURS?: string;
  /** 同じブラウザから1時間に投稿できる枚数（既定60。0で制限なし） */
  POST_LIMIT_PER_BROWSER?: string;
  /** 同じIPから1時間に投稿できる枚数（既定300。家や学校のWi-Fiは複数人で同じIPになるので多め。0で制限なし） */
  POST_LIMIT_PER_IP?: string;
  /** サイト全体で1日（日本時間）に受け付ける投稿の枚数（既定10000。0で制限なし） */
  POST_LIMIT_DAILY?: string;
  /** "true" で「投稿0件のポケモンから好きに始める」機能を有効にする（既定はオフ：1匹目からのみ） */
  ALLOW_EMPTY_START?: string;
  ADMIN_EMAILS?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_PASSWORD?: string;
  IMAGE_BASE_URL?: string;
  CONTACT_EMAIL?: string;
  /** お問い合わせメール（Email Routing → Worker）の転送先。Cloudflare で確認済みのアドレスにする */
  EMAIL_FORWARD_TO?: string;
  /** データベースの容量上限（MB）。管理画面の残り容量の表示に使う。未設定なら WORKERS_PLAN から（無料500、Paid 10000） */
  DB_LIMIT_MB?: string;
  /** Workers のプラン。"paid" で使用量の目安と容量の上限を Workers Paid のものにする（既定は無料プラン） */
  WORKERS_PLAN?: string;
  /** 使用量の通知用：Cloudflare のアカウントID */
  CF_ACCOUNT_ID?: string;
  /** 使用量の通知用：「Account Analytics: Read」だけを許可した API トークン（シークレット） */
  CF_ANALYTICS_TOKEN?: string;
  /** 正規のURL（例 https://example.com）。独自ドメインを使うとき設定すると、canonical・サイトマップに使い、ほかのホスト（workers.dev）からは転送する */
  SITE_ORIGIN?: string;
  /** ads.txt の中身をそのまま指定したいとき（改行は \n）。未設定なら ADSENSE_CLIENT から作る */
  ADS_TXT?: string;
}

export interface AppConfig {
  isDev: boolean;
  maintenance: boolean;
  siteName: string;
  adsEnabled: boolean;
  adsPreview: boolean;
  adsenseClient: string;
  adsenseSlot: string;
  adsenseSlots: Record<string, string>;
  webAnalyticsToken: string;
  notifyWebhookUrl: string;
  turnstileSiteKey: string;
  turnstileSecret: string;
  tokenPepper: string;
  reportHideThreshold: number;
  reportHideRate: number;
  reportMinViews: number;
  adsMinAgeHours: number;
  adsReportRate: number;
  batonHours: number;
  postLimitPerBrowser: number;
  postLimitPerIp: number;
  postLimitDaily: number;
  allowEmptyStart: boolean;
  adminEmails: string[];
  accessTeamDomain: string;
  accessAud: string;
  adminPassword: string;
  imageBaseUrl: string;
  contactEmail: string;
  dbLimitMb: number;
  workersPlan: "free" | "paid";
  cfAccountId: string;
  cfAnalyticsToken: string;
  siteOrigin: string;
  adsTxt: string;
}

export interface Deps {
  db: Db;
  storage: Storage;
  config: AppConfig;
  now: () => Date;
  verifyTurnstile: (token: string, ip: string | null) => Promise<boolean>;
}

function int(v: string | undefined, fallback: number, min = 1) {
  const n = Number(v);
  return Number.isFinite(n) && n >= min ? Math.floor(n) : fallback;
}

/** "home=123, detail=456" → { home: "123", detail: "456" }（IDは数字だけ受け付ける） */
function parseSlots(v: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (v ?? "").split(/[,\n]/)) {
    const m = part.trim().match(/^([a-z_]+)\s*[=:]\s*(\d+)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

/** 0〜1 の割合 */
function rate(v: string | undefined, fallback: number) {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 && n <= 1 ? n : fallback;
}

/**
 * サイトのURL（SITE_ORIGIN）。"https://example.com/" → "https://example.com"。
 * "example.com" のように https:// を付け忘れても読めるようにする。読めなければ空
 */
function parseSiteOrigin(v: string | undefined) {
  const s = (v ?? "").trim();
  if (!s) return "";
  return parseOrigin(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`);
}

/** "https://example.com/" → "https://example.com"。URLとして不正なら空 */
function parseOrigin(v: string | undefined) {
  if (!v) return "";
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : "";
  } catch {
    return "";
  }
}

export function parseConfig(env: Partial<Env>): AppConfig {
  const isDev = env.ENVIRONMENT === "development";
  const workersPlan = (env.WORKERS_PLAN ?? "").trim().toLowerCase() === "paid" ? "paid" : "free";
  return {
    isDev,
    maintenance: env.MAINTENANCE_MODE === "true",
    siteName: env.SITE_NAME || "POKE BATON",
    adsEnabled: env.ADS_ENABLED === "true",
    adsPreview: env.ADS_PREVIEW === "true",
    adsenseClient: env.ADSENSE_CLIENT ?? "",
    adsenseSlot: env.ADSENSE_SLOT ?? "",
    adsenseSlots: parseSlots(env.ADSENSE_SLOTS),
    webAnalyticsToken: (env.WEB_ANALYTICS_TOKEN ?? "").trim(),
    notifyWebhookUrl: parseOrigin(env.NOTIFY_WEBHOOK_URL) ? (env.NOTIFY_WEBHOOK_URL ?? "").trim() : "",
    turnstileSiteKey: env.TURNSTILE_SITE_KEY ?? "",
    turnstileSecret: env.TURNSTILE_SECRET_KEY ?? "",
    tokenPepper: env.TOKEN_PEPPER ?? "", // 未設定なら初回にDBで自動生成
    reportHideThreshold: int(env.REPORT_HIDE_THRESHOLD, 3),
    reportHideRate: rate(env.REPORT_HIDE_RATE, 0.05),
    reportMinViews: int(env.REPORT_MIN_VIEWS, 20),
    adsMinAgeHours: int(env.ADS_MIN_AGE_HOURS, 24, 0),
    adsReportRate: rate(env.ADS_REPORT_RATE, 0.01),
    batonHours: int(env.BATON_HOURS, 48),
    postLimitPerBrowser: int(env.POST_LIMIT_PER_BROWSER, 60, 0),
    postLimitPerIp: int(env.POST_LIMIT_PER_IP, 300, 0),
    postLimitDaily: int(env.POST_LIMIT_DAILY, 10000, 0),
    allowEmptyStart: env.ALLOW_EMPTY_START === "true",
    adminEmails: (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    accessTeamDomain: (env.ACCESS_TEAM_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, ""),
    accessAud: env.ACCESS_AUD ?? "",
    adminPassword: env.ADMIN_PASSWORD ?? "",
    imageBaseUrl: (env.IMAGE_BASE_URL ?? "").replace(/\/$/, ""),
    contactEmail: env.CONTACT_EMAIL ?? "",
    dbLimitMb: int(env.DB_LIMIT_MB, workersPlan === "paid" ? 10000 : 500),
    workersPlan,
    cfAccountId: (env.CF_ACCOUNT_ID ?? "").trim(),
    cfAnalyticsToken: (env.CF_ANALYTICS_TOKEN ?? "").trim(),
    siteOrigin: parseSiteOrigin(env.SITE_ORIGIN),
    adsTxt: env.ADS_TXT ?? "",
  };
}
