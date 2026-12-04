import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiPost } from "../api";
import { loadUpdatesSince, myIds, saveUpdatesSince } from "../storage";
import type { ContinuationNotice, MyUpdates } from "../../shared/types";
import { t } from "../i18n";

/** 同じ画面を行き来するたびに問い合わせないよう、1分は前の結果を使う */
const INTERVAL_MS = 60_000;
let lastFetch = 0;
let cached: ContinuationNotice[] = [];
const SHOW = 3;

/** 自分の絵に続きが描かれたら、ページの上に知らせる（投稿したブラウザでだけ） */
export function UpdatesBanner() {
  const { pathname } = useLocation();
  const [items, setItems] = useState<ContinuationNotice[]>(cached);
  const hidden = /\/(draw|fill)$/.test(pathname) || pathname.startsWith("/admin");

  useEffect(() => {
    if (hidden) return;
    const ids = myIds();
    if (ids.length === 0) return;
    if (Date.now() - lastFetch < INTERVAL_MS) {
      setItems(cached);
      return;
    }
    lastFetch = Date.now();
    let alive = true;
    apiPost<MyUpdates>("/my/updates", { ids, since: loadUpdatesSince() })
      .then((r) => {
        cached = r.items;
        if (alive) setItems(r.items);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pathname, hidden]);

  if (hidden || items.length === 0) return null;

  /** 見たことにする：一番新しい続きの時刻まで進める */
  const markSeen = () => {
    const latest = items.reduce((m, it) => (it.latest.createdAt > m ? it.latest.createdAt : m), loadUpdatesSince());
    saveUpdatesSince(latest);
    cached = [];
    setItems([]);
  };
  const total = items.reduce((n, it) => n + it.count, 0);

  return (
    <aside className="updates-banner" aria-live="polite">
      <div className="updates-head">
        <strong>{t("updates.title", { n: total })}</strong>
        <button type="button" className="updates-close" onClick={markSeen} aria-label={t("updates.close")}>
          ✕
        </button>
      </div>
      <ul className="updates-list">
        {items.slice(0, SHOW).map((it) => (
          <li key={it.parent.id}>
            <Link to={`/s/${it.latest.id}`} onClick={markSeen}>
              <img src={it.latest.imageUrl} alt="" width={44} height={44} loading="lazy" />
              <span>
                {t("updates.item", { parent: it.parent.pokemon.name, latest: it.latest.pokemon.name })}
                {it.count > 1 && <small>{t("updates.more", { n: it.count - 1 })}</small>}
                {it.latest.nickname && <small>{t("updates.by", { name: it.latest.nickname })}</small>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length > SHOW && <p className="small muted">{t("updates.rest", { n: items.length - SHOW })}</p>}
    </aside>
  );
}
