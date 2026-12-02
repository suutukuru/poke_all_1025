import { useEffect } from "react";
import type { ThemeInfo } from "../../shared/types";
import { isFreeTheme } from "../../shared/themes";

/** モード選択のモーダル */
export function ModeModal({
  themes,
  current,
  onSelect,
  onClose,
  fromMemory,
  onFromMemory,
}: {
  themes: ThemeInfo[];
  current: string;
  onSelect: (slug: string) => void;
  onClose: () => void;
  fromMemory: boolean;
  onFromMemory: (v: boolean) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.documentElement.classList.add("modal-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("modal-open");
    };
  }, [onClose]);

  const main = themes.filter((t) => t.group === "main");
  const regions = themes.filter((t) => t.group === "region");
  const ready = (t: ThemeInfo) => t.total > 0 && (t.first !== null || isFreeTheme(t.slug));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="モードを選ぶ" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong>モードを選ぶ</strong>
          <button type="button" className="modal-close" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </div>
        <label className={`memory-toggle${fromMemory ? " is-on" : ""}`}>
          <input type="checkbox" checked={fromMemory} onChange={(e) => onFromMemory(e.target.checked)} />
          <span className="mode-text">
            <strong>うろ覚えモード</strong>
            <span className="muted small">新しく始めるリレーを「お手本を見ずに描く」リレーにします。続きを描く人もうろ覚えで描きます</span>
          </span>
        </label>
        <ul className="mode-list">
          {main.map((t) => (
            <li key={t.slug}>
              <button
                type="button"
                className={`mode-item${t.slug === current ? " is-on" : ""}`}
                disabled={!ready(t)}
                onClick={() => onSelect(t.slug)}
              >
                <span className="mode-text">
                  <strong>{t.name}</strong>
                  <span className="muted small">{t.description}</span>
                </span>
                <span className="mode-side">{!ready(t) ? "準備中" : isFreeTheme(t.slug) ? "自由" : `${t.total}匹`}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="modes-sub">地方図鑑（その地方で初登場したポケモンを図鑑番号順に）</p>
        <div className="region-grid">
          {regions.map((t) => (
            <button
              key={t.slug}
              type="button"
              className={`region-chip${t.slug === current ? " is-on" : ""}${ready(t) ? "" : " is-disabled"}`}
              disabled={!ready(t)}
              onClick={() => onSelect(t.slug)}
            >
              {t.name.replace("図鑑", "")}
              <span className="region-count">{ready(t) ? `${t.total}匹` : "準備中"}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
