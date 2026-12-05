import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { t } from "../i18n";

export interface StripItem {
  id: string;
  label: string; // 「#100」「#101-a」など
  name: string;
  imageUrl: string | null; // null は非表示の絵
  current?: boolean;
  /** 非表示の絵のうち、描き直して埋められるもの */
  fillable?: boolean;
  /** 非表示の理由（確認中か削除済みか） */
  removed?: "hidden" | "deleted";
}

/** 絵を横に並べてスクロールで見ていく帯。align="end" で最後（いまの絵）が見える位置から始める */
export function Strip({ items, align = "start", ariaLabel }: { items: StripItem[]; align?: "start" | "end"; ariaLabel: string }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cur = el.querySelector<HTMLElement>(".strip-item.is-current");
    if (cur) el.scrollLeft = cur.offsetLeft - el.clientWidth + cur.clientWidth + 16;
    else if (align === "end") el.scrollLeft = el.scrollWidth;
  }, [items, align]);

  return (
    <ol className="strip" ref={ref} aria-label={ariaLabel}>
      {items.map((it) => (
        <li key={it.id} className={`strip-item${it.current ? " is-current" : ""}`}>
          {it.imageUrl === null && it.fillable ? (
            <Link to={`/s/${it.id}/fill`} className="strip-card is-hidden is-hole" title={t("hole.fillTitle", { name: it.name })}>
              <span className="strip-thumb">{t("hole.stripFill")}</span>
              <span className="strip-label">{it.label}</span>
              <span className="strip-name">{it.name}</span>
            </Link>
          ) : it.imageUrl === null ? (
            <span className="strip-card is-hidden">
              <span className="strip-thumb">{t(it.removed === "deleted" ? "hole.stripDeleted" : "hole.stripReview")}</span>
              <span className="strip-label">{it.label}</span>
              <span className="strip-name">{it.name}</span>
            </span>
          ) : (
            <Link to={`/s/${it.id}`} className="strip-card" aria-current={it.current ? "page" : undefined}>
              <img className="strip-thumb" src={it.imageUrl} alt={t("common.drawingAlt", { name: it.name })} loading="lazy" width={120} height={120} />
              <span className="strip-label">{it.label}</span>
              <span className="strip-name">{it.name}</span>
            </Link>
          )}
        </li>
      ))}
    </ol>
  );
}

/** 0 → a, 25 → z, 26 → aa … */
export function branchLetter(i: number): string {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    n--;
    s = String.fromCharCode(97 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}
