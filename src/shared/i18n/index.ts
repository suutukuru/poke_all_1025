// 画面に出す文言の辞書。文言は ja.ts にまとめ、ほかの言語は同じキーで用意する（足りないキーは日本語になる）
// 一覧は docs/TEXTS.md（npm run gen:texts で ja.ts から作る）
import { ja } from "./ja";

export type MessageKey = keyof typeof ja;
export const LANGS = ["ja"] as const;
export type Lang = (typeof LANGS)[number];
export type Dict = Partial<Record<MessageKey, string>>;

const dicts: Record<Lang, Dict> = { ja };
let current: Lang = "ja";

export function setLang(lang: Lang) {
  current = lang;
}
export function getLang(): Lang {
  return current;
}

export type Vars = Record<string, string | number>;

/** {name} を vars の値に置き換える */
export function format(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** 文言を取り出す。例：t("draw.post", { name: "ピカチュウ" }) */
export function t(key: MessageKey, vars?: Vars): string {
  return format(dicts[current][key] ?? ja[key], vars);
}

/**
 * <tag>…</tag> を含む文言を、タグごとの関数で組み立てる（文の途中のリンクなど）。
 * 例：rich("about.lead", { link: (s) => `<a>${s}</a>` })。返り値は文字列とタグの結果の配列
 */
export function rich<T>(key: MessageKey, tags: Record<string, (text: string) => T>, vars?: Vars): (string | T)[] {
  const s = t(key, vars);
  const out: (string | T)[] = [];
  const re = /<(\w+)>(.*?)<\/\1>/g;
  let last = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const fn = tags[m[1]];
    out.push(fn ? fn(m[2]) : m[2]);
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
