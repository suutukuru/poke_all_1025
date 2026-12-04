import { useMemo, useState } from "react";
import { useApi } from "../hooks";
import { normalizeQuery } from "../kana";
import type { DexEntry, PokemonRef } from "../../shared/types";
import { t } from "../i18n";

/** ポケモン名を入力して候補から選ぶ（ひらがな・カタカナ・図鑑番号で検索できる） */
export function PokemonPicker({ value, onChange, autoFocus }: { value: PokemonRef | null; onChange: (p: PokemonRef | null) => void; autoFocus?: boolean }) {
  const { data } = useApi<DexEntry[]>("/dex");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const nq = normalizeQuery(q);
    if (!nq || !data) return [];
    const starts: DexEntry[] = [];
    const contains: DexEntry[] = [];
    for (const p of data) {
      const n = normalizeQuery(p.name);
      if (n.startsWith(nq) || String(p.id) === nq) starts.push(p);
      else if (n.includes(nq)) contains.push(p);
    }
    return [...starts, ...contains].slice(0, 8);
  }, [q, data]);

  if (value) {
    return (
      <span className="picker-chosen">
        <strong className="topic-inline">{value.name}</strong>
        <button type="button" className="link-button" onClick={() => onChange(null)}>
          {t("picker.change")}
        </button>
      </span>
    );
  }

  const choose = (p: DexEntry) => {
    onChange({ id: p.id, name: p.name });
    setQ("");
    setOpen(false);
  };

  return (
    <div className="picker">
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches[0]) {
            e.preventDefault();
            choose(matches[0]);
          }
        }}
        placeholder={t("picker.placeholder")}
        aria-label={t("picker.label")}
        autoFocus={autoFocus}
        autoComplete="off"
      />
      {open && matches.length > 0 && (
        <ul className="picker-list" role="listbox">
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onPointerDown={(e) => {
                  e.preventDefault(); // 入力欄のフォーカスが外れる前に選ぶ
                  choose(p);
                }}
              >
                <span className="picker-no">{String(p.id).padStart(4, "0")}</span>
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && q && data && matches.length === 0 && <p className="picker-none">{t("picker.none")}</p>}
    </div>
  );
}
