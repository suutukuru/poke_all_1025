import { Link } from "react-router-dom";
import { MemoryTag } from "./MemoryTag";
import { ShareMenu } from "./ShareMenu";
import { config } from "../config";
import type { HoleSummary, SubmissionSummary } from "../../shared/types";
import { Rich, t } from "../i18n";

/** 削除された絵を、別の人が描き直して埋めるときの描画ページ */
export const fillPath = (holeId: string) => `/s/${holeId}/fill`;

function Thumb({ s, label }: { s: SubmissionSummary | null; label: string }) {
  if (!s) return <span className="hole-thumb is-empty">{label}</span>;
  return (
    <Link to={`/s/${s.id}`} className="hole-thumb-link">
      <img className="hole-thumb" src={s.imageUrl} alt={t("common.drawingAlt", { name: s.pokemon.name })} loading="lazy" width={96} height={96} />
    </Link>
  );
}

/** 穴があいたリレー：前の絵 → ？ → 後ろの絵 */
export function HoleCard({ h }: { h: HoleSummary }) {
  return (
    <div className="hole-card">
      <div className="hole-row" aria-label={t("hole.rowLabel", { name: h.pokemon.name })}>
        <Thumb s={h.before} label={t("hole.start")} />
        <span className="hole-arrow" aria-hidden>
          →
        </span>
        <Link to={fillPath(h.id)} className="hole-gap" title={t("hole.fillTitle", { name: h.pokemon.name })}>
          ？
        </Link>
        <span className="hole-arrow" aria-hidden>
          →
        </span>
        <Thumb s={h.after} label="…" />
      </div>
      <p className="hole-text">
        <Rich k="hole.missing" vars={{ depth: h.depth, name: h.pokemon.name }} tags={{ b: (s) => <strong>{s}</strong> }} />
        <span className="theme-tag">{h.theme.name}</span>
        {h.fromMemory && <MemoryTag />}
      </p>
      <div className="hole-actions">
        <Link to={fillPath(h.id)} className="btn btn-small">
          {t("hole.fillButton", { name: h.pokemon.name })}
        </Link>
        <ShareMenu url={`${config.siteOrigin || location.origin}${fillPath(h.id)}`} text={t("share.textHole", { depth: h.depth, name: h.pokemon.name })} />
      </div>
    </div>
  );
}

export function HoleList({ items }: { items: HoleSummary[] }) {
  if (items.length === 0) return null;
  return (
    <div className="hole-list">
      {items.map((h) => (
        <HoleCard key={h.id} h={h} />
      ))}
    </div>
  );
}

/** 代打：穴を埋めた絵に付けるタグ */
export function PinchTag() {
  return (
    <span className="pinch-tag" title={t("hole.pinchTitle")}>
      {t("hole.pinch")}
    </span>
  );
}
