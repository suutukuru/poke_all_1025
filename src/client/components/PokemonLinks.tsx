import { officialZukanUrl } from "../../shared/constants";
import { t } from "../i18n";

/** 公式ポケモンずかんへのリンクと、その下に曲（YouTube）で聴くリンク */
export function PokemonLinks({ dex, name, songUrl }: { dex: number; name: string; songUrl: string | null | undefined }) {
  return (
    <div className="pokemon-links">
      <a href={officialZukanUrl(dex)} target="_blank" rel="noopener noreferrer">
        {t("links.zukan", { name })}
      </a>
      {songUrl && (
        <a href={songUrl} target="_blank" rel="noopener noreferrer">
          {t("links.song", { name })}
        </a>
      )}
    </div>
  );
}
