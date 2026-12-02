import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ShareButtons } from "../components/ShareButtons";
import { shareUrlForSubmission } from "../components/ShareMenu";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { SubmissionDetail } from "../../shared/types";
import { officialZukanUrl } from "../../shared/constants";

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
  const text = nextName ? `「${name}」を描いたよ！次は「${nextName}」！続きを描いてつなごう👇` : `「${name}」を描いたよ！`;
  const canContinue = data?.hasNext === true;

  return (
    <div className="done">
      <div className="panel center">
        <p className="done-title">🎉 投稿できました！</p>
        {image && <img className="hero-img small" src={image} alt={`描いた${name}`} width={512} height={512} />}
        <p className="done-name">
          <strong>「{name}」</strong>
        </p>
        {dex && (
          <p className="zukan-link">
            <a href={officialZukanUrl(dex)} target="_blank" rel="noopener noreferrer">
              公式ポケモンずかんで「{name}」を見る ↗
            </a>
          </p>
        )}
        {data?.songMoment && (
          <p className="zukan-link">
            <a href={data.songMoment.url} target="_blank" rel="noopener noreferrer">
              ♪ 曲の中で「{name}」が呼ばれる瞬間 ↗
            </a>
          </p>
        )}
        <h2 className="section-title">バトンを次の人へ</h2>
        <p className="muted">{nextName ? `このリンクを開いた人が「${nextName}」を描いてつなぎます。` : "このリンクで描いた絵を見てもらえます。"}</p>
        <ShareButtons url={url} text={text} />
      </div>

      <div className="panel center">
        {canContinue ? (
          <>
            <p>
              まだ描ける？ <strong>連続チャレンジ</strong>{streak > 1 && `（いま${streak}匹連続）`}
            </p>
            <Link className="btn" to={`/r/${token}/draw?streak=${streak + 1}`}>
              続けて「{nextName}」を描く
            </Link>
            <p className="fine">続けて描いた場合は、最後に描いた絵のリンクを共有してね。</p>
          </>
        ) : data ? (
          <p>🏁 このリレーはゴールに到達しました！</p>
        ) : null}
        <p>
          <Link to={`/s/${id}`}>投稿の詳細を見る</Link> ・ <Link to="/">ホームへ</Link>
        </p>
      </div>
      <AdSlot name="投稿完了：画面の一番下" />
    </div>
  );
}
