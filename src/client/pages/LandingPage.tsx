import { Link, useNavigate, useParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { LandingData } from "../../shared/types";
import { DRAW_SECONDS } from "../../shared/constants";

export function LandingPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { data, error } = useApi<LandingData>(`/r/${encodeURIComponent(token)}`);
  useTitle(data ? `${data.parent.depth}代目からのバトン — ${config.siteName}` : null);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (!data) return <Loading />;
  const { parent } = data;

  return (
    <div className="landing">
      <p className="eyebrow center">バトンが届きました！</p>
      <div className="panel center">
        <p className="landing-head">
          <span className="badge badge-big">{parent.depth}代目</span>
          <strong>「{parent.pokemon.name}」</strong>
          {parent.nickname && <span className="muted">（{parent.nickname}）</span>}
        </p>
        <img className="hero-img" src={parent.imageUrl} alt={`うろ覚えの${parent.pokemon.name}`} width={512} height={512} />
        {data.hasNext ? (
          <>
            <p className="landing-lead">
              次のお題は<strong>描くボタンを押すまでヒミツ</strong>。
              <br />
              {DRAW_SECONDS}秒・うろ覚えで描いて、バトンをつなごう！
            </p>
            <button type="button" className="btn btn-big" onClick={() => navigate(`/r/${token}/draw?go=1`)}>
              {parent.depth + 1}代目として描く
            </button>
          </>
        ) : (
          <p className="landing-lead">🎉 このリレーは最後のポケモンまでたどり着きました！</p>
        )}
        <p>
          <Link to={`/s/${parent.id}`}>この絵の詳細・つながりを見る</Link>
        </p>
      </div>
      <AdSlot show={data.adsAllowed} />
    </div>
  );
}
