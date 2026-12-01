import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useApi, useTitle } from "../hooks";
import { ErrorView, Loading } from "../components/Status";
import { normalizeQuery } from "../kana";
import { config } from "../config";
import type { DexEntry } from "../../shared/types";

/** 全ポケモン一覧。図鑑番号順で表示する（お題順の全リストは出さない） */
export function DexPage() {
  const { data, error } = useApi<DexEntry[]>("/dex");
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const gen = Number(params.get("gen") ?? 0);
  const onlyEmpty = params.get("empty") === "1";
  useTitle(`ずかん — ${config.siteName}`);

  const update = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const gens = useMemo(() => [...new Set((data ?? []).map((p) => p.generation))].sort((a, b) => a - b), [data]);
  const filtered = useMemo(() => {
    const nq = normalizeQuery(q);
    return (data ?? []).filter(
      (p) => (!nq || normalizeQuery(p.name).includes(nq) || String(p.id) === nq) && (!gen || p.generation === gen) && (!onlyEmpty || p.count === 0),
    );
  }, [data, q, gen, onlyEmpty]);

  if (error) return <ErrorView message={error.message} />;
  if (!data) return <Loading />;
  const posted = data.filter((p) => p.count > 0).length;

  return (
    <div>
      <h1 className="title">ずかん</h1>
      <p className="muted">
        {data.length}匹中 <strong>{posted}</strong>匹に投稿があります。色のついたポケモンはみんなの絵が見られます。
      </p>
      <div className="filters">
        <input value={q} onChange={(e) => update("q", e.target.value)} placeholder="名前・図鑑番号で探す" aria-label="名前で検索" />
        <select value={gen} onChange={(e) => update("gen", e.target.value === "0" ? "" : e.target.value)} aria-label="世代">
          <option value={0}>すべての世代</option>
          {gens.map((g) => (
            <option key={g} value={g}>
              第{g}世代
            </option>
          ))}
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={onlyEmpty} onChange={(e) => update("empty", e.target.checked ? "1" : "")} />
          まだ投稿がないものだけ
        </label>
      </div>
      {filtered.length === 0 ? (
        <p className="muted">見つかりませんでした</p>
      ) : (
        <ul className="dex">
          {filtered.map((p) => (
            <li key={p.id}>
              <Link to={`/p/${p.id}`} className={`dex-item${p.count > 0 ? " is-posted" : ""}`}>
                <span className="dex-no">{String(p.id).padStart(4, "0")}</span>
                <span className="dex-name">{p.name}</span>
                <span className="dex-count">{p.count > 0 ? `${p.count}枚` : "未"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
