// テーマ（モード）の定義。リレーはどれか1つのテーマに属し、テーマごとに「次のポケモン」の決まり方が違う。
//  - allstars：「ポケモンオールスターズ1025」の歌の順（pokemons."order"。管理画面のCSVで入れる）
//  - list   ：管理画面のCSVで順番を入れるテーマ（theme_orders テーブル）。未投入のあいだは「準備中」
//  - dex    ：図鑑番号の範囲を番号順に（地方別・全国図鑑順）
//  - free   ：なんでもOK。描く人がポケモンを選ぶ（同じポケモンが続いてもよい。終わりはない）

export type ThemeKind = "allstars" | "list" | "dex" | "free";

export interface ThemeDef {
  slug: string;
  name: string;
  description: string;
  kind: ThemeKind;
  group: "main" | "region";
  from?: number;
  to?: number;
}

export interface Region {
  slug: string;
  name: string;
  from: number;
  to: number;
}

/** 地方（その地方で初登場したポケモンの図鑑番号の範囲） */
export const REGIONS: Region[] = [
  { slug: "kanto", name: "カントー", from: 1, to: 151 },
  { slug: "johto", name: "ジョウト", from: 152, to: 251 },
  { slug: "hoenn", name: "ホウエン", from: 252, to: 386 },
  { slug: "sinnoh", name: "シンオウ", from: 387, to: 493 },
  { slug: "unova", name: "イッシュ", from: 494, to: 649 },
  { slug: "kalos", name: "カロス", from: 650, to: 721 },
  { slug: "alola", name: "アローラ", from: 722, to: 809 },
  { slug: "galar", name: "ガラル", from: 810, to: 898 },
  { slug: "hisui", name: "ヒスイ", from: 899, to: 905 },
  { slug: "paldea", name: "パルデア", from: 906, to: 1025 },
];

export function regionOf(dex: number): Region | null {
  return REGIONS.find((r) => dex >= r.from && dex <= r.to) ?? null;
}

const MAIN: ThemeDef[] = [
  { slug: "allstars", name: "オールスターズ1025", description: "「ポケモンオールスターズ1025」の歌の順番", kind: "allstars", group: "main" },
  { slug: "ierukana", name: "ポケモンいえるかな？", description: "「ポケモンいえるかな？」の歌の順番", kind: "list", group: "main" },
  { slug: "ierukana_bw", name: "ポケモンいえるかな？BW", description: "「ポケモンいえるかな？BW」の歌の順番", kind: "list", group: "main" },
  { slug: "free", name: "なんでもOKモード", description: "描く人が好きなポケモンを選ぶ。同じポケモンが続いてもOK", kind: "free", group: "main" },
  { slug: "national", name: "全国図鑑順", description: "図鑑番号1から順番に", kind: "dex", group: "main", from: 1, to: 1025 },
];

const REGION_THEMES: ThemeDef[] = REGIONS.map((r) => ({
  slug: r.slug,
  name: `${r.name}図鑑`,
  description: `${r.name}地方で初登場したポケモン（No.${r.from}〜${r.to}）を図鑑番号順に`,
  kind: "dex",
  group: "region",
  from: r.from,
  to: r.to,
}));

export const THEME_LIST: ThemeDef[] = [...MAIN, ...REGION_THEMES];
export const THEMES: Record<string, ThemeDef> = Object.fromEntries(THEME_LIST.map((t) => [t.slug, t]));
export const DEFAULT_THEME = "allstars";

export function themeOf(slug: string | null | undefined): ThemeDef {
  return (slug && THEMES[slug]) || THEMES[DEFAULT_THEME];
}

/** テーマごとの曲の公式動画（YouTube の動画ID）。ポケモンが呼ばれる瞬間へのリンクに使う */
export const SONG_VIDEOS: Record<string, string> = {
  allstars: "PqOBtBOsB_I",
};

/** YouTube の指定秒数から再生するURL（呼ばれる少し前から再生する） */
export function songMomentUrl(videoId: string, seconds: number) {
  return `https://youtu.be/${videoId}?t=${Math.max(0, Math.floor(seconds) - 1)}`;
}

/** なんでもOKモード（描く人がポケモンを選ぶ）か */
export function isFreeTheme(slug: string | null | undefined) {
  return !!slug && THEMES[slug]?.kind === "free";
}
export const FREE_THEME_SLUGS = THEME_LIST.filter((t) => t.kind === "free").map((t) => t.slug);
