import { Link } from "react-router-dom";
import { regionOf } from "../../shared/themes";
import type { PokemonRef, SubmissionSummary, ThemeRef } from "../../shared/types";
import { t } from "../i18n";

/**
 * 投稿の確認画面に出す「このバトンについて」。前の人の絵・お題のポケモン・描き方のコツ。
 * 描く画面を「道具だけの画面」にしない（広告を置くページに運営の中身を入れる）ため
 */
export function DrawAbout({
  theme,
  pokemon,
  depth,
  before,
}: {
  theme: ThemeRef;
  pokemon: PokemonRef | null;
  depth: number;
  before: SubmissionSummary | null;
}) {
  const region = pokemon ? regionOf(pokemon.id) : null;
  return (
    <section className="draw-about panel">
      <h2 className="section-title">{t("drawAbout.title")}</h2>
      {before && (
        <div className="draw-about-row">
          <Link to={`/s/${before.id}`} target="_blank" rel="noopener">
            <img src={before.imageUrl} alt={t("common.drawingAlt", { name: before.pokemon.name })} width={96} height={96} loading="lazy" />
          </Link>
          <p>
            {t("drawAbout.before", { n: before.depth, name: before.pokemon.name, nick: before.nickname || t("common.anonymous") })}
            <br />
            <span className="muted small">{t("drawAbout.yours", { n: depth, theme: theme.name })}</span>
          </p>
        </div>
      )}
      {pokemon && (
        <p>
          {t("drawAbout.topic", { no: String(pokemon.id).padStart(4, "0"), name: pokemon.name, region: region ? t("drawAbout.region", { region: region.name }) : "" })}{" "}
          <Link to={`/p/${pokemon.id}`} target="_blank" rel="noopener">
            {t("drawAbout.others", { name: pokemon.name })}
          </Link>
        </p>
      )}
      <h3 className="draw-about-sub">{t("drawAbout.tipsTitle")}</h3>
      <ul className="draw-about-tips">
        <li>{t("drawAbout.tip1")}</li>
        <li>{t("drawAbout.tip2")}</li>
        <li>{t("drawAbout.tip3")}</li>
      </ul>
    </section>
  );
}
