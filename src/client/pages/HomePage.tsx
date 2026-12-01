import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { SubmissionCard, SubmissionGrid } from "../components/SubmissionGrid";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { HomeData } from "../../shared/types";

export function HomePage() {
  const { data, error } = useApi<HomeData>("/home");
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  useTitle(`${config.siteName} — うろ覚えで描いてつなぐお絵描きリレー`);

  if (error) return <ErrorView message={error.message} />;
  if (!data) return <Loading />;
  const { progress } = data;
  if (progress.total === 0) {
    return (
      <div className="panel center">
        <h1 className="title">準備中です</h1>
        <p>もうすぐ遊べるようになります。しばらくお待ちください。</p>
      </div>
    );
  }
  const pct = progress.total ? Math.round((progress.posted / progress.total) * 1000) / 10 : 0;

  return (
    <div className="home">
      <section className="hero panel">
        <h1 className="hero-title">名前だけ見て、うろ覚えで描いて、次の人へ。</h1>
        <p className="hero-lead">
          お題の順番は「ポケモンオールスターズ1025」の歌に出てくる順。
          お手本なしで描いた絵を共有すると、リンクを開いた人に<strong>次のポケモン</strong>のお題が届きます。
          みんなで1025匹をつなごう！
        </p>
        <div className="progress" aria-label="全体の進捗">
          <div className="progress-numbers">
            <span className="progress-big">{progress.posted.toLocaleString()}</span>
            <span> / {progress.total.toLocaleString()} 匹</span>
            <span className="progress-pct">{pct}%</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="muted small">投稿があるポケモンの数</p>
        </div>
        {data.firstPokemon && (
          <Link className="btn btn-big" to={`/p/${data.firstPokemon.id}/draw`}>
            1匹目の「{data.firstPokemon.name}」から新しいリレーを始める
          </Link>
        )}
      </section>

      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          navigate(`/dex?q=${encodeURIComponent(q)}`);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ポケモンの名前で探す" aria-label="名前で検索" />
        <button className="btn btn-small" type="submit">
          検索
        </button>
      </form>

      {data.empty.length > 0 && (
        <section>
          <h2 className="section-title">まだ誰も描いていないお題</h2>
          <p className="muted">ここからはリンクなしで新しいリレーを始められます。</p>
          <div className="chips">
            {data.empty.map((p) => (
              <Link key={p.id} className="chip" to={`/p/${p.id}/draw`}>
                {p.name}
              </Link>
            ))}
          </div>
        </section>
      )}


      <AdSlot />

      <section>
        <h2 className="section-title">
          最近の投稿 <Link to="/recent" className="more">もっと見る</Link>
        </h2>
        <SubmissionGrid items={data.recent} empty="まだ投稿がありません。最初の1枚を描こう！" />
      </section>

      <section>
        <h2 className="section-title">
          迷子のバトン <Link to="/batons" className="more">もっと見る</Link>
        </h2>
        <p className="muted">しばらく続きが描かれていない絵です。誰でも続きを描けます。</p>
        <SubmissionGrid items={data.batons} empty="迷子のバトンはありません" />
      </section>

      {data.longest.length > 0 && (
        <section>
          <h2 className="section-title">長く続いているリレー</h2>
          <ol className="ranking">
            {data.longest.map((s, i) => (
              <li key={s.id}>
                <span className="rank">{i + 1}</span>
                <SubmissionCard s={s} />
                <span className="rank-length">{s.depth}匹つながっています</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
