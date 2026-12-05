import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { PinchTag } from "../components/HoleCard";
import { useApi, useTitle } from "../hooks";
import { Strip, branchLetter } from "../components/Strip";
import { ShareButtons } from "../components/ShareButtons";
import { ShareMenu, shareTextFor, shareUrlForSubmission } from "../components/ShareMenu";
import { LikeButton } from "../components/LikeButton";
import { MemoryTag } from "../components/MemoryTag";
import { PokemonLinks } from "../components/PokemonLinks";
import { isFreeTheme } from "../../shared/themes";
import { ReportButton } from "../components/ReportButton";
import { DeleteOwnButton } from "../components/DeleteOwnButton";
import { recordView } from "../api";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { LineageData, SubmissionDetail } from "../../shared/types";
import { t } from "../i18n";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

/** 画面の下に常に出しておく「続きを描く」ボタンのぶん、フッターに余白を足す */
function useStickyBarSpace() {
  useEffect(() => {
    document.documentElement.classList.add("has-sticky-bar");
    return () => document.documentElement.classList.remove("has-sticky-bar");
  }, []);
}

export function DetailPage() {
  const { id = "" } = useParams();
  const { data, error } = useApi<SubmissionDetail>(`/s/${id}`);
  const { data: lineage } = useApi<LineageData>(`/s/${id}/lineage`);
  useTitle(data ? `${t("detailPage.title", { name: data.pokemon.name, depth: data.depth })} — ${config.siteName}` : null);
  useStickyBarSpace();
  const loadedId = data?.id;
  useEffect(() => {
    if (loadedId) recordView(loadedId);
  }, [loadedId]);

  if (error?.code === "replaced" && typeof error.data.replacedBy === "string") {
    return <Navigate to={`/s/${error.data.replacedBy}`} replace />;
  }
  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;

  // ここまでの一本道：最初の絵から、この絵まで
  const path = lineage ? lineage.items.slice(0, lineage.currentIndex + 1) : [];
  const shareText = shareTextFor(data.pokemon.name, data.next?.name ?? null, data.theme.slug);
  const free = isFreeTheme(data.theme.slug);
  const shareUrl = shareUrlForSubmission(data.id);

  return (
    <div className="detail">
      <div className="detail-main">
        <div className="detail-head">
          <span className="theme-tag">{data.theme.name}</span>
          {data.fromMemory && <MemoryTag />}
          {data.pinchHitter && <PinchTag />}
          <span className="detail-no">#{data.depth}</span>
          <Link to={`/p/${data.pokemon.id}`} className="detail-name">
            {data.pokemon.name}
          </Link>
        </div>
        <img className="detail-img" src={data.imageUrl} alt={t("common.drawingAlt", { name: data.pokemon.name })} width={512} height={512} />
        <PokemonLinks dex={data.pokemon.id} name={data.pokemon.name} songUrl={data.songMoment?.url} />
        <div className="detail-actions">
          <LikeButton id={data.id} count={data.likeCount} size="big" />
          <ShareMenu url={shareUrl} text={shareText} size="big" />
          <span className="muted small detail-by">
            {data.nickname ?? t("common.anonymous")}
            <br />
            {formatDate(data.createdAt)}
          </span>
        </div>
      </div>

      <section className="detail-section">
        <h2 className="section-title">
          {t("detailPage.lineage")}
          {lineage && t("detailPage.lineageCount", { n: path.length })}
          <Link to={`/s/${data.id}/chain#current`} className="more">
            {t("detailPage.big")}
          </Link>
        </h2>
        {lineage ? (
          <Strip
            ariaLabel={t("detailPage.lineage")}
            align="end"
            items={path.map((it, i) => ({
              id: it.id,
              label: `#${i + 1}`,
              name: it.pokemon.name,
              imageUrl: it.hidden ? null : it.imageUrl,
              fillable: it.hidden && it.fillable,
              removed: it.hidden ? it.removed : undefined,
              current: i === path.length - 1,
            }))}
          />
        ) : (
          <p className="muted small">{t("common.loading")}</p>
        )}
      </section>

      <section className="detail-section">
        <h2 className="section-title">{t("detailPage.branches", { n: data.children.length })}</h2>
        {data.children.length > 0 ? (
          <Strip
            ariaLabel={t("detailPage.branches", { n: data.children.length })}
            items={data.children.map((c, i) => ({
              id: c.id,
              label: `#${data.depth + 1}-${branchLetter(i)}`,
              name: c.pokemon.name,
              imageUrl: c.hidden ? null : c.imageUrl,
              fillable: c.hidden && c.fillable,
              removed: c.hidden ? c.removed : undefined,
            }))}
          />
        ) : (
          <p className="muted small">
            {data.next
              ? t("detailPage.noBranchNext", { name: data.next.name })
              : free
                ? t("detailPage.noBranchFree")
                : t("detailPage.goalHere")}
          </p>
        )}
      </section>

      <AdSlot placement="detail" show={data.adsAllowed} name="絵の詳細：伸びた枝とシェアの間" />

      <section className="detail-section">
        <h2 className="section-title">{t("detailPage.share")}</h2>
        <ShareButtons url={shareUrl} text={shareText} />
      </section>

      <div className="center">
        <ReportButton submissionId={data.id} />
        <DeleteOwnButton submissionId={data.id} />
      </div>

      <div className="sticky-bar">
        {data.next || free ? (
          <Link className="btn btn-big sticky-btn" to={`/r/${data.shareToken}/draw`}>
            {data.next ? t("detailPage.drawNext", { name: data.next.name }) : t("detailPage.drawFree")}
            <span className="sticky-sub">#{data.depth + 1}</span>
          </Link>
        ) : (
          <p className="sticky-goal">{t("detailPage.goal")}</p>
        )}
      </div>
    </div>
  );
}
