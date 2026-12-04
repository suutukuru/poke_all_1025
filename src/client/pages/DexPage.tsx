import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ErrorView, Loading } from "../components/Status";
import { normalizeQuery } from "../kana";
import { config } from "../config";
import type { DexEntry } from "../../shared/types";
import { REGIONS, regionOf } from "../../shared/themes";
import { Rich, t } from "../i18n";

/** 全ポケモン一覧。図鑑番号順で表示する（お題順の全リストは出さない） */
export function DexPage() {
  const { data, error } = useApi<DexEntry[]>("/dex");
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const region = params.get("region") ?? "";
  const onlyEmpty = params.get("empty") === "1";
  useTitle(`${t("nav.dex")} — ${config.siteName}`);

  const update = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    const nq = normalizeQuery(q);
    return (data ?? []).filter(
      (p) => (!nq || normalizeQuery(p.name).includes(nq) || String(p.id) === nq) && (!region || regionOf(p.id)?.slug === region) && (!onlyEmpty || p.count === 0),
    );
  }, [data, q, region, onlyEmpty]);

  if (error) return <ErrorView message={error.message} />;
  if (!data) return <Loading />;
  const posted = data.filter((p) => p.count > 0).length;

  return (
    <div>
      <h1 className="title">{t("nav.dex")}</h1>
      <p className="muted">
        <Rich k="dexPage.posted" vars={{ total: data.length, n: posted }} tags={{ b: (s) => <strong>{s}</strong> }} />
      </p>
      <div className="filters">
        <input value={q} onChange={(e) => update("q", e.target.value)} placeholder={t("dexPage.search")} aria-label={t("dexPage.searchLabel")} />
        <select value={region} onChange={(e) => update("region", e.target.value)} aria-label={t("dexPage.region")}>
          <option value="">{t("dexPage.allRegions")}</option>
          {REGIONS.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.name}
            </option>
          ))}
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={onlyEmpty} onChange={(e) => update("empty", e.target.checked ? "1" : "")} />
          {t("dexPage.onlyEmpty")}
        </label>
      </div>
      {filtered.length === 0 ? (
        <p className="muted">{t("dexPage.none")}</p>
      ) : (
        <ul className="dex">
          {filtered.map((p) => (
            <li key={p.id}>
              <Link to={`/p/${p.id}`} className={`dex-item${p.count > 0 ? " is-posted" : ""}`}>
                <span className="dex-no">{String(p.id).padStart(4, "0")}</span>
                <span className="dex-name">{p.name}</span>
                <span className="dex-count">{p.count > 0 ? t("dexPage.count", { n: p.count }) : t("dexPage.unposted")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
