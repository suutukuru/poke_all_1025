import { useEffect, useState } from "react";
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

function DailyImage({ data }: { data: DailyData }) {
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<string | null>(null);
  const origin = config.siteOrigin || location.origin;
  const host = new URL(origin).host;
  const pageUrl = `${origin}/daily/${data.date}`;
  const shareText = `${t("daily.shareText", { ...monthDay(data.date), n: data.count })} #${HASHTAG}`;

  // ページを開いたら自動で作る
  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    composeDailyImage({ siteName: config.siteName, host, data })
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
  }, [data, host]);

  const canShareFile = (f: File) => {
    try {
      return typeof navigator.canShare === "function" && navigator.canShare({ files: [f] });
    } catch {
      return false;
    }
  };

  if (error) return <p className="error">{error}</p>;
  if (!made) return <p className="muted">{t("daily.making")}</p>;
  return (
    <div className="chain-image-result daily-image">
      <img src={made.url} alt={t("daily.alt", monthDay(data.date))} width={1080} height={1350} />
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
