import { Link } from "react-router-dom";
import { MemoryTag } from "./MemoryTag";
import type { HoleSummary, SubmissionSummary } from "../../shared/types";

/** 非表示になった絵を、別の人が描き直して埋めるときの描画ページ */
export const fillPath = (holeId: string) => `/s/${holeId}/fill`;

function Thumb({ s, label }: { s: SubmissionSummary | null; label: string }) {
  if (!s) return <span className="hole-thumb is-empty">{label}</span>;
  return (
    <Link to={`/s/${s.id}`} className="hole-thumb-link">
      <img className="hole-thumb" src={s.imageUrl} alt={`${s.pokemon.name}の絵`} loading="lazy" width={96} height={96} />
    </Link>
  );
}

/** 穴があいたリレー：前の絵 → ？ → 後ろの絵 */
export function HoleCard({ h }: { h: HoleSummary }) {
  return (
    <div className="hole-card">
      <div className="hole-row" aria-label={`${h.pokemon.name}が抜けているリレー`}>
        <Thumb s={h.before} label="スタート" />
        <span className="hole-arrow" aria-hidden>
          →
        </span>
        <Link to={fillPath(h.id)} className="hole-gap" title={`${h.pokemon.name}を描いて埋める`}>
          ？
        </Link>
        <span className="hole-arrow" aria-hidden>
          →
        </span>
        <Thumb s={h.after} label="…" />
      </div>
      <p className="hole-text">
        #{h.depth}「<strong>{h.pokemon.name}</strong>」が抜けています
        <span className="theme-tag">{h.theme.name}</span>
        {h.fromMemory && <MemoryTag />}
      </p>
      <Link to={fillPath(h.id)} className="btn btn-small">
        「{h.pokemon.name}」を描いて埋める
      </Link>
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
    <span className="pinch-tag" title="見られなくなった絵の代わりに描かれた絵">
      代打
    </span>
  );
}
