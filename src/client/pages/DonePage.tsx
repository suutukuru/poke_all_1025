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
  useTitle(`投稿できました — ${config.siteName}`);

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
    ? `見られなくなっていた「${name}」を代わりに描いたよ！リレーがまたつながった👇`
    : nextName
    ? `「${name}」を描いたよ！次は「${nextName}」！続きを描いてつなごう👇`
    : free
      ? `「${name}」を描いたよ！次は何でもOK、好きなポケモンを描いてつなごう👇`
      : `「${name}」を描いたよ！`;
  const canContinue = data?.hasNext === true && !filled;

  return (
    <div className="done">
      <div className="panel center">
        <p className="done-title">🎉 投稿できました！</p>
        {filled && (
          <p className="done-filled">
            <PinchTag /> 抜けていたところに入って、リレーがまたつながりました！
          </p>
        )}
        {image && <img className="hero-img small" src={image} alt={`描いた${name}`} width={512} height={512} />}
        <p className="done-name">
          <strong>「{name}」</strong>
        </p>
        {dex && <PokemonLinks dex={dex} name={name} songUrl={data?.songMoment?.url} />}
        <h2 className="section-title">{filled ? "つながったリレーをシェア" : "バトンを次の人へ"}</h2>
        <p className="muted">{filled
            ? "このリンクで、つながったリレーを見てもらえます。"
            : nextName
            ? `このリンクを開いた人が「${nextName}」を描いてつなぎます。`
            : free
              ? "このリンクを開いた人が、好きなポケモンを描いてつなぎます。"
              : "このリンクで描いた絵を見てもらえます。"}</p>
        <ShareButtons url={url} text={text} />
      </div>

      <div className="panel center">
        {canContinue ? (
          <>
            <p>
              まだ描ける？ <strong>連続チャレンジ</strong>{streak > 1 && `（いま${streak}匹連続）`}
            </p>
            <Link className="btn" to={`/r/${token}/draw?streak=${streak + 1}`}>
              {nextName ? `続けて「${nextName}」を描く` : "続けて描く（ポケモンは自由）"}
            </Link>
            <p className="fine">続けて描いた場合は、最後に描いた絵のリンクを共有してね。</p>
          </>
        ) : filled ? (
          <p>
            <Link className="btn" to={`/s/${id}/chain#current`}>
              つながったリレーを見る
            </Link>
          </p>
        ) : data ? (
          <p>🏁 このリレーはゴールに到達しました！</p>
        ) : null}
        <p>
          <Link to={`/s/${id}`}>投稿の詳細を見る</Link> ・ <Link to="/">ホームへ</Link>
        </p>
      </div>
      {/* 広告を出してよいかはサーバーが判定（通報がついた絵は止める） */}
      <AdSlot placement="done" show={data?.adsAllowed ?? false} name="投稿完了：画面の一番下" />
    </div>
  );
}
