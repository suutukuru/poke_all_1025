// クライアントとサーバーで共有する定数
import { t, type MessageKey } from "./i18n";
export const IMAGE_SIZE = 512;
export const IMAGE_MAX_BYTES = 300 * 1024;
export const OGP_WIDTH = 1200;
export const OGP_HEIGHT = 630;
export const OGP_MAX_BYTES = 400 * 1024;
export const NICKNAME_MAX_LENGTH = 16;
export const HASHTAG = "POKEBATON";
/** 運営の X 投稿（毎日のまとめ・穴の募集・節目）に付けるハッシュタグ */
export const POST_TAGS = `#${HASHTAG} #ポケモン #pokemon`;
/** 公式の X アカウント（@なし） */
export const X_ACCOUNT = "pokebaton";
export const X_URL = `https://x.com/${X_ACCOUNT}`;
// 文言は辞書（src/shared/i18n/ja.ts）にある
export const DISCLAIMER = t("site.disclaimer");

/** 画像の中など、短く入れるとき用 */
export const DISCLAIMER_SHORT = t("site.disclaimerShort");

/** 通報の理由（値は辞書のキー。表示は reportReasonLabel で） */
export const REPORT_REASONS = {
  sexual: "report.reason.sexual",
  violent: "report.reason.violent",
  official: "report.reason.official",
  personal: "report.reason.personal",
  spam: "report.reason.spam",
  other: "report.reason.other",
} as const satisfies Record<string, MessageKey>;
export type ReportReason = keyof typeof REPORT_REASONS;

export function reportReasonLabel(reason: string): string {
  return reason in REPORT_REASONS ? t(REPORT_REASONS[reason as ReportReason]) : reason;
}


export { DEFAULT_THEME, THEMES } from "./themes";

/** 公式「ポケモンずかん」の各ポケモンのページ（リンクのみ。画像等は取得・転載しない） */
export function officialZukanUrl(dex: number) {
  return `https://zukan.pokemon.co.jp/detail/${String(dex).padStart(4, "0")}`;
}
