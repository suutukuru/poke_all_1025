import { Link } from "react-router-dom";
import type { SubmissionSummary } from "../../shared/types";

export function SubmissionCard({ s, showName = true, to }: { s: SubmissionSummary; showName?: boolean; to?: string }) {
  return (
    <Link to={to ?? `/s/${s.id}`} className="card">
      <img src={s.imageUrl} alt={`うろ覚えの${s.pokemon.name}`} loading="lazy" width={512} height={512} />
      <span className="card-meta">
        {showName && <strong className="card-name">{s.pokemon.name}</strong>}
        <span className="theme-tag" title={`テーマ：${s.theme.name}`}>
          {s.theme.name}
        </span>
      </span>
      {s.nickname && <span className="card-nick">{s.nickname}</span>}
    </Link>
  );
}

export function SubmissionGrid({ items, showName = true, empty }: { items: SubmissionSummary[]; showName?: boolean; empty?: string }) {
  if (items.length === 0) return <p className="muted">{empty ?? "まだありません"}</p>;
  return (
    <div className="grid">
      {items.map((s) => (
        <SubmissionCard key={s.id} s={s} showName={showName} />
      ))}
    </div>
  );
}

export function LoadMore({ onClick, loading, done }: { onClick: () => void; loading: boolean; done: boolean }) {
  if (done) return null;
  return (
    <div className="center">
      <button type="button" className="btn btn-ghost" onClick={onClick} disabled={loading}>
        {loading ? "読み込み中…" : "もっと見る"}
      </button>
    </div>
  );
}
