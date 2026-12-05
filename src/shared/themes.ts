// テーマ（モード）の定義。リレーはどれか1つのテーマに属し、テーマごとに「次のポケモン」の決まり方が違う。
//  - allstars：「ポケモンオールスターズ1025」の歌の順（pokemons."order"。管理画面のCSVで入れる）
//  - list   ：管理画面のCSVで順番を入れるテーマ（theme_orders テーブル）。未投入のあいだは「準備中」
//  - dex    ：図鑑番号の範囲を番号順に（地方別・全国図鑑順）
//  - free   ：なんでもOK。描く人がポケモンを選ぶ（同じポケモンが続いてもよい。終わりはない）
// 名前と説明は辞書（src/shared/i18n/ja.ts の theme.* と region.*）から、読むたびに取り出す

import { t, type MessageKey } from "./i18n";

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
function region(slug: string, from: number, to: number): Region {
  return {
    slug,
    get name() {
      return t(`region.${slug}` as MessageKey);
    },
    from,
    to,
  };
}

export const REGIONS: Region[] = [
  region("kanto", 1, 151),
  region("johto", 152, 251),
  region("hoenn", 252, 386),
  region("sinnoh", 387, 493),
  region("unova", 494, 649),
  region("kalos", 650, 721),
  region("alola", 722, 809),
  region("galar", 810, 898),
  region("hisui", 899, 905),
  region("paldea", 906, 1025),
];

export function regionOf(dex: number): Region | null {
  return REGIONS.find((r) => dex >= r.from && dex <= r.to) ?? null;
}

/** 名前と説明は辞書から取り出す（言語を切り替えたら、次に読んだときから変わる） */
function theme(slug: string, kind: ThemeKind, group: ThemeDef["group"], range: { from?: number; to?: number } = {}, text?: () => { name: string; description: string }): ThemeDef {
  return {
    slug,
    get name() {
      return text ? text().name : t(`theme.${slug}.name` as MessageKey);
    },
    get description() {
      return text ? text().description : t(`theme.${slug}.desc` as MessageKey);
    },
    kind,
    group,
    ...range,
  };
}

const MAIN: ThemeDef[] = [
  theme("allstars", "allstars", "main"),
  theme("ierukana", "list", "main"),
  theme("ierukana_bw", "list", "main"),
  theme("free", "free", "main"),
  theme("national", "dex", "main", { from: 1, to: 1025 }),
];

const REGION_THEMES: ThemeDef[] = REGIONS.map((r) =>
  theme(r.slug, "dex", "region", { from: r.from, to: r.to }, () => ({
    name: t("theme.region.name", { region: r.name }),
    description: t("theme.region.desc", { region: r.name, from: r.from, to: r.to }),
  })),
);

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
