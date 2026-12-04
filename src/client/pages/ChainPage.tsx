import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import { LikeButton } from "../components/LikeButton";
import { MemoryTag } from "../components/MemoryTag";
import { PinchTag } from "../components/HoleCard";
import { ShareMenu, shareTextFor, shareUrlForSubmission } from "../components/ShareMenu";
import { ChainImageButton } from "../components/ChainImageButton";
import type { LineageData } from "../../shared/types";

/** リレーのつながりを、最初の絵から順に縦に並べて見るページ */
export function ChainPage() {
  const { id = "" } = useParams();
  const { data, error } = useApi<LineageData>(`/s/${id}/lineage`);
  useTitle(data ? `リレーのつながり（${data.items.length}匹）— ${config.siteName}` : null);

  useEffect(() => {
    if (location.hash === "#current") document.getElementById("current")?.scrollIntoView({ block: "center" });
  }, [data]);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;
  const last = data.items[data.items.length - 1];

  return (
    <div className="chain">
      <div className="panel center">
        <span className="theme-tag big">{data.theme.name}</span>
        <h1 className="title">リレーのつながり</h1>
        <p className="muted">
          最初の絵から順に <strong>{data.items.length}匹</strong>。枝分かれしているところは、いちばん先まで続いている枝をたどっています。
        </p>
        <div className="row chain-actions">
          {data.items.length > 3 && (
            <a className="btn btn-small btn-ghost" href="#current">
              見ていた絵へ ↓
            </a>
          )}
          <ChainImageButton data={data} chainUrl={`${config.siteOrigin || location.origin}/s/${id}/chain`} />
        </div>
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
                {isCurrent && <span className="chain-here">見ていた絵</span>}
              </div>
              {it.hidden && it.fillable ? (
                <div className="chain-img is-hidden chain-fill">
                  <span>この絵は見られなくなりました</span>
                  <Link className="btn btn-small" to={`/s/${it.id}/fill`}>
                    「{it.pokemon.name}」を描いて穴を埋める
                  </Link>
                </div>
              ) : it.hidden ? (
                <div className="chain-img is-hidden">この絵は非表示になっています</div>
              ) : (
                <Link to={`/s/${it.id}`}>
                  <img className="chain-img" src={it.imageUrl} alt={`${it.pokemon.name}の絵`} loading="lazy" width={512} height={512} />
                </Link>
              )}
              {!it.hidden && (
                <div className="chain-foot">
                  <LikeButton id={it.id} count={it.likeCount} />
                  <ShareMenu url={shareUrlForSubmission(it.id)} text={shareTextFor(it.pokemon.name, it.nextName, it.theme.slug)} />
                  <span className="chain-by">{it.nickname ?? "名無しのトレーナー"}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="panel center">
        {data.lastHasNext && !last.hidden ? (
          <>
            <p>このリレーはまだ続いています。</p>
            <Link className="btn btn-big" to={`/s/${last.id}`}>
              「{last.pokemon.name}」の続きを描く
            </Link>
          </>
        ) : data.lastHasNext ? null : (
          <p>🏁 最後のポケモンまでたどり着いたリレーです！</p>
        )}
        <p>
          <Link to={`/s/${id}`}>見ていた絵のページへ戻る</Link>
        </p>
      </div>
      <AdSlot placement="chain" show={data.adsAllowed} name="一本道（大きく見る）：一番下" />
    </div>
  );
}
