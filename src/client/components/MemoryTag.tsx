import { t } from "../i18n";

/** うろ覚えモードで描いた絵に付けるタグ */
export function MemoryTag({ big = false }: { big?: boolean }) {
  return (
    <span className={`memory-tag${big ? " big" : ""}`} title={t("common.fromMemoryTitle")}>
      {t("common.fromMemory")}
    </span>
  );
}
