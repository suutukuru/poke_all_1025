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
  const allstars = data.themes.find((t) => t.slug === "allstars");
  const others = data.themes.filter((t) => t.group === "main" && t.slug !== "allstars");
  const regions = data.themes.filter((t) => t.group === "region");
  const drawLink = (slug: string, first: { id: number }) => `/p/${first.id}/draw?theme=${slug}`;

  return (
    <div className="home">
      <h2 className="home-label">さいしょからはじめる</h2>
      {data.firstPokemon && (
        <div className="start-box">
          <Link className="btn" to={drawLink("allstars", data.firstPokemon)}>
            「{data.firstPokemon.name}」を描く
          </Link>
          <span className="muted small">
            {allstars?.name}（{allstars?.description}）
          </span>
        </div>
      )}

      <div className="modes">
        <p className="modes-title">ほかのモードではじめる</p>
        <ul className="mode-list">
          {others.map((t) => (
            <li key={t.slug} className="mode-item">
              <div className="mode-text">
                <strong>{t.name}</strong>
                <span className="muted small">{t.total > 0 ? `${t.description}・${t.total}匹` : t.description}</span>
              </div>
              {t.first && t.total > 0 ? (
                <Link className="btn btn-small btn-ghost" to={drawLink(t.slug, t.first)}>
                  「{t.first.name}」から
                </Link>
              ) : (
                <span className="mode-soon">準備中</span>
              )}
            </li>
          ))}
        </ul>
        <p className="modes-sub">地方図鑑（その地方で初登場したポケモンを図鑑番号順に）</p>
        <div className="region-grid">
          {regions.map((t) =>
            t.first && t.total > 0 ? (
              <Link key={t.slug} className="region-chip" to={drawLink(t.slug, t.first)} title={`${t.description}・「${t.first.name}」から`}>
                {t.name.replace("図鑑", "")}
                <span className="region-count">{t.total}匹</span>
              </Link>
            ) : (
              <span key={t.slug} className="region-chip is-disabled">
                {t.name.replace("図鑑", "")}
                <span className="region-count">準備中</span>
              </span>
            ),
          )}
        </div>
      </div>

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
