import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { config } from "../config";
import { useTitle } from "../hooks";
import { Rich, t, type MessageKey } from "../i18n";
import { DISCLAIMER } from "../../shared/constants";
import { LEGAL_ENACTED, LEGAL_REVISED, PRIVACY_SECTIONS, TERMS_SECTIONS, type LegalSection } from "../../shared/legal";

// 文言は辞書（src/shared/i18n/ja.ts の terms.* と privacy.*）、条の組み立ては src/shared/legal.ts にある。
// サーバーが HTML に入れる本文（src/worker/lib/prerender.ts）も同じ組み立てを使う。

const TAGS: Record<string, (s: string) => ReactNode> = {
  b: (s) => <strong>{s}</strong>,
  ads: (s) => (
    <a href={t("legal.adsUrl")} target="_blank" rel="noopener noreferrer">
      {s}
    </a>
  ),
};

function Contact() {
  return config.contactEmail ? (
    <p>
      <Rich k="legal.mail" tags={{ mail: (s) => <a href={`mailto:${s}`}>{s}</a> }} vars={{ email: `<mail>${config.contactEmail}</mail>` }} />
    </p>
  ) : (
    <p className="muted">{t("legal.noContact")}</p>
  );
}

function LegalDoc({ doc, sections, other }: { doc: "terms" | "privacy"; sections: LegalSection[]; other: { to: string; label: string } }) {
  const site = config.siteName;
  const k = (s: string) => `${doc}.${s}` as MessageKey;
  return (
    <article className="panel prose">
      <h1>{t(k("title"))}</h1>
      <p>{t(k("intro"), { site })}</p>
      {sections.map((s) => {
        // 1条目の「本サイトはファンサイトです」のように、辞書の外の項目を先頭に入れるときは番号を1つずらす
        const offset = s.disclaimerFirst ? 1 : 0;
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
                {s.disclaimerFirst && <li>{DISCLAIMER}</li>}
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
        {t("legal.enacted", { date: LEGAL_ENACTED })}
        <br />
        {t("legal.revised", { date: LEGAL_REVISED })}
      </p>
      <p className="muted small">
        <Link to={other.to}>{other.label}</Link>
      </p>
    </article>
  );
}

export function TermsPage() {
  useTitle(`${t("terms.title")} — ${config.siteName}`);
  return <LegalDoc doc="terms" sections={TERMS_SECTIONS} other={{ to: "/privacy", label: t("privacy.title") }} />;
}

export function PrivacyPage() {
  useTitle(`${t("privacy.title")} — ${config.siteName}`);
  return <LegalDoc doc="privacy" sections={PRIVACY_SECTIONS} other={{ to: "/terms", label: t("terms.title") }} />;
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
