import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminFetch, setAdminPassword } from "../api";
import { REPORT_REASONS, type ReportReason } from "../../shared/constants";
import type { AdminSubmission, SubmissionStatus } from "../../shared/types";
import { useTitle } from "../hooks";

const FILTERS = [
  { key: "reported", label: "通報あり" },
  { key: "hidden", label: "非表示" },
  { key: "deleted", label: "削除済み" },
  { key: "recent", label: "最新100件" },
] as const;

const STATUS_LABEL: Record<SubmissionStatus, string> = { visible: "公開中", hidden: "非表示", deleted: "削除" };

/** 管理画面。Cloudflare Access で保護し、アプリ側でも ADMIN_EMAILS を照合する */
export function AdminPage() {
  useTitle("管理画面");
  const [me, setMe] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("reported");
  const [items, setItems] = useState<AdminSubmission[]>([]);
  const [words, setWords] = useState<{ word: string; created_at: string }[]>([]);
  const [newWord, setNewWord] = useState("");
  const [pokemons, setPokemons] = useState<{
    total: number;
    active: number;
    first: string | null;
    lists: { slug: string; name: string; total: number }[];
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [pwInput, setPwInput] = useState("");
  const tryLogin = useCallback(() => {
    setAuthError(null);
    adminFetch<{ email: string }>("/me")
      .then((r) => setMe(r.email))
      .catch((e) => {
        setAdminPassword(null);
        setAuthError(e.message);
      });
  }, []);
  useEffect(() => {
    tryLogin();
  }, [tryLogin]);

  const reload = useCallback(async () => {
    const [s, w] = await Promise.all([
      adminFetch<{ items: AdminSubmission[] }>(`/submissions?filter=${filter}`),
      adminFetch<{ items: { word: string; created_at: string }[] }>("/ngwords"),
    ]);
    setItems(s.items);
    setWords(w.items);
    setPokemons(await adminFetch("/pokemons"));
  }, [filter]);

  useEffect(() => {
    if (me) reload().catch((e) => setMsg(e.message));
  }, [me, reload]);

  const changeStatus = async (id: string, status: SubmissionStatus) => {
    if (status === "deleted" && !confirm("この投稿を削除しますか？（あとで復元できます）")) return;
    try {
      await adminFetch(`/submissions/${id}/status`, { method: "POST", body: { status } });
      setMsg(`${id} を「${STATUS_LABEL[status]}」にしました`);
      await reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "失敗しました");
    }
  };

  const addWord = async () => {
    if (!newWord.trim()) return;
    await adminFetch("/ngwords", { method: "POST", body: { word: newWord } }).catch((e) => setMsg(e.message));
    setNewWord("");
    await reload();
  };

  const importCsv = async (file: File, theme = "allstars") => {
    setImporting(true);
    try {
      const r = await adminFetch<{ count: number }>(`/pokemons/import?theme=${theme}`, { method: "POST", body: await file.text() });
      setMsg(`お題データを読み込みました（${r.count}匹）`);
      await reload();
    } catch (e) {
      setMsg(e instanceof Error ? `読み込めませんでした：${e.message}` : "読み込めませんでした");
    } finally {
      setImporting(false);
    }
  };

  const removeWord = async (w: string) => {
    await adminFetch(`/ngwords/${encodeURIComponent(w)}`, { method: "DELETE" }).catch((e) => setMsg(e.message));
    await reload();
  };

  if (authError) {
    return (
      <form
        className="panel center"
        onSubmit={(e) => {
          e.preventDefault();
          setAdminPassword(pwInput);
          tryLogin();
        }}
      >
        <h1 className="title">管理画面</h1>
        <p className="error">{authError}</p>
        <div className="row">
          <input type="password" value={pwInput} onChange={(e) => setPwInput(e.target.value)} placeholder="管理パスワード" autoComplete="current-password" />
          <button type="submit" className="btn btn-small">
            ログイン
          </button>
        </div>
      </form>
    );
  }
  if (!me) return <p className="loading">確認中…</p>;

  return (
    <div className="admin">
      <h1 className="title">管理画面</h1>
      <p className="muted small">
        ログイン中：{me === "password" ? "パスワード" : me}{" "}
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setAdminPassword(null);
            location.reload();
          }}
        >
          ログアウト
        </button>
      </p>
      {msg && <p className="notice">{msg}</p>}
      <p>
        <Link to="/admin/marks" className="btn btn-small btn-ghost">
          ♪ 曲のタイミング記録（ポケモンが呼ばれる瞬間）
        </Link>
      </p>

      <section className={`panel${pokemons && pokemons.active === 0 ? " needs-setup" : ""}`}>
        <h2 className="section-title">お題データ</h2>
        {pokemons && pokemons.active > 0 ? (
          <p>
            現在 <strong>{pokemons.active}匹</strong>（1匹目：{pokemons.first}）
          </p>
        ) : pokemons ? (
          <p className="error">まだお題データが入っていません。CSVファイルを選んでください。</p>
        ) : (
          <p className="muted">確認中…</p>
        )}
        <label className="btn btn-small">
          {importing ? "読み込み中…" : "CSVファイルを選んで読み込む"}
          <input
            type="file"
            accept=".csv,text/csv"
            hidden
            disabled={importing}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importCsv(f);
              e.target.value = "";
            }}
          />
        </label>
        <p className="fine">形式：order,dex,name,generation（1行目は見出し）。読み込み直すと順番・名前が更新されます。すでにある投稿は消えません。</p>

        {pokemons?.lists.map((l) => (
          <div key={l.slug} className="admin-theme">
            <p>
              <strong>{l.name}</strong>：{l.total > 0 ? `${l.total}匹（公開中）` : "まだ順番が入っていません（ホームでは「準備中」と表示）"}
            </p>
            <label className="btn btn-small btn-ghost">
              {l.name}の順番CSVを読み込む
              <input
                type="file"
                accept=".csv,text/csv"
                hidden
                disabled={importing}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importCsv(f, l.slug);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        ))}
        <p className="fine">モード用のCSVも同じ形式です（順番と図鑑番号だけを使います。ポケモンはオールスターズのデータに入っている必要があります）。</p>
      </section>

      <div className="tabs">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" className={`tab${filter === f.key ? " is-on" : ""}`} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="muted">該当する投稿はありません</p>
      ) : (
        <div className="admin-list">
          {items.map((s) => (
            <div key={s.id} className={`admin-item status-${s.status}`}>
              <a href={s.imageUrl} target="_blank" rel="noreferrer">
                <img src={s.imageUrl} alt="" width={140} height={140} loading="lazy" />
              </a>
              <div className="admin-info">
                <p>
                  <strong>{s.pokemon.name}</strong>（{s.depth}匹目）・{STATUS_LABEL[s.status]}
                </p>
                <p className="small">ニックネーム：{s.nickname ?? "—"}</p>
                <p className="small">
                  通報 {s.reportCount}件
                  {Object.entries(s.reasons).map(([k, n]) => (
                    <span key={k} className="chip small">
                      {REPORT_REASONS[k as ReportReason] ?? k} ×{n}
                    </span>
                  ))}
                </p>
                <p className="small muted">
                  {new Date(s.createdAt).toLocaleString("ja-JP")} ・ {s.id}
                </p>
                <div className="row">
                  {s.status === "visible" && <a href={`/s/${s.id}`} target="_blank" rel="noreferrer" className="btn btn-small btn-ghost">表示を確認</a>}
                  {s.status !== "hidden" && (
                    <button type="button" className="btn btn-small" onClick={() => changeStatus(s.id, "hidden")}>
                      非表示
                    </button>
                  )}
                  {s.status !== "deleted" && (
                    <button type="button" className="btn btn-small btn-danger" onClick={() => changeStatus(s.id, "deleted")}>
                      削除
                    </button>
                  )}
                  {s.status !== "visible" && (
                    <button type="button" className="btn btn-small btn-ghost" onClick={() => changeStatus(s.id, "visible")}>
                      復元
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <section className="panel">
        <h2 className="section-title">ニックネームのNGワード</h2>
        <p className="muted small">ひらがな/カタカナ、全角/半角、空白や記号の違いは同一視して判定します。</p>
        <div className="row">
          <input value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="追加するNGワード" />
          <button type="button" className="btn btn-small" onClick={addWord}>
            追加
          </button>
        </div>
        <div className="chips">
          {words.map((w) => (
            <span key={w.word} className="chip">
              {w.word}
              <button type="button" className="chip-x" onClick={() => removeWord(w.word)} aria-label={`${w.word}を削除`}>
                ×
              </button>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
