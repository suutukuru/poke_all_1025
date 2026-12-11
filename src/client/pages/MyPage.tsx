import { useState } from "react";
import { Link } from "react-router-dom";
import { apiPost } from "../api";
import { config } from "../config";
import { useTitle } from "../hooks";
import { t } from "../i18n";
import { copyText } from "../components/ShareMenu";
import { anonToken, applySync, isAnonToken, mySubmissions, setAnonToken } from "../storage";
import type { MySync } from "../../shared/types";

/**
 * 自分の絵と、別の端末への引き継ぎ。
 * このサイトにはアカウントがなく、ブラウザごとの匿名トークンで「同じ人」を見分けている。
 * そのトークンを「引き継ぎコード」として別のブラウザに入れると、同じ人として続きができる
 * （自分の絵を消す・いいねを取り消す・続きのお知らせ）。
 * コードはURLに入れない（広告などの外部のスクリプトや履歴にURLが残らないように）
 */
export function MyPage() {
  useTitle(`${t("my.title")} — ${config.siteName}`);
  const [mine, setMine] = useState(mySubmissions);
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const code = anonToken();

  const sync = async () => {
    const s = await apiPost<MySync>("/my/sync", {});
    applySync(s);
    setMine(mySubmissions());
    return s;
  };

  const receive = async () => {
    const v = input.trim();
    if (!isAnonToken(v)) return setStatus({ ok: false, text: t("my.badCode") });
    if (v === code) return setStatus({ ok: false, text: t("my.sameCode") });
    if (mine.length > 0 && !window.confirm(t("my.confirmLose", { n: mine.length }))) return;
    setBusy(true);
    const before = code;
    setAnonToken(v);
    try {
      const s = await sync();
      setInput("");
      setStatus({ ok: true, text: t("my.received", { n: s.mine.length }) });
    } catch {
      setAnonToken(before);
      setStatus({ ok: false, text: t("my.failed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="panel prose my-page">
      <h1>{t("my.title")}</h1>

      <h2>{t("my.mineTitle", { n: mine.length })}</h2>
      {mine.length === 0 ? (
        <p className="muted">{t("my.none")}</p>
      ) : (
        <ul className="my-list">
          {mine.map((s) => (
            <li key={s.id}>
              <Link to={`/s/${s.id}`}>
                {t("my.item", { name: s.pokemonName, n: s.depth })}
              </Link>
              <span className="muted"> {s.createdAt.slice(0, 10)}</span>
            </li>
          ))}
        </ul>
      )}

      <h2>{t("my.sendTitle")}</h2>
      <p>{t("my.sendBody")}</p>
      <p className="warn">{t("my.secret")}</p>
      {show ? (
        <div className="pass-url">
          <input readOnly value={code} onFocus={(e) => e.currentTarget.select()} aria-label={t("my.codeLabel")} />
          <button
            type="button"
            className="btn btn-small"
            onClick={async () => {
              await copyText(code);
              setCopied(true);
            }}
          >
            {copied ? t("share.copied") : t("my.copy")}
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost" onClick={() => setShow(true)}>
          {t("my.show")}
        </button>
      )}

      <h2>{t("my.receiveTitle")}</h2>
      <p>{t("my.receiveBody")}</p>
      <div className="pass-url">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("my.codeLabel")}
          aria-label={t("my.codeLabel")}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" className="btn btn-small" disabled={busy || !input.trim()} onClick={receive}>
          {t("my.receive")}
        </button>
      </div>
      {status && <p className={status.ok ? "ok" : "error"}>{status.text}</p>}
    </article>
  );
}
