// クライアントとサーバーで共有する定数
export const IMAGE_SIZE = 512;
export const IMAGE_MAX_BYTES = 300 * 1024;
export const OGP_WIDTH = 1200;
export const OGP_HEIGHT = 630;
export const OGP_MAX_BYTES = 400 * 1024;
export const NICKNAME_MAX_LENGTH = 16;
export const HASHTAG = "うろ覚えリレー";
export const DISCLAIMER =
  "本サイトはファンが運営する非公式サイトであり、株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは一切関係ありません。";

export const REPORT_REASONS = {
  sexual: "性的な表現",
  violent: "暴力的・グロテスクな表現",
  official: "公式画像の写し・トレース",
  personal: "個人情報",
  spam: "広告・スパム",
  other: "その他",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/**
 * テーマ（モード）。いまは「オールスターズ1025」だけ。
 * 将来ランダム・図鑑順・地方別などを足すときは、投稿ごとにどのテーマかを持たせる。
 */
export const THEMES = {
  allstars: { slug: "allstars", name: "オールスターズ1025", short: "オールスターズ" },
} as const;
export type ThemeSlug = keyof typeof THEMES;
export const DEFAULT_THEME: ThemeSlug = "allstars";
