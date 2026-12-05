import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { config } from "../config";
import { useTitle } from "../hooks";
import { Rich, t, type MessageKey } from "../i18n";
import { DISCLAIMER } from "../../shared/constants";

// 文言は辞書（src/shared/i18n/ja.ts の terms.* と privacy.*）にある。
// 条ごとに、前書き（lead）と箇条書き（1, 2, …）のどちらか、または両方を持つ。

const TAGS: Record<string, (s: string) => ReactNode> = {
  b: (s) => <strong>{s}</strong>,
  ads: (s) => (
    <a href={t("legal.adsUrl")} target="_blank" rel="noopener noreferrer">
      {s}
    </a>
  ),
};

const ENACTED = "2026年12月2日";
const REVISED = "2026年12月5日";

interface Section {
  /** 条の番号（キーの一部） */
  n: number;
  /** 前書きの段落があるか */
  lead?: boolean;
  /** 箇条書きの数 */
  items?: number;
  /** 箇条書きの先頭に差し込む項目（辞書の外の文言） */
  first?: ReactNode;
  /** 見出しのアンカー */
  id?: string;
  /** 最後に窓口を出す */
  contact?: boolean;
}

const TERMS: Section[] = [
  { n: 1, items: 3, first: DISCLAIMER },
  { n: 2, items: 3 },
  { n: 3, items: 4 },
  { n: 4, items: 4 },
  { n: 5, items: 2 },
  { n: 6, lead: true, items: 8 },
  { n: 7, lead: true },
  { n: 8, lead: true },
  { n: 9, lead: true },
  { n: 10, items: 2 },
  { n: 11, lead: true, id: "contact", contact: true },
  { n: 12, lead: true },
];

const PRIVACY: Section[] = [
  { n: 1, items: 6 },
  { n: 2, lead: true },
  { n: 3, items: 3 },
  { n: 4, items: 3 },
  { n: 5, lead: true },
  { n: 6, lead: true, contact: true },
  { n: 7, lead: true },
];

function Contact() {
  return config.contactEmail ? (
    <p>
      <Rich k="legal.mail" tags={{ mail: (s) => <a href={`mailto:${s}`}>{s}</a> }} vars={{ email: `<mail>${config.contactEmail}</mail>` }} />
    </p>
  ) : (
    <p className="muted">{t("legal.noContact")}</p>
  );
}

function LegalDoc({ doc, sections, other }: { doc: "terms" | "privacy"; sections: Section[]; other: { to: string; label: string } }) {
  const site = config.siteName;
  const k = (s: string) => `${doc}.${s}` as MessageKey;
  return (
    <article className="panel prose">
      <h1>{t(k("title"))}</h1>
      <p>{t(k("intro"), { site })}</p>
      {sections.map((s) => {
        // 1条目の「本サイトはファンサイトです」のように、辞書の外の項目を先頭に入れるときは番号を1つずらす
        const offset = s.first ? 1 : 0;
        const count = (s.items ?? 0) - offset;
        return (
          <section key={s.n}>
            <h2 id={s.id}>{t(k(`${s.n}.title`))}</h2>
            {s.lead && (
              <p>
                <Rich k={k(`${s.n}.lead`)} tags={TAGS} />
              </p>
            )}
            {s.items ? (
              <ol>
                {s.first && <li>{s.first}</li>}
                {Array.from({ length: count }, (_, i) => (
                  <li key={i}>
                    <Rich k={k(`${s.n}.${i + 1 + offset}`)} tags={TAGS} />
                  </li>
                ))}
              </ol>
            ) : null}
            {s.contact && <Contact />}
          </section>
        );
      })}
      <p className="muted small">
        {t("legal.enacted", { date: ENACTED })}
        <br />
        {t("legal.revised", { date: REVISED })}
      </p>
      <p className="muted small">
        <Link to={other.to}>{other.label}</Link>
      </p>
    </article>
  );
}

export function TermsPage() {
  useTitle(`${t("terms.title")} — ${config.siteName}`);
  return <LegalDoc doc="terms" sections={TERMS} other={{ to: "/privacy", label: t("privacy.title") }} />;
}

export function PrivacyPage() {
  useTitle(`${t("privacy.title")} — ${config.siteName}`);
  return <LegalDoc doc="privacy" sections={PRIVACY} other={{ to: "/terms", label: t("terms.title") }} />;
}

export function NotFoundPage() {
  useTitle(`${t("notFound.title")} — ${config.siteName}`);
  return (
    <div className="error-view">
      <p className="error-emoji">🔍</p>
      <p>{t("notFound.body")}</p>
      <Link to="/" className="btn btn-ghost">
        {t("common.home")}
      </Link>
    </div>
  );
}
