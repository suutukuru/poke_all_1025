import { useState } from "react";
import { Link } from "react-router-dom";
import { ModeModal } from "../components/ModeModal";
import { isFreeTheme } from "../../shared/themes";
import { FeaturedRelays } from "../components/FeaturedRelays";
import { load, loadFromMemory, save, saveFromMemory } from "../storage";
import { MemoryTag } from "../components/MemoryTag";
import { useApi, useTitle } from "../hooks";
import { SubmissionCard, SubmissionGrid } from "../components/SubmissionGrid";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { HoleList } from "../components/HoleCard";
import { config } from "../config";
import type { HomeData } from "../../shared/types";
import { Rich, t } from "../i18n";

export function HomePage() {
  const { data, error } = useApi<HomeData>("/home");
  const [modeSlug, setModeSlug] = useState(() => load("uroboe.mode") ?? "allstars");
  const [showModes, setShowModes] = useState(false);
  const [fromMemory, setFromMemory] = useState(loadFromMemory);
  useTitle(`${config.siteName} — ${t("site.tagline")}`);

  if (error) return <ErrorView message={error.message} />;
  if (!data) return <Loading />;
  const { progress } = data;
  if (progress.total === 0) {
    return (
      <div className="panel center">
        <h1 className="title">{t("homePage.preparing")}</h1>
        <p>{t("homePage.preparingNote")}</p>
      </div>
    );
  }
  const ready = data.themes.filter((th) => th.total > 0 && (th.first || isFreeTheme(th.slug)));
  const mode = ready.find((th) => th.slug === modeSlug) ?? ready.find((th) => th.slug === "allstars") ?? ready[0];

  return (
    <div className="home">
      <FeaturedRelays featured={data.featured} />

      <p className="muted small home-howto">
        <Rich k="homePage.howto" tags={{ link: (s) => <Link to="/about">{s}</Link> }} />
      </p>

      <h2 className="home-label">{t("homePage.continue")}</h2>
      <p className="muted small home-label-note">{t("homePage.continueNote")}</p>

      <section>
        <h3 className="section-title">
          {t("homePage.recent")} <Link to="/recent" className="more">{t("common.loadMore")}</Link>
        </h3>
        <SubmissionGrid items={data.recent} empty={t("homePage.recentEmpty")} />
        {data.recent.length > 0 && (
          <p className="daily-link">
            <Link to="/daily">{t("daily.link")}</Link>
          </p>
        )}
      </section>

      {data.holes.length > 0 && (
        <section>
          <h3 className="section-title">
            {t("homePage.holes")} <Link to="/batons" className="more">{t("common.loadMore")}</Link>
          </h3>
          <p className="muted small">{t("homePage.holesNote")}</p>
          <HoleList items={data.holes} />
        </section>
      )}

      <section>
        <h3 className="section-title">
          {t("homePage.batons")} <Link to="/batons" className="more">{t("common.loadMore")}</Link>
        </h3>
        <p className="muted small">{t("homePage.batonsNote")}</p>
        <SubmissionGrid items={data.batons} empty={t("homePage.batonsEmpty")} />
      </section>

      <h2 className="home-label">{t("homePage.start")}</h2>
      {mode && (mode.first || isFreeTheme(mode.slug)) && (
        <div className="start-box">
          <span className="start-mode">
            <Rich k="homePage.mode" vars={{ name: mode.name }} tags={{ b: (s) => <strong>{s}</strong> }} />
            {fromMemory && <MemoryTag />}
          </span>
          {mode.first ? (
            <Link className="btn start-btn" to={`/p/${mode.first.id}/draw?theme=${mode.slug}`}>
              {t("homePage.drawFirst", { name: mode.first.name })}
            </Link>
          ) : (
            <Link className="btn start-btn" to="/free/draw">
              {t("homePage.drawFree")}
            </Link>
          )}
          <button type="button" className="link-button mode-change" onClick={() => setShowModes(true)}>
            {t("homePage.changeMode")}
          </button>
        </div>
      )}
      {showModes && (
        <ModeModal
          themes={data.themes}
          current={mode?.slug ?? "allstars"}
          onSelect={(slug) => {
            setModeSlug(slug);
            save("uroboe.mode", slug);
            setShowModes(false);
          }}
          onClose={() => setShowModes(false)}
          fromMemory={fromMemory}
          onFromMemory={(v) => {
            setFromMemory(v);
            saveFromMemory(v);
          }}
        />
      )}

      <AdSlot placement="home" show={data.adsAllowed} name="ホーム：さいしょからはじめると長く続いているバトンの間" />

      {data.longest.length > 0 && (
        <section>
          <h3 className="section-title">{t("homePage.longest")}</h3>
          <ol className="ranking">
            {data.longest.map((s, i) => (
              <li key={s.id}>
                <span className="rank">{i + 1}</span>
                <SubmissionCard s={s} />
                <span className="rank-length">{t("homePage.longestLen", { n: s.depth })}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
