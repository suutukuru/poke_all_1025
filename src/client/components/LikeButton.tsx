import { useState } from "react";
import { apiPost } from "../api";
import { load, save } from "../storage";
import type { LikeResult } from "../../shared/types";
import { t } from "../i18n";

const KEY = "uroboe.likes";
function likedSet(): Set<string> {
  try {
    return new Set(JSON.parse(load(KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function remember(id: string, liked: boolean) {
  const s = likedSet();
  if (liked) s.add(id);
  else s.delete(id);
  save(KEY, JSON.stringify([...s].slice(-2000)));
}

/** いいね（1人1回、もう一度押すと取り消し）。自分がいいねしたかはブラウザに覚えておく */
export function LikeButton({ id, count, size = "small" }: { id: string; count: number; size?: "small" | "big" }) {
  const [liked, setLiked] = useState(() => likedSet().has(id));
  const [n, setN] = useState(count);
  const [busy, setBusy] = useState(false);

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    const next = !liked;
    // 先に見た目を変える（失敗したら戻す）
    setLiked(next);
    setN((v) => Math.max(0, v + (next ? 1 : -1)));
    setBusy(true);
    try {
      const r = await apiPost<LikeResult>(`/submissions/${id}/like`, { like: next });
      setLiked(r.liked);
      setN(r.likeCount);
      remember(id, r.liked);
    } catch {
      setLiked(!next);
      setN((v) => Math.max(0, v + (next ? -1 : 1)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`like-btn ${size}${liked ? " is-on" : ""}`}
      onClick={toggle}
      aria-pressed={liked}
      aria-label={t(liked ? "like.ariaOn" : "like.aria", { n })}
      title={t("like.label")}
    >
      <span className="like-heart" aria-hidden>
        {liked ? "♥" : "♡"}
      </span>
      <span className="like-count">{n}</span>
      {size === "big" && <span className="like-text">{t("like.label")}</span>}
    </button>
  );
}
