import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import { LikeButton } from "../components/LikeButton";
import { MemoryTag } from "../components/MemoryTag";
import { PinchTag } from "../components/HoleCard";
import { ShareMenu, shareTextFor, shareUrlForSubmission } from "../components/ShareMenu";
import { ChainImageModal } from "../components/ChainImageButton";
import type { LineageData } from "../../shared/types";
import { Rich, t } from "../i18n";

/** リレーのつながりを、最初の絵から順に縦に並べて見るページ */
export function ChainPage() {
  const { id = "" } = useParams();
  const { data, error } = useApi<LineageData>(`/s/${id}/lineage`);
  useTitle(data ? `${t("chainPage.titleCount", { n: data.items.length })} — ${config.siteName}` : null);
  const [showImage, setShowImage] = useState(false);

  // 下に固定のボタン列があるぶん、フッターに余白をとる
  useEffect(() => {
    document.documentElement.classList.add("has-sticky-bar");
    return () => document.documentElement.classList.remove("has-sticky-bar");
  }, []);

  useEffect(() => {
    if (location.hash === "#current") document.getElementById("current")?.scrollIntoView({ block: "center" });
  }, [data]);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;
  // 続きは最後の公開中の絵から（先端の絵が消されていても、その前から続けられる）
  const last = [...data.items].reverse().find((it) => !it.hidden) ?? data.items[data.items.length - 1];

  return (
    <div className="chain">
      <div className="panel center">
        <span className="theme-tag big">{data.theme.name}</span>
        <h1 className="title">{t("chainPage.title")}</h1>
        <p className="muted">
          <Rich k="chainPage.lead" vars={{ n: data.items.length }} tags={{ b: (s) => <strong>{s}</strong> }} />
        </p>
        {data.items.length > 3 && (
          <a className="btn btn-small btn-ghost" href="#current">
            {t("chainPage.jump")}
          </a>
        )}
      </div>

      <ol className="chain-list">
        {data.items.map((it, i) => {
          const isCurrent = i === data.currentIndex;
          return (
            <li key={it.id} id={isCurrent ? "current" : undefined} className={`chain-item${isCurrent ? " is-current" : ""}`}>
              <div className="chain-head">
                <span className="chain-no">{i + 1}</span>
                <strong className="chain-name">{it.pokemon.name}</strong>
                {!it.hidden && it.fromMemory && <MemoryTag />}
                {!it.hidden && it.pinchHitter && <PinchTag />}
                {isCurrent && <span className="chain-here">{t("chainPage.here")}</span>}
              </div>
              {it.hidden && it.fillable ? (
                <div className="chain-img is-hidden chain-fill">
                  <span>{t("chainPage.lost")}</span>
                  <Link className="btn btn-small" to={`/s/${it.id}/fill`}>
                    {t("chainPage.fill", { name: it.pokemon.name })}
                  </Link>
                </div>
              ) : it.hidden ? (
                <div className="chain-img is-hidden">{t(it.removed === "deleted" ? "chainPage.deleted" : "chainPage.hidden")}</div>
              ) : (
                <Link to={`/s/${it.id}`}>
                  <img className="chain-img" src={it.imageUrl} alt={t("common.drawingAlt", { name: it.pokemon.name })} loading="lazy" width={512} height={512} />
                </Link>
              )}
              {!it.hidden && (
                <div className="chain-foot">
                  <LikeButton id={it.id} count={it.likeCount} />
                  <ShareMenu url={shareUrlForSubmission(it.id)} text={shareTextFor(it.pokemon.name, it.nextName, it.theme.slug)} />
                  <span className="chain-by">{it.nickname ?? t("common.anonymous")}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="panel center">
        {data.lastHasNext && !last.hidden ? (
          <>
            <p>{t("chainPage.ongoing")}</p>
            <Link className="btn btn-big" to={`/s/${last.id}`}>
              {t("chainPage.drawNext", { name: last.pokemon.name })}
            </Link>
          </>
        ) : data.lastHasNext ? null : (
          <p>{t("chainPage.goal")}</p>
        )}
        <p>
          <Link to={`/s/${id}`}>{t("chainPage.back")}</Link>
        </p>
      </div>
      <AdSlot placement="chain" show={data.adsAllowed} name="一本道（大きく見る）：一番下" />

      <div className="sticky-bar chain-sticky">
        <button type="button" className="btn btn-big sticky-btn" onClick={() => setShowImage(true)}>
          {t("chainPage.imageShare")}
          <span className="sticky-sub">{t("chainPage.imageSub", { n: data.items.length })}</span>
        </button>
        {data.lastHasNext && !last.hidden && (
          <Link className="btn btn-big btn-ghost sticky-btn" to={`/s/${last.id}`}>
            {t("chainPage.continue")}
            <span className="sticky-sub">#{data.items.length + 1}</span>
          </Link>
        )}
      </div>
      {showImage && (
        <ChainImageModal data={data} chainUrl={`${config.siteOrigin || location.origin}/s/${id}/chain`} onClose={() => setShowImage(false)} />
      )}
    </div>
  );
}
