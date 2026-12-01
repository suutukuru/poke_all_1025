import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import type { LineageData } from "../../shared/types";

/** 詳細ページ用：リレーのつながりを横に並べたフィルム。いまの絵を真ん中に表示する */
export function Filmstrip({ data }: { data: LineageData }) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(".film-item.is-current");
    const list = listRef.current;
    if (el && list) list.scrollLeft = el.offsetLeft - list.clientWidth / 2 + el.clientWidth / 2;
  }, [data]);

  return (
    <ol className="film" ref={listRef} aria-label="リレーのつながり">
      {data.items.map((it, i) => (
        <li key={it.id} className={`film-item${i === data.currentIndex ? " is-current" : ""}`}>
          {it.hidden ? (
            <span className="film-card is-hidden">
              <span className="film-thumb">非表示</span>
              <span className="film-name">{it.pokemon.name}</span>
            </span>
          ) : (
            <Link to={`/s/${it.id}`} className="film-card" aria-current={i === data.currentIndex ? "page" : undefined}>
              <img className="film-thumb" src={it.imageUrl} alt={`うろ覚えの${it.pokemon.name}`} loading="lazy" width={96} height={96} />
              <span className="film-name">{it.pokemon.name}</span>
            </Link>
          )}
          <span className="film-no">{i + 1}</span>
        </li>
      ))}
    </ol>
  );
}
