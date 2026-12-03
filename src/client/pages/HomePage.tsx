import { useState } from "react";
import { Link } from "react-router-dom";
import { ModeModal } from "../components/ModeModal";
import { isFreeTheme } from "../../shared/themes";
import { FeaturedRelays } from "../components/FeaturedRelays";
import { load, loadFromMemory, save, saveFromMemory } from "../storage";
import { MemoryTag } from "../components/MemoryTag";
import { useApi, useTitle } from "../hooks";
import { SubmissionCard, SubmissionGrid } from "../components/SubmissionGrid";
import { ErrorView, Loading } from "../components/Status";
import { AdSlot } from "../components/AdSlot";
import { HoleList } from "../components/HoleCard";
import { config } from "../config";
import type { HomeData } from "../../shared/types";

export function HomePage() {
  const { data, error } = useApi<HomeData>("/home");
  const [modeSlug, setModeSlug] = useState(() => load("uroboe.mode") ?? "allstars");
  const [showModes, setShowModes] = useState(false);
  const [fromMemory, setFromMemory] = useState(loadFromMemory);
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
  const ready = data.themes.filter((t) => t.total > 0 && (t.first || isFreeTheme(t.slug)));
  const mode = ready.find((t) => t.slug === modeSlug) ?? ready.find((t) => t.slug === "allstars") ?? ready[0];

  return (
    <div className="home">
      <FeaturedRelays featured={data.featured} />

      <p className="muted small home-howto">
        はじめての人は <Link to="/about">遊び方</Link> をチェック！
      </p>

      <h2 className="home-label">つづきからはじめる</h2>
      <p className="muted small home-label-note">絵を開いて、画面の下の「〇〇を描く」からつなげます。</p>

      <section>
        <h3 className="section-title">
          最近の投稿 <Link to="/recent" className="more">もっと見る</Link>
        </h3>
        <SubmissionGrid items={data.recent} empty="まだ投稿がありません。最初の1枚を描こう！" />
      </section>

      {data.holes.length > 0 && (
        <section>
          <h3 className="section-title">
            穴があいたリレー <Link to="/batons" className="more">もっと見る</Link>
          </h3>
          <p className="muted small">途中の絵が見られなくなったリレーです。抜けたポケモンを描いて、つなぎ直そう。</p>
          <HoleList items={data.holes} />
        </section>
      )}

      <section>
        <h3 className="section-title">
          迷子のリレー <Link to="/batons" className="more">もっと見る</Link>
        </h3>
        <p className="muted small">しばらく続きが描かれていないリレーです。誰でも続きを描けます。</p>
        <SubmissionGrid items={data.batons} empty="迷子のリレーはありません" />
      </section>

      <h2 className="home-label">さいしょからはじめる</h2>
      {mode && (mode.first || isFreeTheme(mode.slug)) && (
        <div className="start-box">
          <span className="start-mode">
            モード：<strong>{mode.name}</strong>
            {fromMemory && <MemoryTag />}
          </span>
          {mode.first ? (
            <Link className="btn start-btn" to={`/p/${mode.first.id}/draw?theme=${mode.slug}`}>
              「{mode.first.name}」を描く
            </Link>
          ) : (
            <Link className="btn start-btn" to="/free/draw">
              好きなポケモンを描く
            </Link>
          )}
          <button type="button" className="link-button mode-change" onClick={() => setShowModes(true)}>
            モードを変える
          </button>
        </div>
      )}
      {showModes && (
        <ModeModal
          themes={data.themes}
          current={mode?.slug ?? "allstars"}
          onSelect={(slug) => {
            setModeSlug(slug);
            save("uroboe.mode", slug);
            setShowModes(false);
          }}
          onClose={() => setShowModes(false)}
          fromMemory={fromMemory}
          onFromMemory={(v) => {
            setFromMemory(v);
            saveFromMemory(v);
          }}
        />
      )}

      <AdSlot placement="home" show={data.adsAllowed} name="ホーム：さいしょからはじめると長く続いているリレーの間" />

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
