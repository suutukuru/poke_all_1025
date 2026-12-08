import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { config } from "../config";
import { ErrorView, Loading } from "../components/Status";
import { SubmissionGrid } from "../components/SubmissionGrid";
import { composeDailyImage, monthDay } from "../drawing/dailyImage";
import { HASHTAG } from "../../shared/constants";
import type { DailyData } from "../../shared/types";
import { t } from "../i18n";
import { openExternal } from "../components/ShareMenu";

type Made = { url: string; file: File };

/** 1日のまとめ：その日の数字と人気の絵、ボタンひとつで保存・シェアできる紹介画像 */
export function DailyPage() {
  const { date } = useParams();
  const { data, error, loading } = useApi<DailyData>(`/daily${date ? `?date=${encodeURIComponent(date)}` : ""}`);
  const md = data ? monthDay(data.date) : null;
  useTitle(md ? `${t("daily.title", md)} — ${config.siteName}` : config.siteName);

  if (error) return <ErrorView message={error.message} status={error.status} />;
  if (loading || !data || !md) return <Loading />;

  return (
    <div className="daily">
      <h1 className="title">{t("daily.title", md)}</h1>
      <nav className="daily-nav">
        {data.prev ? <Link to={`/daily/${data.prev}`}>{t("daily.prev")}</Link> : <span />}
        {data.next ? <Link to={`/daily/${data.next}`}>{t("daily.next")}</Link> : <span />}
      </nav>
      {data.count === 0 ? (
        <p className="muted">{t("daily.none")}</p>
      ) : (
        <>
          <p className="daily-stats">{t("daily.stats", { n: data.count, people: data.people })}</p>
          <DailyImage key={data.date} data={data} />
          <h2 className="section-title">{data.count > data.items.length ? t("daily.picksTop", { n: data.items.length }) : t("daily.picks")}</h2>
          <SubmissionGrid items={data.items} />
          <p className="center">
            <Link to="/recent" className="btn btn-ghost">
              {t("daily.more")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

/** 画像から外した絵（日付ごと。この端末にだけ覚えておく） */
const skipKey = (date: string) => `daily-skip:${date}`;
function loadSkip(date: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(skipKey(date)) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function DailyImage({ data }: { data: DailyData }) {
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 載せたくない絵（荒らしっぽい絵など）をタップで外せる。外すと次の絵が繰り上がる
  const [skip, setSkip] = useState<string[]>(() => loadSkip(data.date));
  const [picking, setPicking] = useState(false);
  const origin = config.siteOrigin || location.origin;
  const host = new URL(origin).host;
  const pageUrl = `${origin}/daily/${data.date}`;
  const items = useMemo(() => data.items.filter((s) => !skip.includes(s.id)), [data.items, skip]);
  const top = items[0];
  const shareText = [
    t("daily.shareText", { ...monthDay(data.date), n: data.count }),
    top && top.likeCount > 0 ? t("daily.shareTop", { name: top.pokemon.name }) : null,
    `#${HASHTAG}`,
  ]
    .filter(Boolean)
    .join("\n");

  const toggle = (id: string) => {
    const next = skip.includes(id) ? skip.filter((x) => x !== id) : [...skip, id];
    setSkip(next);
    try {
      if (next.length) localStorage.setItem(skipKey(data.date), JSON.stringify(next));
      else localStorage.removeItem(skipKey(data.date));
    } catch {
      // 保存できなくても、このページを開いている間は効く
    }
  };

  // ページを開いたら自動で作る（外す絵を変えたら作り直す）
  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    setMade(null);
    setError(null);
    composeDailyImage({ siteName: config.siteName, host, data: { ...data, items } })
      .then((blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setMade({ url, file: new File([blob], `poke-baton-${data.date}.jpg`, { type: "image/jpeg" }) });
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : t("chainImg.failed")));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, items, host]);

  const canShareFile = (f: File) => {
    try {
      return typeof navigator.canShare === "function" && navigator.canShare({ files: [f] });
    } catch {
      return false;
    }
  };

  const picker = (
    <div className="daily-pick">
      <button type="button" className="btn btn-ghost btn-small" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
        {picking ? t("daily.pickDone") : t("daily.pick")}
      </button>
      {!picking && skip.length > 0 && <span className="muted"> {t("daily.pickOut", { n: skip.length })}</span>}
      {picking && (
        <>
          <p className="muted small">{t("daily.pickNote")}</p>
          <div className="daily-pick-grid">
            {data.items.map((s) => (
              <button
                key={s.id}
                type="button"
                className={skip.includes(s.id) ? "out" : ""}
                aria-pressed={!skip.includes(s.id)}
                onClick={() => toggle(s.id)}
                title={s.pokemon.name}
              >
                <img src={s.imageUrl} alt={s.pokemon.name} loading="lazy" width={512} height={512} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );

  if (error) return <p className="error">{error}</p>;
  if (!made)
    return (
      <>
        <p className="muted">{t("daily.making")}</p>
        {picker}
      </>
    );
  return (
    <div className="chain-image-result daily-image">
      <img src={made.url} alt={t("daily.alt", monthDay(data.date))} width={1080} height={1350} />
      {picker}
      <div className="row">
        {canShareFile(made.file) && (
          <button
            type="button"
            className="btn"
            onClick={() => navigator.share({ files: [made.file], text: `${shareText}\n${pageUrl}` }).catch(() => undefined)}
          >
            {t("chainImg.share")}
          </button>
        )}
        <a className="btn btn-ghost" href={made.url} download={made.file.name}>
          {t("chainImg.save")}
        </a>
        {/* リンクではなくボタン（広告ブロッカーに隠されないように。ShareMenu の openExternal を参照） */}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => openExternal(`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(pageUrl)}`)}
        >
          {t("chainImg.postX")}
        </button>
      </div>
    </div>
  );
}
