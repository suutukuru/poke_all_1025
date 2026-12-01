import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ShareButtons, shareUrlFor } from "../components/ShareButtons";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import { MAX_STREAK } from "../../shared/constants";
import type { SubmissionDetail } from "../../shared/types";

interface DoneState {
  shareToken: string;
  pokemonName: string;
  depth: number;
  imageUrl: string | null;
}

export function DonePage() {
  const { id = "" } = useParams();
  const [search] = useSearchParams();
  const state = useLocation().state as DoneState | null;
  const streak = Math.min(Math.max(Number(search.get("streak")) || 1, 1), MAX_STREAK);
  const { data, error } = useApi<SubmissionDetail>(`/s/${id}`);
  useTitle(`投稿できました — ${config.siteName}`);

  const token = data?.shareToken ?? state?.shareToken;
  const name = data?.pokemon.name ?? state?.pokemonName;
  const depth = data?.depth ?? state?.depth;
  const image = state?.imageUrl ?? data?.imageUrl;

  if (error && !state) return <ErrorView message={error.message} status={error.status} />;
  if (!token || !name) return <Loading />;

  const url = shareUrlFor(token);
  const text = `うろ覚えで「${name}」を描いたよ！（${depth}代目）次は何のポケモン？👇 60秒で続きを描いてね`;
  const canContinue = streak < MAX_STREAK && (data ? data.hasNext : true);

  return (
    <div className="done">
      <div className="panel center">
        <p className="done-title">🎉 投稿できました！</p>
        {image && <img className="hero-img small" src={image} alt={`描いた${name}`} width={512} height={512} />}
        <p>
          <strong>{depth}代目「{name}」</strong>
        </p>
        <h2 className="section-title">バトンを次の人へ</h2>
        <p className="muted">このリンクを開いた人は、次のポケモンを描くことになります（お題は開くまでヒミツ）。</p>
        <ShareButtons url={url} text={text} />
      </div>

      <div className="panel center">
        {canContinue ? (
          <>
            <p>
              まだ描ける？ <strong>連続チャレンジ</strong>（あと{MAX_STREAK - streak}匹）
            </p>
            <Link className="btn" to={`/r/${token}/draw?go=1&streak=${streak + 1}`}>
              続けて次のお題を描く
            </Link>
            <p className="fine">続けて描いた場合は、最後に描いた絵のリンクを共有してね。</p>
          </>
        ) : streak >= MAX_STREAK ? (
          <p>🔥 連続チャレンジ達成！あとはバトンを誰かに渡そう。</p>
        ) : (
          <p>🏁 このリレーはゴールに到達しました！</p>
        )}
        <p>
          <Link to={`/s/${id}`}>投稿の詳細を見る</Link> ・ <Link to="/">ホームへ</Link>
        </p>
      </div>
      <AdSlot />
    </div>
  );
}
