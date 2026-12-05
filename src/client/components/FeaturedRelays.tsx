import { Link } from "react-router-dom";
import { MemoryTag } from "./MemoryTag";
import { ShareMenu, shareTextFor, shareUrlForSubmission } from "./ShareMenu";
import { isFreeTheme } from "../../shared/themes";
import type { FeaturedRelay, HomeData } from "../../shared/types";
import { Rich, t } from "../i18n";

function Card({ f, badges }: { f: FeaturedRelay; badges: string[] }) {
  return (
    <div className="featured-item">
      <Link to={`/s/${f.tip.id}`} className="featured-card">
        <span className="featured-badges">
          {badges.map((b) => (
            <span key={b} className="featured-badge">
              {b}
            </span>
          ))}
        </span>
        <img
          src={f.tip.imageUrl}
          alt={t("common.drawingAlt", { name: f.tip.pokemon.name })}
          width={512}
          height={512}
          loading="eager"
        />
        <span className="featured-stats">
          <Rich
            k="featured.stats"
            vars={{ length: f.length, people: f.people }}
            tags={{ b: (s) => <strong>{s}</strong> }}
          />
        </span>
        <span className="featured-tip">
          {t("featured.tip", { depth: f.tip.depth, name: f.tip.pokemon.name })}
          <span className="theme-tag">{f.tip.theme.name}</span>
          {f.tip.fromMemory && <MemoryTag />}
        </span>
        <span className="featured-next">
          {f.tip.nextName
            ? t("featured.next", { name: f.tip.nextName })
            : isFreeTheme(f.tip.theme.slug)
              ? t("featured.nextFree")
              : t("featured.goal")}
        </span>
      </Link>
      {/* リンクの中に入れるとメニューのリンクが入れ子になるので、カードの外に重ねる */}
      <div className="featured-share">
        <ShareMenu
          url={shareUrlForSubmission(f.tip.id)}
          text={t("share.textFeatured", {
            length: f.length,
            text: shareTextFor(
              f.tip.pokemon.name,
              f.tip.nextName,
              f.tip.theme.slug,
            ),
          })}
        />
      </div>
    </div>
  );
}

/** ホームの一番上：いちばん伸びているリレーと、いちばん多くの人が関わっているリレー */
export function FeaturedRelays({
  featured,
}: {
  featured: HomeData["featured"];
}) {
  const { longest, mostPeople } = featured;
  if (!longest && !mostPeople) return null;
  // 同じリレーなら1枚にまとめる
  if (longest && mostPeople && longest.rootId === mostPeople.rootId) {
    return (
      <div className="featured one">
        <Card
          f={longest}
          badges={[t("featured.longest"), t("featured.mostPeople")]}
        />
      </div>
    );
  }
  return (
    <div className="featured">
      {longest && <Card f={longest} badges={[t("featured.longest")]} />}
      {mostPeople && (
        <Card f={mostPeople} badges={[t("featured.mostPeople")]} />
      )}
    </div>
  );
}
