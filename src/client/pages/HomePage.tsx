import { Link } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { SubmissionCard, SubmissionGrid } from "../components/SubmissionGrid";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { config } from "../config";
import type { HomeData } from "../../shared/types";

export function HomePage() {
  const { data, error } = useApi<HomeData>("/home");
  useTitle(`${config.siteName} — みんなで1025匹つなぐお絵描きリレー`);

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
  // 目標：1つのリレーで1025匹つなぐ。いちばん長いリレーがどこまで来ているか
  const best = data.longest[0]?.depth ?? 0;
  const pct = Math.round((best / progress.total) * 1000) / 10;

  return (
    <div className="home">
      <section className="hero panel">
        <h1 className="hero-title">みんなで{progress.total}匹つなごう</h1>
        <p className="hero-lead">
          「ポケモンオールスターズ1025」の歌の順番で、1匹ずつ絵を描いて次の人にバトンをつなぐお絵描きリレーです。
        </p>
        <div className="progress" aria-label="いちばん長いリレーの進み具合">
          <p className="progress-caption">いちばん長いリレー</p>
          <div className="progress-numbers">
            <span className="progress-big">{best.toLocaleString()}</span>
            <span> / {progress.total.toLocaleString()} 匹</span>
            <span className="progress-pct">{pct}%</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="muted small">描かれたポケモン：{progress.posted.toLocaleString()}種類</p>
        </div>
      </section>

      {data.firstPokemon && (
        <>
          <h2 className="home-label">さいしょからはじめる</h2>
          <div className="start-box">
            <Link className="btn" to={`/p/${data.firstPokemon.id}/draw`}>
              「{data.firstPokemon.name}」を描く
            </Link>
            <span className="muted small">1匹目から、新しいリレーをはじめます</span>
          </div>
        </>
      )}

      <h2 className="home-label">つづきからはじめる</h2>
      <p className="muted small home-label-note">絵を開いて、画面の下の「〇〇を描く」からつなげます。</p>

      <section>
        <h3 className="section-title">
          最近の投稿 <Link to="/recent" className="more">もっと見る</Link>
        </h3>
        <SubmissionGrid items={data.recent} empty="まだ投稿がありません。最初の1枚を描こう！" />
      </section>

      <section>
        <h3 className="section-title">
          迷子のリレー <Link to="/batons" className="more">もっと見る</Link>
        </h3>
        <p className="muted small">しばらく続きが描かれていないリレーです。誰でも続きを描けます。</p>
        <SubmissionGrid items={data.batons} empty="迷子のリレーはありません" />
      </section>

      <AdSlot />

      {data.longest.length > 0 && (
        <section>
          <h3 className="section-title">長く続いているリレー</h3>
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
