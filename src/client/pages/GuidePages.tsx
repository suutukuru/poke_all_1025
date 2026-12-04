import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { config } from "../config";
import { useTitle } from "../hooks";
import { Rich, t, type MessageKey } from "../i18n";
import { DISCLAIMER, HASHTAG } from "../../shared/constants";
import { THEME_LIST } from "../../shared/themes";

/** 文中のリンクやタグ（<batons>…</batons> など）を、実際のリンクにする */
export const LINK_TAGS: Record<string, (s: string) => ReactNode> = {
  b: (s) => <strong>{s}</strong>,
  batons: (s) => <Link to="/batons">{s}</Link>,
  terms: (s) => <Link to="/terms">{s}</Link>,
  privacy: (s) => <Link to="/privacy">{s}</Link>,
  faq: (s) => <Link to="/faq">{s}</Link>,
  about: (s) => <Link to="/about">{s}</Link>,
  contact: (s) => <Link to="/terms#contact">{s}</Link>,
  streamers: (s) => <Link to="/streamers">{s}</Link>,
};

/** 遊び方と運営者情報 */
export function AboutPage() {
  useTitle(`${t("about.title")} — ${config.siteName}`);
  const mainThemes = THEME_LIST.filter((th) => th.group === "main");
  const site = config.siteName;
  return (
    <article className="panel prose">
      <h1>{t("about.heading", { site })}</h1>
      <p>{t("about.intro", { site })}</p>

      <h2>{t("about.step1")}</h2>
      <p>
        <Rich k="about.step1Body" tags={LINK_TAGS} />
      </p>
      <p>{t("about.step1New")}</p>

      <h2>{t("about.step2")}</h2>
      <p>{t("about.step2Body")}</p>
      <ul>
        <li>{t("about.tip1")}</li>
        <li>{t("about.tip2")}</li>
        <li>{t("about.tip3")}</li>
        <li>{t("about.tip4")}</li>
      </ul>

      <h2>{t("about.step3")}</h2>
      <p>{t("about.step3Body")}</p>

      <h2>{t("about.modes")}</h2>
      <ul>
        {mainThemes.map((th) => (
          <li key={th.slug}>
            <strong>{th.name}</strong>：{th.description}
          </li>
        ))}
        <li>
          <Rich k="about.regionMode" tags={LINK_TAGS} />
        </li>
      </ul>
      <p>{t("about.modesNote")}</p>

      <h2>{t("about.memory")}</h2>
      <p>{t("about.memoryBody")}</p>

      <h2>{t("about.manners")}</h2>
      <ul>
        <li>{t("about.manner1")}</li>
        <li>{t("about.manner2")}</li>
        <li>{t("about.manner3")}</li>
        <li>{t("about.manner4")}</li>
      </ul>
      <p>
        <Rich k="about.more" tags={LINK_TAGS} />
      </p>
      <p>
        <Rich k="about.streamers" tags={LINK_TAGS} />
      </p>

      <h2 id="operator">{t("about.operator")}</h2>
      <p>{t("about.operatorBody", { site })}</p>
      <p>{DISCLAIMER}</p>
      <p>
        <Rich k="about.contact" tags={LINK_TAGS} />
      </p>
    </article>
  );
}

const FAQ_IDS = ["cost", "skill", "which", "branch", "draft", "delete", "updates", "hidden", "hole", "nickname", "stream", "official", "ads"] as const;

export function FaqPage() {
  useTitle(`${t("faq.title")} — ${config.siteName}`);
  return (
    <article className="panel prose">
      <h1>{t("faq.title")}</h1>
      {FAQ_IDS.map((id) => (
        <section key={id}>
          <h2>{t("faq.q", { q: t(`faq.${id}.q` as MessageKey) })}</h2>
          <p>
            <Rich k={`faq.${id}.a` as MessageKey} tags={LINK_TAGS} />
          </p>
        </section>
      ))}
      <p className="muted small">
        <Link to="/about">{t("about.title")}</Link> ・ <Link to="/terms">{t("footer.terms")}</Link> ・{" "}
        <Link to="/privacy">{t("footer.privacy")}</Link>
      </p>
    </article>
  );
}

/** 配信者・動画投稿者の方へ */
export function StreamersPage() {
  useTitle(`${t("streamers.title")} — ${config.siteName}`);
  const site = config.siteName;
  const list = (keys: MessageKey[]) => (
    <ul>
      {keys.map((k) => (
        <li key={k}>
          <Rich k={k} tags={LINK_TAGS} vars={{ site, tag: HASHTAG }} />
        </li>
      ))}
    </ul>
  );
  return (
    <article className="panel prose">
      <h1>{t("streamers.title")}</h1>
      <p>
        <Rich k="streamers.lead" tags={LINK_TAGS} vars={{ site }} />
      </p>

      <h2>{t("streamers.ok")}</h2>
      {list(["streamers.ok1", "streamers.ok2", "streamers.ok3"])}

      <h2>{t("streamers.ask")}</h2>
      {list(["streamers.ask1", "streamers.ask2", "streamers.ask3", "streamers.ask4"])}

      <h2>{t("streamers.ideas")}</h2>
      {list(["streamers.idea1", "streamers.idea2", "streamers.idea3", "streamers.idea4"])}

      <h2>{t("streamers.tips")}</h2>
      {list(["streamers.tip1", "streamers.tip2", "streamers.tip3", "streamers.tip4"])}

      <p>
        <Rich k="streamers.contact" tags={LINK_TAGS} />
      </p>
    </article>
  );
}
