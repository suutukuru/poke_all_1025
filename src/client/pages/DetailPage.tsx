import { Link, useParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { SubmissionGrid } from "../components/SubmissionGrid";
import { ShareButtons, shareUrlFor } from "../components/ShareButtons";
import { ReportButton } from "../components/ReportButton";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { SubmissionDetail } from "../../shared/types";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

export function DetailPage() {
  const { id = "" } = useParams();
  const { data, error } = useApi<SubmissionDetail>(`/s/${id}`);
  useTitle(data ? `うろ覚えの「${data.pokemon.name}」— ${config.siteName}` : null);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;

  return (
    <div className="detail">
      <div className="panel center">
        <p className="landing-head">
          <span className="badge badge-big">{data.depth}代目</span>
          <Link to={`/p/${data.pokemon.id}`}>
            <strong>「{data.pokemon.name}」</strong>
          </Link>
        </p>
        <img className="hero-img" src={data.imageUrl} alt={`うろ覚えの${data.pokemon.name}`} width={512} height={512} />
        <p className="muted small">
          {data.nickname ?? "名無しのトレーナー"} ・ {formatDate(data.createdAt)}
        </p>
        {data.hasNext ? (
          <Link className="btn btn-big" to={`/r/${data.shareToken}`}>
            この絵の続き（{data.depth + 1}代目）を描く
          </Link>
        ) : (
          <p>🏁 最後のポケモンです！</p>
        )}
      </div>

      <AdSlot show={data.adsAllowed} />

      <section className="panel">
        <h2 className="section-title">つながり</h2>
        {data.parent ? (
          <div className="relation">
            <span className="muted">ひとつ前（{data.parent.depth}代目）</span>
            <Link to={`/s/${data.parent.id}`} className="relation-card">
              <img src={data.parent.imageUrl} alt={`うろ覚えの${data.parent.pokemon.name}`} width={96} height={96} loading="lazy" />
              <span>{data.parent.pokemon.name}</span>
            </Link>
          </div>
        ) : (
          <p className="muted">この絵がリレーのスタートです。</p>
        )}
        <h3 className="sub-title">この絵から続いた絵（{data.childCount}）</h3>
        <SubmissionGrid items={data.children} empty="まだ続きはありません。最初につなぐのはあなたかも！" />
      </section>

      <section className="panel">
        <h2 className="section-title">シェアする</h2>
        <ShareButtons url={shareUrlFor(data.shareToken)} text={`うろ覚えの「${data.pokemon.name}」（${data.depth}代目）次は何のポケモン？👇`} />
      </section>

      <div className="center">
        <ReportButton submissionId={data.id} />
      </div>
    </div>
  );
}
