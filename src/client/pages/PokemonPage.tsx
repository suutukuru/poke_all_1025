import { Link, useParams } from "react-router-dom";
import { useApi, usePaged, useTitle } from "../hooks";
import { LoadMore, SubmissionGrid } from "../components/SubmissionGrid";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import { regionOf } from "../../shared/themes";
import type { PokemonPageData, SubmissionSummary } from "../../shared/types";

export function PokemonPage() {
  const { dex = "" } = useParams();
  const { data, error } = useApi<PokemonPageData>(`/p/${encodeURIComponent(dex)}`);
  const paged = usePaged<SubmissionSummary>(`/p/${encodeURIComponent(dex)}`, data?.page ?? null);
  useTitle(data ? `みんなの「${data.pokemon.name}」— ${config.siteName}` : null);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;

  return (
    <div>
      <div className="panel center">
        <p className="muted small">No.{String(data.pokemon.id).padStart(4, "0")} ・ {regionOf(data.pokemon.id)?.name ?? ""}</p>
        <h1 className="title">みんなの「{data.pokemon.name}」</h1>
        <p>
          <strong>{data.count}</strong> 枚の絵が集まっています
        </p>
        <p className="muted small pokemon-intro">
          {regionOf(data.pokemon.id) ? `${regionOf(data.pokemon.id)!.name}地方で初登場した` : ""}「{data.pokemon.name}」を、参加者のみんながお手本を思い出しながら手描きした絵です。
          リレーの中で描かれた絵を開くと、前後のポケモンとのつながりも見られます。
        </p>
        {data.startable && (
          <Link className="btn" to={`/p/${data.pokemon.id}/draw?theme=allstars`}>
            {config.allowEmptyStart && data.count === 0 ? "最初の1枚を描いてリレーを始める" : "ここから新しいリレーを始める"}
          </Link>
        )}
      </div>
      <SubmissionGrid items={paged.items} showName={false} empty="まだ誰も描いていません" />
      <LoadMore onClick={paged.loadMore} loading={paged.loading} done={paged.done} />
      <AdSlot placement="pokemon" show={paged.adsAllowed} name="ポケモン別：一覧の下" />
    </div>
  );
}
