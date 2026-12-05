import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ShareButtons } from "../components/ShareButtons";
import { shareUrlForSubmission } from "../components/ShareMenu";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { SubmissionDetail } from "../../shared/types";
import { PokemonLinks } from "../components/PokemonLinks";
import { PinchTag } from "../components/HoleCard";
import { isFreeTheme } from "../../shared/themes";
import { Rich, t } from "../i18n";

interface DoneState {
  shareToken: string;
  pokemonId?: number;
  pokemonName: string;
  depth: number;
  imageUrl: string | null;
}

export function DonePage() {
  const { id = "" } = useParams();
  const [search] = useSearchParams();
  const state = useLocation().state as DoneState | null;
  const streak = Math.max(Math.floor(Number(search.get("streak"))) || 1, 1);
  const { data, error } = useApi<SubmissionDetail>(`/s/${id}`);
  useTitle(`${t("donePage.title")} — ${config.siteName}`);

  const token = data?.shareToken ?? state?.shareToken;
  const name = data?.pokemon.name ?? state?.pokemonName;
  const dex = data?.pokemon.id ?? state?.pokemonId;
  const image = state?.imageUrl ?? data?.imageUrl;

  if (error && !state) return <ErrorView message={error.message} status={error.status} />;
  if (!token || !name) return <Loading />;

  const url = shareUrlForSubmission(id);
  const nextName = data?.next?.name;
  const free = isFreeTheme(data?.theme.slug);
  // 穴埋めした絵は、後ろの続きをもう引き継いでいる
  const filled = search.get("filled") === "1";
  const text = filled
    ? t("donePage.textFilled", { name })
    : nextName
    ? t("donePage.textNext", { name, next: nextName })
    : free
      ? t("donePage.textFree", { name })
      : t("donePage.textGoal", { name });
  const canContinue = data?.hasNext === true && !filled;

  return (
    <div className="done">
      <div className="panel center">
        <p className="done-title">{t("donePage.heading")}</p>
        {filled && (
          <p className="done-filled">
            <PinchTag /> {t("donePage.filled")}
          </p>
        )}
        {search.get("removed") === "1" && <p className="notice small">{t("donePage.parentRemoved")}</p>}
        {image && <img className="hero-img small" src={image} alt={t("donePage.imgAlt", { name })} width={512} height={512} />}
        <p className="done-name">
          <strong>「{name}」</strong>
        </p>
        {dex && <PokemonLinks dex={dex} name={name} songUrl={data?.songMoment?.url} />}
        <h2 className="section-title">{filled ? t("donePage.shareFilled") : t("donePage.shareNext")}</h2>
        <p className="muted">{filled
            ? t("donePage.noteFilled")
            : nextName
            ? t("donePage.noteNext", { name: nextName })
            : free
              ? t("donePage.noteFree")
              : t("donePage.noteGoal")}</p>
        <ShareButtons url={url} text={text} />
      </div>

      <div className="panel center">
        {canContinue ? (
          <>
            <p>
              <Rich k="donePage.more" tags={{ b: (s) => <strong>{s}</strong> }} />
              {streak > 1 && t("donePage.streak", { n: streak })}
            </p>
            <Link className="btn" to={`/r/${token}/draw?streak=${streak + 1}`}>
              {nextName ? t("donePage.continueNext", { name: nextName }) : t("donePage.continueFree")}
            </Link>
            <p className="fine">{t("donePage.continueNote")}</p>
          </>
        ) : filled ? (
          <p>
            <Link className="btn" to={`/s/${id}/chain#current`}>
              {t("donePage.seeChain")}
            </Link>
          </p>
        ) : data ? (
          <p>{t("donePage.goal")}</p>
        ) : null}
        <p>
          <Link to={`/s/${id}`}>{t("donePage.detail")}</Link> ・ <Link to="/">{t("common.home")}</Link>
        </p>
      </div>
      {/* 広告を出してよいかはサーバーが判定（通報がついた絵は止める） */}
      <AdSlot placement="done" show={data?.adsAllowed ?? false} name="投稿完了：画面の一番下" />
    </div>
  );
}
