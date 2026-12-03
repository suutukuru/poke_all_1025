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
  useTitle(data ? `「${data.pokemon.name}」の絵（${data.depth}匹目）— ${config.siteName}` : null);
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
        <img className="detail-img" src={data.imageUrl} alt={`${data.pokemon.name}の絵`} width={512} height={512} />
        <PokemonLinks dex={data.pokemon.id} name={data.pokemon.name} songUrl={data.songMoment?.url} />
        <div className="detail-actions">
          <LikeButton id={data.id} count={data.likeCount} size="big" />
          <ShareMenu url={shareUrl} text={shareText} size="big" />
          <span className="muted small detail-by">
            {data.nickname ?? "名無しのトレーナー"}
            <br />
            {formatDate(data.createdAt)}
          </span>
        </div>
      </div>

      <section className="detail-section">
        <h2 className="section-title">
          ここまでの一本道{lineage && `（${path.length}匹）`}
          <Link to={`/s/${data.id}/chain#current`} className="more">
            大きく見る ▶
          </Link>
        </h2>
        {lineage ? (
          <Strip
            ariaLabel="ここまでの一本道"
            align="end"
            items={path.map((it, i) => ({
              id: it.id,
              label: `#${i + 1}`,
              name: it.pokemon.name,
              imageUrl: it.hidden ? null : it.imageUrl,
              fillable: it.hidden && it.fillable,
              current: i === path.length - 1,
            }))}
          />
        ) : (
          <p className="muted small">読み込み中…</p>
        )}
      </section>

      <section className="detail-section">
        <h2 className="section-title">この絵から伸びた枝（{data.children.length}）</h2>
        {data.children.length > 0 ? (
          <Strip
            ariaLabel="この絵から伸びた枝"
            items={data.children.map((c, i) => ({
              id: c.id,
              label: `#${data.depth + 1}-${branchLetter(i)}`,
              name: c.pokemon.name,
              imageUrl: c.imageUrl,
            }))}
          />
        ) : (
          <p className="muted small">
            {data.next
              ? `まだ枝はありません。「${data.next.name}」を描いて、最初の枝を伸ばそう！`
              : free
                ? "まだ枝はありません。好きなポケモンを描いて、最初の枝を伸ばそう！"
                : "ここがゴールです。"}
          </p>
        )}
      </section>

      <AdSlot placement="detail" show={data.adsAllowed} name="絵の詳細：伸びた枝とシェアの間" />

      <section className="detail-section">
        <h2 className="section-title">シェアする</h2>
        <ShareButtons url={shareUrl} text={shareText} />
      </section>

      <div className="center">
        <ReportButton submissionId={data.id} />
        <DeleteOwnButton submissionId={data.id} />
      </div>

      <div className="sticky-bar">
        {data.next || free ? (
          <Link className="btn btn-big sticky-btn" to={`/r/${data.shareToken}/draw`}>
            {data.next ? `「${data.next.name}」を描く` : "続きを描く（ポケモンは自由）"}
            <span className="sticky-sub">#{data.depth + 1}</span>
          </Link>
        ) : (
          <p className="sticky-goal">🏁 このリレーはゴールまでつながりました</p>
        )}
      </div>
    </div>
  );
}
