import { officialZukanUrl } from "../../shared/constants";

/** 公式ポケモンずかんへのリンクと、その下に曲（YouTube）で聴くリンク */
export function PokemonLinks({ dex, name, songUrl }: { dex: number; name: string; songUrl: string | null | undefined }) {
  return (
    <div className="pokemon-links">
      <a href={officialZukanUrl(dex)} target="_blank" rel="noopener noreferrer">
        公式ポケモンずかんで「{name}」を見る ↗
      </a>
      {songUrl && (
        <a href={songUrl} target="_blank" rel="noopener noreferrer">
          ♪ YouTubeで聴く（「{name}」のところから）↗
        </a>
      )}
    </div>
  );
}
