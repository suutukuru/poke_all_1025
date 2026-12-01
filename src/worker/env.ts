import type { Db } from "./adapters/db";
import type { Storage } from "./adapters/storage";

export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
  PRIVATE_BUCKET: R2Bucket;
  ASSETS: Fetcher;
  ENVIRONMENT?: string; // "development" のときだけ開発用の緩和を許す
  MAINTENANCE_MODE?: string;
  SITE_NAME?: string;
  ADS_ENABLED?: string;
  ADSENSE_CLIENT?: string;
  ADSENSE_SLOT?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  TOKEN_PEPPER?: string;
  REPORT_HIDE_THRESHOLD?: string;
  RATE_LIMIT_MAX?: string;
  RATE_LIMIT_WINDOW_SEC?: string;
  BATON_HOURS?: string;
  ADMIN_EMAILS?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  IMAGE_BASE_URL?: string;
  CONTACT_EMAIL?: string;
}

export interface AppConfig {
  isDev: boolean;
  maintenance: boolean;
  siteName: string;
  adsEnabled: boolean;
  adsenseClient: string;
  adsenseSlot: string;
  turnstileSiteKey: string;
  turnstileSecret: string;
  tokenPepper: string;
  reportHideThreshold: number;
  rateLimitMax: number;
  rateLimitWindowSec: number;
  batonHours: number;
  adminEmails: string[];
  accessTeamDomain: string;
  accessAud: string;
  imageBaseUrl: string;
  contactEmail: string;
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

export function parseConfig(env: Partial<Env>): AppConfig {
  const isDev = env.ENVIRONMENT === "development";
  return {
    isDev,
    maintenance: env.MAINTENANCE_MODE === "true",
    siteName: env.SITE_NAME || "うろ覚えリレー",
    adsEnabled: env.ADS_ENABLED === "true",
    adsenseClient: env.ADSENSE_CLIENT ?? "",
    adsenseSlot: env.ADSENSE_SLOT ?? "",
    turnstileSiteKey: env.TURNSTILE_SITE_KEY ?? "",
    turnstileSecret: env.TURNSTILE_SECRET_KEY ?? "",
    tokenPepper: env.TOKEN_PEPPER || (isDev ? "dev-pepper" : ""),
    reportHideThreshold: int(env.REPORT_HIDE_THRESHOLD, 3),
    rateLimitMax: int(env.RATE_LIMIT_MAX, 10),
    rateLimitWindowSec: int(env.RATE_LIMIT_WINDOW_SEC, 600),
    batonHours: int(env.BATON_HOURS, 48),
    adminEmails: (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    accessTeamDomain: (env.ACCESS_TEAM_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, ""),
    accessAud: env.ACCESS_AUD ?? "",
    imageBaseUrl: (env.IMAGE_BASE_URL ?? "").replace(/\/$/, ""),
    contactEmail: env.CONTACT_EMAIL ?? "",
  };
}
