// クライアントとサーバーで共有する定数
export const IMAGE_SIZE = 512;
export const IMAGE_MAX_BYTES = 300 * 1024;
export const OGP_WIDTH = 1200;
export const OGP_HEIGHT = 630;
export const OGP_MAX_BYTES = 400 * 1024;
export const NICKNAME_MAX_LENGTH = 16;
export const HASHTAG = "POKERELAY";
export const DISCLAIMER =
  "本サイトはファンが運営する非公式サイトであり、株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは一切関係ありません。";

/** 画像の中など、短く入れるとき用 */
export const DISCLAIMER_SHORT = "ファンによる非公式サイトです（公式とは関係ありません）";

export const REPORT_REASONS = {
  sexual: "性的な表現",
  violent: "暴力的・グロテスクな表現",
  official: "公式画像の写し・トレース",
  personal: "個人情報",
  spam: "広告・スパム",
  other: "その他",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;


export { DEFAULT_THEME, THEMES } from "./themes";

/** 公式「ポケモンずかん」の各ポケモンのページ（リンクのみ。画像等は取得・転載しない） */
export function officialZukanUrl(dex: number) {
  return `https://zukan.pokemon.co.jp/detail/${String(dex).padStart(4, "0")}`;
}
