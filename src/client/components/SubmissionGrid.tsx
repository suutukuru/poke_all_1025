import { Link } from "react-router-dom";
import { LikeButton } from "./LikeButton";
import { MemoryTag } from "./MemoryTag";
import { ShareMenu, shareTextFor, shareUrlForSubmission } from "./ShareMenu";
import type { SubmissionSummary } from "../../shared/types";
import { t } from "../i18n";

export function SubmissionCard({ s, showName = true, to }: { s: SubmissionSummary; showName?: boolean; to?: string }) {
  return (
    <div className="card">
      <Link to={to ?? `/s/${s.id}`} className="card-link">
        <img src={s.imageUrl} alt={t("common.drawingAlt", { name: s.pokemon.name })} loading="lazy" width={512} height={512} />
        <span className="card-meta">
          {showName && <strong className="card-name">{s.pokemon.name}</strong>}
          <span className="theme-tag" title={t("common.themeTitle", { name: s.theme.name })}>
            {s.theme.name}
          </span>
          {s.fromMemory && <MemoryTag />}
        </span>
        {s.nickname && <span className="card-nick">{s.nickname}</span>}
      </Link>
      <div className="card-actions">
        <LikeButton id={s.id} count={s.likeCount} />
        <ShareMenu url={shareUrlForSubmission(s.id)} text={shareTextFor(s.pokemon.name, s.nextName, s.theme.slug)} />
      </div>
    </div>
  );
}

export function SubmissionGrid({ items, showName = true, empty }: { items: SubmissionSummary[]; showName?: boolean; empty?: string }) {
  if (items.length === 0) return <p className="muted">{empty ?? t("common.empty")}</p>;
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
        {loading ? t("common.loading") : t("common.loadMore")}
      </button>
    </div>
  );
}
