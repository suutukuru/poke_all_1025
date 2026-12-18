// サーバーが HTML の <div id="root"> に最初から入れておく本文。
// 画面は JavaScript（React）で描くが、検索エンジンや広告の審査は JavaScript を動かす前の HTML も見るので、
// 文章のページ（遊び方・よくある質問・規約）と、絵のページの要点をここで文字にしておく。
// React は起動すると #root の中身を自分の画面で置き換える（見た目がずれないよう、枠は Layout.tsx と同じ形にする）。
import { escapeHtml } from "./http";
import { t, type MessageKey, type Vars } from "../../shared/i18n";
import { DISCLAIMER, X_URL } from "../../shared/constants";
import { FAQ_IDS, LEGAL_ENACTED, LEGAL_REVISED, PRIVACY_SECTIONS, TERMS_SECTIONS, type LegalSection } from "../../shared/legal";
import { THEME_LIST } from "../../shared/themes";

export interface PrerenderSite {
  siteName: string;
  contactEmail: string;
}

/** 一覧に並べる絵 */
export interface PrerenderArt {
  id: string;
  imageUrl: string;
  pokemonName: string;
  nickname: string | null;
}

const e = escapeHtml;
const link = (href: string) => (s: string) => `<a href="${e(href)}">${e(s)}</a>`;

/** 文中の <tag>…</tag> を HTML にする（画面の LINK_TAGS・TAGS と同じリンク先） */
const TAGS: Record<string, (s: string) => string> = {
  b: (s) => `<strong>${e(s)}</strong>`,
  ads: (s) => `<a href="${e(t("legal.adsUrl"))}" target="_blank" rel="noopener noreferrer">${e(s)}</a>`,
  batons: link("/batons"),
  terms: link("/terms"),
  privacy: link("/privacy"),
  faq: link("/faq"),
  about: link("/about"),
  link: link("/about"),
  contact: link("/terms#contact"),
  mail: (s) => `<a href="mailto:${e(s)}">${e(s)}</a>`,
};

/** <tag> 以外の文字をエスケープしてから組み立てる */
function richHtml(key: MessageKey, vars?: Vars) {
  const raw = t(key, vars);
  const out: string[] = [];
  const re = /<(\w+)>(.*?)<\/\1>/g;
  let last = 0;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    if (m.index > last) out.push(e(raw.slice(last, m.index)));
    const fn = TAGS[m[1]];
    out.push(fn ? fn(m[2]) : e(m[2]));
    last = m.index + m[0].length;
  }
  if (last < raw.length) out.push(e(raw.slice(last)));
  return out.join("");
}

const p = (html: string, cls?: string) => `<p${cls ? ` class="${cls}"` : ""}>${html}</p>`;

/** Layout.tsx と同じ枠（ヘッダー・本文・フッター） */
export function shell(site: PrerenderSite, body: string) {
  return [
    `<div class="app">`,
    `<header class="header"><a href="/" class="logo"><span class="logo-mark" aria-hidden="true">〜</span>${e(site.siteName)}</a>`,
    `<nav class="nav"><a href="/">${e(t("nav.home"))}</a><a href="/dex">${e(t("nav.dex"))}</a><a href="/batons">${e(t("nav.batons"))}</a></nav></header>`,
    `<main class="main">${body}</main>`,
    `<footer class="footer"><p class="disclaimer">${e(DISCLAIMER)}</p><p class="footer-links">`,
    [
      link("/about")(t("footer.about")),
      link("/faq")(t("footer.faq")),
      link("/terms")(t("footer.terms")),
      link("/privacy")(t("footer.privacy")),
      link("/terms#contact")(t("footer.contact")),
      `<a href="${e(X_URL)}" target="_blank" rel="noopener noreferrer">${e(t("footer.x"))}</a>`,
    ].join(""),
    `</p><p class="footer-note">${e(t("footer.note"))}</p></footer>`,
    `</div>`,
  ].join("");
}

export function aboutBody(site: PrerenderSite) {
  const s = site.siteName;
  const li = (keys: MessageKey[]) => `<ul>${keys.map((k) => `<li>${e(t(k))}</li>`).join("")}</ul>`;
  const modes = THEME_LIST.filter((th) => th.group === "main")
    .map((th) => `<li><strong>${e(th.name)}</strong>：${e(th.description)}</li>`)
    .join("");
  return [
    `<article class="panel prose">`,
    `<h1>${e(t("about.heading", { site: s }))}</h1>`,
    p(e(t("about.intro", { site: s }))),
    `<h2>${e(t("about.step1"))}</h2>`,
    p(richHtml("about.step1Body")),
    p(e(t("about.step1New"))),
    `<h2>${e(t("about.step2"))}</h2>`,
    p(e(t("about.step2Body"))),
    li(["about.tip1", "about.tip2", "about.tip3", "about.tip4"]),
    `<h2>${e(t("about.step3"))}</h2>`,
    p(e(t("about.step3Body"))),
    `<h2>${e(t("about.modes"))}</h2>`,
    `<ul>${modes}<li>${richHtml("about.regionMode")}</li></ul>`,
    p(e(t("about.modesNote"))),
    `<h2>${e(t("about.memory"))}</h2>`,
    p(e(t("about.memoryBody"))),
    `<h2>${e(t("about.manners"))}</h2>`,
    li(["about.manner1", "about.manner2", "about.manner3", "about.manner4"]),
    p(richHtml("about.more")),
    `<h2 id="operator">${e(t("about.operator"))}</h2>`,
    p(e(t("about.operatorBody", { site: s }))),
    p(e(DISCLAIMER)),
    p(richHtml("about.contact")),
    `</article>`,
  ].join("");
}

export function faqBody() {
  const items = FAQ_IDS.map(
    (id) => `<section><h2>${e(t("faq.q", { q: t(`faq.${id}.q` as MessageKey) }))}</h2>${p(richHtml(`faq.${id}.a` as MessageKey))}</section>`,
  ).join("");
  return `<article class="panel prose"><h1>${e(t("faq.title"))}</h1>${items}</article>`;
}

export function legalBody(site: PrerenderSite, doc: "terms" | "privacy") {
  const sections: LegalSection[] = doc === "terms" ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  const k = (s: string) => `${doc}.${s}` as MessageKey;
  const contact = site.contactEmail
    ? p(richHtml("legal.mail", { email: `<mail>${site.contactEmail}</mail>` }))
    : p(e(t("legal.noContact")), "muted");
  const body = sections
    .map((s) => {
      const offset = s.disclaimerFirst ? 1 : 0;
      const count = (s.items ?? 0) - offset;
      const items = s.items
        ? `<ol>${s.disclaimerFirst ? `<li>${e(DISCLAIMER)}</li>` : ""}${Array.from({ length: count }, (_, i) => `<li>${richHtml(k(`${s.n}.${i + 1 + offset}`))}</li>`).join("")}</ol>`
        : "";
      return `<section><h2${s.id ? ` id="${s.id}"` : ""}>${e(t(k(`${s.n}.title`)))}</h2>${s.lead ? p(richHtml(k(`${s.n}.lead`))) : ""}${items}${s.contact ? contact : ""}</section>`;
    })
    .join("");
  return [
    `<article class="panel prose"><h1>${e(t(k("title")))}</h1>`,
    p(e(t(k("intro"), { site: site.siteName }))),
    body,
    p(`${e(t("legal.enacted", { date: LEGAL_ENACTED }))}<br>${e(t("legal.revised", { date: LEGAL_REVISED }))}`, "muted small"),
    `</article>`,
  ].join("");
}

/** 絵の一覧（サムネイルとリンク） */
export function artGrid(items: PrerenderArt[]) {
  if (items.length === 0) return p(e(t("common.empty")), "muted");
  const li = items
    .map(
      (a) =>
        `<li><a href="/s/${e(a.id)}"><img src="${e(a.imageUrl)}" alt="${e(t("common.drawingAlt", { name: a.pokemonName }))}" width="160" height="160" loading="lazy" decoding="async"><span>${e(a.pokemonName)}</span></a><span class="muted small">${e(a.nickname || t("common.anonymous"))}</span></li>`,
    )
    .join("");
  return `<ul class="prerender-grid">${li}</ul>`;
}

/** ホーム：サイトの説明・遊び方の要点・最近の絵 */
export function homeBody(site: PrerenderSite, recent: PrerenderArt[]) {
  const s = site.siteName;
  return [
    `<section class="panel prose">`,
    `<h1>${e(s)} — ${e(t("site.tagline"))}</h1>`,
    p(e(t("site.description", { site: s }))),
    p(e(t("about.intro", { site: s }))),
    p(richHtml("homePage.howto")),
    `</section>`,
    `<section class="panel"><h2>${e(t("homePage.recent"))}</h2>${artGrid(recent)}<p><a href="/recent">${e(t("common.loadMore"))}</a></p></section>`,
  ].join("");
}

/** 一覧のページ（最近の投稿・迷子のバトン・ずかん）：見出しと説明と中身 */
export function listBody(title: string, description: string, content: string) {
  return `<section class="panel"><h1>${e(title)}</h1>${p(e(description))}${content}</section>`;
}

/** ずかん：絵のあるポケモンへのリンク */
export function dexLinks(entries: { id: number; name: string; count: number }[]) {
  if (entries.length === 0) return p(e(t("common.empty")), "muted");
  return `<ul class="prerender-dex">${entries
    .map((x) => `<li><a href="/p/${x.id}">No.${String(x.id).padStart(4, "0")} ${e(x.name)}</a>（${x.count}）</li>`)
    .join("")}</ul>`;
}

/** 絵のページ：大きな絵・説明・前後のポケモン */
export function detailBody(a: {
  title: string;
  description: string;
  imageUrl: string;
  pokemonId: number;
  pokemonName: string;
  nickname: string | null;
  createdAt: string;
  parent: { id: string; name: string } | null;
}) {
  return [
    `<article class="panel">`,
    `<h1>${e(a.title)}</h1>`,
    `<p><img src="${e(a.imageUrl)}" alt="${e(t("common.drawingAlt", { name: a.pokemonName }))}" width="512" height="512" style="max-width:100%;height:auto"></p>`,
    p(e(a.description)),
    p(`${e(a.nickname || t("common.anonymous"))} ・ ${e(a.createdAt.slice(0, 10))}`, "muted small"),
    a.parent ? p(`← <a href="/s/${e(a.parent.id)}">${e(t("common.drawingAlt", { name: a.parent.name }))}</a>`) : "",
    p(`<a href="/p/${a.pokemonId}">${e(t("pokemonPage.title", { name: a.pokemonName }))}</a>`),
    `</article>`,
  ].join("");
}

/** ポケモン別のページ */
export function pokemonBody(a: { name: string; region: string | null; count: number; items: PrerenderArt[] }) {
  const intro = t("pokemonPage.intro", { region: a.region ? t("pokemonPage.introRegion", { region: a.region }) : "", name: a.name });
  return [
    `<section class="panel">`,
    `<h1>${e(t("pokemonPage.title", { name: a.name }))}</h1>`,
    p(e(intro)),
    a.count > 0 ? p(richHtml("pokemonPage.count", { n: a.count })) : p(e(t("pokemonPage.empty")), "muted"),
    a.count > 0 ? artGrid(a.items) : "",
    `</section>`,
  ].join("");
}
