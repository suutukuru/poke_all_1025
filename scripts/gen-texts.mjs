// 文言の一覧（docs/TEXTS.md）を、辞書 src/shared/i18n/ja.ts から作る
// 使い方：npm run gen:texts（辞書を変えたら作り直す。古いままだとテストが失敗する）
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DICT = join(ROOT, "src/shared/i18n/ja.ts");
export const OUT = join(ROOT, "docs/TEXTS.md");

/** ja.ts を読んで、見出しごとの [キー, 文言] にする */
export function parseDict(src) {
  const sections = [];
  for (const line of src.split("\n")) {
    const sec = line.match(/^\s*\/\/ ## (.+)$/);
    if (sec) {
      sections.push({ title: sec[1].trim(), items: [] });
      continue;
    }
    const m = line.match(/^\s*("(?:[^"\\]|\\.)+"):\s*("(?:[^"\\]|\\.)*"),?\s*$/);
    if (m) {
      if (sections.length === 0) sections.push({ title: "（見出しなし）", items: [] });
      sections.at(-1).items.push([JSON.parse(m[1]), JSON.parse(m[2])]);
    }
  }
  return sections;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !p.includes(`${join("shared", "i18n")}`)) out.push(p);
  }
  return out;
}

/** キーごとに、使っているファイル名（拡張子なし）を集める */
function usages() {
  const files = walk(join(ROOT, "src")).map((p) => ({ name: relative(join(ROOT, "src"), p).replace(/\.(ts|tsx)$/, ""), src: readFileSync(p, "utf8") }));
  return (key) => {
    const hit = files.filter((f) => f.src.includes(`"${key}"`)).map((f) => f.name.split("/").at(-1));
    if (hit.length > 0) return [...new Set(hit)].join(", ");
    // faq.cost.q や report.reason.sexual のように、キーを組み立てて使っているもの
    const prefix = key.split(".").slice(0, -1).join(".");
    const dyn = files.filter((f) => f.src.includes(`${prefix}.\${`) || f.src.includes(`\`${key.split(".")[0]}.\${`)).map((f) => f.name.split("/").at(-1));
    return dyn.length > 0 ? [...new Set(dyn)].join(", ") : "";
  };
}

const cell = (s) => s.replace(/\|/g, "\\|").replace(/\n/g, "<br>");

export function renderTexts(src = readFileSync(DICT, "utf8")) {
  const sections = parseDict(src);
  const used = usages();
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const out = [
    "# 画面の文言一覧",
    "",
    "<!-- このファイルは scripts/gen-texts.mjs が作る。直接は編集しない（文言は src/shared/i18n/ja.ts を直して npm run gen:texts） -->",
    "",
    `サイトに出る文言 ${total} 件。文言を直すときは \`src/shared/i18n/ja.ts\` の右側だけを書きかえる。`,
    "",
    "- `{name}` のような部分には、表示するときに値（ポケモンの名前など）が入る。消したり名前を変えたりしない",
    "- `<b>…</b>` は太字、`<link>…</link>` `<terms>…</terms>` などはリンクになる部分。タグの名前は変えない",
    "- 利用規約・プライバシーポリシー（言語ごとに別の文書にする予定）と管理画面は、まだ辞書に入れていない",
    "- 「使っている場所」はファイル名。テーマ（モード）の名前と説明は src/shared/themes.ts、ポケモンの名前はデータベース",
    "",
    "## 目次",
    "",
    ...sections.map((s) => `- [${s.title}](#${anchor(s.title)})（${s.items.length}）`),
    "",
  ];
  for (const s of sections) {
    out.push(`## ${s.title}`, "", "| キー | 文言 | 使っている場所 |", "| --- | --- | --- |");
    for (const [k, v] of s.items) out.push(`| \`${k}\` | ${cell(v)} | ${used(k)} |`);
    out.push("");
  }
  return out.join("\n");
}

/** GitHub の見出しリンク（記号を消して、空白をハイフンに） */
function anchor(title) {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(OUT, renderTexts());
  console.log(`wrote ${relative(ROOT, OUT)}`);
}
