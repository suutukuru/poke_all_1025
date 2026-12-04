import { Link, useParams } from "react-router-dom";
import { useApi, usePaged, useTitle } from "../hooks";
import { LoadMore, SubmissionGrid } from "../components/SubmissionGrid";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import { regionOf } from "../../shared/themes";
import type { PokemonPageData, SubmissionSummary } from "../../shared/types";
import { Rich, t } from "../i18n";

export function PokemonPage() {
  const { dex = "" } = useParams();
  const { data, error } = useApi<PokemonPageData>(`/p/${encodeURIComponent(dex)}`);
  const paged = usePaged<SubmissionSummary>(`/p/${encodeURIComponent(dex)}`, data?.page ?? null);
  useTitle(data ? `${t("pokemonPage.title", { name: data.pokemon.name })} — ${config.siteName}` : null);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;

  return (
    <div>
      <div className="panel center">
        <p className="muted small">No.{String(data.pokemon.id).padStart(4, "0")} ・ {regionOf(data.pokemon.id)?.name ?? ""}</p>
        <h1 className="title">{t("pokemonPage.title", { name: data.pokemon.name })}</h1>
        <p>
          <Rich k="pokemonPage.count" vars={{ n: data.count }} tags={{ b: (s) => <strong>{s}</strong> }} />
        </p>
        <p className="muted small pokemon-intro">
          {t("pokemonPage.intro", {
            region: regionOf(data.pokemon.id) ? t("pokemonPage.introRegion", { region: regionOf(data.pokemon.id)!.name }) : "",
            name: data.pokemon.name,
          })}
        </p>
        {data.startable && (
          <Link className="btn" to={`/p/${data.pokemon.id}/draw?theme=allstars`}>
            {config.allowEmptyStart && data.count === 0 ? t("pokemonPage.startFirst") : t("pokemonPage.start")}
          </Link>
        )}
      </div>
      <SubmissionGrid items={paged.items} showName={false} empty={t("pokemonPage.empty")} />
      <LoadMore onClick={paged.loadMore} loading={paged.loading} done={paged.done} />
      <AdSlot placement="pokemon" show={paged.adsAllowed} name="ポケモン別：一覧の下" />
    </div>
  );
}
