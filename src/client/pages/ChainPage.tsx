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

/** リレーのつながりを、最初の絵から順に縦に並べて見るページ */
export function ChainPage() {
  const { id = "" } = useParams();
  const { data, error } = useApi<LineageData>(`/s/${id}/lineage`);
  useTitle(data ? `リレーのつながり（${data.items.length}匹）— ${config.siteName}` : null);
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
  const last = data.items[data.items.length - 1];

  return (
    <div className="chain">
      <div className="panel center">
        <span className="theme-tag big">{data.theme.name}</span>
        <h1 className="title">リレーのつながり</h1>
        <p className="muted">
          最初の絵から順に <strong>{data.items.length}匹</strong>。枝分かれしているところは、いちばん先まで続いている枝をたどっています。
        </p>
        {data.items.length > 3 && (
          <a className="btn btn-small btn-ghost" href="#current">
            見ていた絵へ ↓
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

      <div className="sticky-bar chain-sticky">
        <button type="button" className="btn btn-big sticky-btn" onClick={() => setShowImage(true)}>
          📸 画像でシェア
          <span className="sticky-sub">{data.items.length}匹を1枚に</span>
        </button>
        {data.lastHasNext && !last.hidden && (
          <Link className="btn btn-big btn-ghost sticky-btn" to={`/s/${last.id}`}>
            続きを描く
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
