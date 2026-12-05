import { useEffect } from "react";
import type { ThemeInfo } from "../../shared/types";
import { isFreeTheme, REGIONS } from "../../shared/themes";
import { t } from "../i18n";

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
  const ready = (th: ThemeInfo) => th.total > 0 && (th.first !== null || isFreeTheme(th.slug));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={t("mode.title")} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong>{t("mode.title")}</strong>
          <button type="button" className="modal-close" onClick={onClose} aria-label={t("common.close")}>
            ×
          </button>
        </div>
        <label className={`memory-toggle${fromMemory ? " is-on" : ""}`}>
          <input type="checkbox" checked={fromMemory} onChange={(e) => onFromMemory(e.target.checked)} />
          <span className="mode-text">
            <strong>{t("mode.memory")}</strong>
            <span className="muted small">{t("mode.memoryDesc")}</span>
          </span>
        </label>
        <ul className="mode-list">
          {main.map((th) => (
            <li key={th.slug}>
              <button
                type="button"
                className={`mode-item${th.slug === current ? " is-on" : ""}`}
                disabled={!ready(th)}
                onClick={() => onSelect(th.slug)}
              >
                <span className="mode-text">
                  <strong>{th.name}</strong>
                  <span className="muted small">{th.description}</span>
                </span>
                <span className="mode-side">{!ready(th) ? t("mode.preparing") : isFreeTheme(th.slug) ? t("mode.free") : t("mode.count", { n: th.total })}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="modes-sub">{t("mode.regions")}</p>
        <div className="region-grid">
          {regions.map((th) => (
            <button
              key={th.slug}
              type="button"
              className={`region-chip${th.slug === current ? " is-on" : ""}${ready(th) ? "" : " is-disabled"}`}
              disabled={!ready(th)}
              onClick={() => onSelect(th.slug)}
            >
              {REGIONS.find((r) => r.slug === th.slug)?.name ?? th.name}
              <span className="region-count">{ready(th) ? t("mode.count", { n: th.total }) : t("mode.preparing")}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
