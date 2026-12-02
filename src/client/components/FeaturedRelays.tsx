import { Link } from "react-router-dom";
import { MemoryTag } from "./MemoryTag";
import { isFreeTheme } from "../../shared/themes";
import type { FeaturedRelay, HomeData } from "../../shared/types";

function Card({ f, badges }: { f: FeaturedRelay; badges: string[] }) {
  return (
    <Link to={`/s/${f.tip.id}`} className="featured-card">
      <span className="featured-badges">
        {badges.map((b) => (
          <span key={b} className="featured-badge">
            {b}
          </span>
        ))}
      </span>
      <img src={f.tip.imageUrl} alt={`${f.tip.pokemon.name}の絵`} width={512} height={512} loading="eager" />
      <span className="featured-stats">
        <strong>{f.length}匹</strong>つながっている・<strong>{f.people}人</strong>が参加
      </span>
      <span className="featured-tip">
        いまの先頭：#{f.tip.depth} {f.tip.pokemon.name}
        <span className="theme-tag">{f.tip.theme.name}</span>
        {f.tip.fromMemory && <MemoryTag />}
      </span>
      <span className="featured-next">{f.tip.nextName
          ? `次は「${f.tip.nextName}」を描いてつなぐ →`
          : isFreeTheme(f.tip.theme.slug)
            ? "次は何でもOK、描いてつなぐ →"
            : "🏁 ゴールまでつながりました"}</span>
    </Link>
  );
}

/** ホームの一番上：いちばん伸びているリレーと、いちばん多くの人が関わっているリレー */
export function FeaturedRelays({ featured }: { featured: HomeData["featured"] }) {
  const { longest, mostPeople } = featured;
  if (!longest && !mostPeople) return null;
  // 同じリレーなら1枚にまとめる
  if (longest && mostPeople && longest.rootId === mostPeople.rootId) {
    return (
      <div className="featured one">
        <Card f={longest} badges={["いちばん伸びている", "いちばん多くの人が参加"]} />
      </div>
    );
  }
  return (
    <div className="featured">
      {longest && <Card f={longest} badges={["いちばん伸びている"]} />}
      {mostPeople && <Card f={mostPeople} badges={["いちばん多くの人が参加"]} />}
    </div>
  );
}
