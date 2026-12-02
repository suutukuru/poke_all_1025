import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { adminFetch } from "../api";
import { load, save } from "../storage";
import { useTitle } from "../hooks";
import { SONG_VIDEOS, THEMES } from "../../shared/themes";
import type { SongMarksData } from "../../shared/types";

// ---- YouTube IFrame API（埋め込みプレーヤーを操作して再生位置を読む） ----
interface YTPlayer {
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getPlayerState(): number;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}
let ytLoader: Promise<void> | null = null;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (!ytLoader) {
    ytLoader = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve();
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    });
  }
  return ytLoader;
}

function fmt(sec: number | null | undefined) {
  if (sec == null) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

type Marks = Record<number, number | null>;

/** 曲の中で各ポケモンが呼ばれる時刻を記録する管理ツール */
export function SongMarksPage() {
  useTitle("曲のタイミング記録");
  const themes = Object.keys(SONG_VIDEOS);
  const [theme, setTheme] = useState(themes[0]);
  const [data, setData] = useState<SongMarksData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [marks, setMarks] = useState<Marks>({});
  const [dirty, setDirty] = useState<Set<number>>(new Set());
  const [cur, setCur] = useState(0);
  const [offset, setOffset] = useState(() => Number(load("uroboe.markOffset") ?? "0.25") || 0);
  const [saving, setSaving] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [shiftBy, setShiftBy] = useState(1);
  const [confirmShift, setConfirmShift] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const playerRef = useRef<YTPlayer | null>(null);
  const playerEl = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const backupKey = `uroboe.marksBackup.${theme}`;

  // 読み込み（保存前の記録がブラウザに残っていれば復元）
  useEffect(() => {
    setData(null);
    adminFetch<SongMarksData>(`/marks?theme=${theme}`)
      .then((d) => {
        const m: Marks = {};
        for (const it of d.items) m[it.pokemonId] = it.seconds;
        let restored = new Set<number>();
        try {
          const b = JSON.parse(load(backupKey) ?? "null") as Marks | null;
          if (b) {
            for (const [k, v] of Object.entries(b)) m[Number(k)] = v;
            restored = new Set(Object.keys(b).map(Number));
          }
        } catch {
          /* noop */
        }
        setMarks(m);
        setDirty(restored);
        setData(d);
        const firstEmpty = d.items.findIndex((it) => m[it.pokemonId] == null);
        setCur(firstEmpty === -1 ? d.items.length : firstEmpty);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "読み込めませんでした"));
  }, [theme, backupKey, reloadKey]);

  // プレーヤー
  useEffect(() => {
    if (!data || !playerEl.current) return;
    let alive = true;
    loadYouTubeApi().then(() => {
      if (!alive || !playerEl.current || !window.YT) return;
      playerRef.current = new window.YT.Player(playerEl.current, {
        videoId: data.videoId,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
      });
    });
    return () => {
      alive = false;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [data]);

  useEffect(() => save("uroboe.markOffset", String(offset)), [offset]);

  const items = data?.items ?? [];
  const now = () => playerRef.current?.getCurrentTime() ?? 0;

  // 再生位置の補間：プレーヤーの値はこまめに更新されないことがあるので、
  // 50ミリ秒ごとに「再生位置」と「そのときの時計」を控え、押した瞬間の位置を時計の差から計算する
  const clock = useRef<{ t: number; at: number; playing: boolean } | null>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const p = playerRef.current;
      if (!p || typeof p.getCurrentTime !== "function") return;
      const t = p.getCurrentTime();
      const playing = p.getPlayerState?.() === 1;
      const prev = clock.current;
      // 値が変わったとき（または止まっているとき）だけ基準を更新する
      if (!prev || t !== prev.t || !playing) clock.current = { t, at: performance.now(), playing };
      else clock.current = { ...prev, playing };
    }, 50);
    return () => clearInterval(id);
  }, [data]);
  const timeAt = (at: number) => {
    const c = clock.current;
    if (!c) return now();
    return c.playing ? c.t + (at - c.at) / 1000 : c.t;
  };
  const seek = (t: number, play = true) => {
    const p = playerRef.current;
    if (!p) return;
    p.seekTo(Math.max(0, t), true);
    if (play) p.playVideo();
  };

  const setMark = useCallback(
    (pokemonId: number, seconds: number | null) => {
      setMarks((m) => {
        const next = { ...m, [pokemonId]: seconds === null ? null : Math.max(0, Math.round(seconds * 100) / 100) };
        setDirty((d) => {
          const nd = new Set(d).add(pokemonId);
          // 保存前の記録をブラウザにも控える
          const backup: Marks = {};
          for (const id of nd) backup[id] = next[id] ?? null;
          save(backupKey, JSON.stringify(backup));
          return nd;
        });
        return next;
      });
    },
    [backupKey],
  );

  const markNow = useCallback((at: number = performance.now()) => {
    if (cur >= items.length) return;
    setMark(items[cur].pokemonId, timeAt(at) - offset);
    setCur((c) => Math.min(items.length, c + 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, items, offset, setMark]);

  const back = useCallback(() => {
    const target = Math.max(0, cur - 1);
    setCur(target);
    const prev = items[target - 1];
    const t = prev ? marks[prev.pokemonId] : null;
    seek(t != null ? t : now() - 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, items, marks]);

  const saveAll = useCallback(async () => {
    if (dirty.size === 0) return;
    setSaving("保存中…");
    try {
      const r = await adminFetch<{ saved: number; cleared: number }>("/marks", {
        method: "PUT",
        body: { theme, marks: [...dirty].map((id) => ({ pokemonId: id, seconds: marks[id] ?? null })) },
      });
      setDirty(new Set());
      save(backupKey, "null");
      setSaving(`保存しました（${r.saved}件${r.cleared ? `・消去${r.cleared}件` : ""}）`);
    } catch (e) {
      setSaving(e instanceof Error ? `保存できませんでした：${e.message}` : "保存できませんでした");
    }
  }, [dirty, marks, theme, backupKey]);

  /** 保存済みの記録を全部まとめてずらす（未保存の分は先に保存してから） */
  const shiftAll = async () => {
    setConfirmShift(false);
    try {
      if (dirty.size) await saveAll();
      const r = await adminFetch<{ shifted: number }>("/marks/shift", { method: "POST", body: { theme, delta: shiftBy } });
      setSaving(`${r.shifted}件を${shiftBy > 0 ? `${shiftBy}秒遅く` : `${-shiftBy}秒早く`}しました`);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setSaving(e instanceof Error ? `ずらせませんでした：${e.message}` : "ずらせませんでした");
    }
  };

  // 25匹記録するごとに自動で保存
  useEffect(() => {
    if (dirty.size >= 25) void saveAll();
  }, [dirty, saveAll]);

  // キーボード：スペース＝今！、← / Backspace＝1匹戻る、R＝3秒戻す
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === " ") {
        e.preventDefault();
        if (!e.repeat) markNow(performance.now());
      } else if (e.key === "ArrowLeft" || e.key === "Backspace") {
        e.preventDefault();
        back();
      } else if (e.key.toLowerCase() === "r") {
        seek(now() - 3);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markNow, back]);

  // 記録中の行が見えるようにスクロール
  useEffect(() => {
    // scrollIntoView はページ全体も動かしてしまうので、一覧の中だけを動かす
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(".mark-row.is-current");
    if (list && row) list.scrollTop = row.offsetTop - list.offsetTop - list.clientHeight / 2 + row.clientHeight / 2;
  }, [cur]);

  const done = useMemo(() => items.filter((it) => marks[it.pokemonId] != null).length, [items, marks]);
  const visible = showAll ? items.map((it, i) => ({ it, i })) : items.map((it, i) => ({ it, i })).filter(({ i }) => i >= cur - 8 && i <= cur + 12);

  if (error) {
    return (
      <div className="panel center">
        <p className="error">{error}</p>
        <p>
          <Link to="/admin">管理画面でログインしてから開いてください</Link>
        </p>
      </div>
    );
  }
  if (!data) return <p className="loading">読み込み中…</p>;
  const current = items[cur];

  return (
    <div className="marks">
      <p className="small">
        <Link to="/admin">← 管理画面</Link>
      </p>
      <h1 className="title">曲のタイミング記録</h1>
      <div className="row marks-head">
        <label>
          モード：
          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            {themes.map((t) => (
              <option key={t} value={t}>
                {THEMES[t]?.name ?? t}
              </option>
            ))}
          </select>
        </label>
        <span className="muted small">
          記録済み {done} / {items.length}
        </span>
      </div>

      <div className="marks-player">
        <div ref={playerEl} />
      </div>

      <div className="marks-now panel center">
        {current ? (
          <>
            <p className="muted small">次に呼ばれるポケモン（{cur + 1}匹目）</p>
            <p className="marks-name">{current.name}</p>
            <p className="muted small">
              そのあと：{items.slice(cur + 1, cur + 4).map((it) => it.name).join(" → ") || "（最後）"}
            </p>
          </>
        ) : (
          <p className="marks-name">ぜんぶ記録しました 🎉</p>
        )}
        <div className="marks-buttons">
          <button type="button" className="btn btn-ghost" onClick={back} title="← / Backspace">
            ◀ 1匹戻る
          </button>
          <button
            type="button"
            className="btn btn-big marks-hit"
            // 指やマウスが触れた瞬間に記録する（click はスマホで遅れる・ダブルタップ扱いになるため使わない）
            onPointerDown={(e) => {
              e.preventDefault();
              markNow(performance.now());
            }}
            onClick={(e) => {
              if (e.detail === 0) markNow(performance.now()); // キーボードで押したとき
            }}
            onContextMenu={(e) => e.preventDefault()}
            disabled={!current}
            title="スペースキー"
          >
            ● 今！
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => seek(now() - 3)} title="R">
            ↺ 3秒戻す
          </button>
        </div>
        <div className="row">
          <button type="button" className="btn btn-small" onClick={saveAll} disabled={dirty.size === 0}>
            保存（未保存 {dirty.size}件）
          </button>
          {saving && <span className="small">{saving}</span>}
        </div>
        <label className="small marks-offset">
          押すのが遅れるぶんの補正：
          <input type="number" step={0.05} min={0} max={2} value={offset} onChange={(e) => setOffset(Number(e.target.value) || 0)} />
          秒早めて記録
        </label>
        <div className="marks-shift small">
          全部まとめて
          <input type="number" step={0.1} min={-60} max={60} value={shiftBy} onChange={(e) => setShiftBy(Number(e.target.value) || 0)} />
          秒ずらす（＋で遅く、−で早く）
          {confirmShift ? (
            <>
              <button type="button" className="btn btn-small btn-danger" onClick={shiftAll} disabled={!shiftBy}>
                本当にずらす
              </button>
              <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmShift(false)}>
                やめる
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmShift(true)} disabled={!shiftBy}>
              ずらす
            </button>
          )}
        </div>
        <p className="fine">PC：スペース＝今！／ ← ＝1匹戻る ／ R＝3秒戻す。25匹ごとに自動で保存します。保存前の記録はブラウザにも控えています。</p>
      </div>

      <div className="row marks-list-head">
        <strong>一覧</strong>
        <label className="checkbox small">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          全部表示
        </label>
      </div>
      <div className="marks-list" ref={listRef}>
        {visible.map(({ it, i }) => {
          const t = marks[it.pokemonId];
          const prevT = i > 0 ? marks[items[i - 1].pokemonId] : null;
          const outOfOrder = t != null && prevT != null && t < prevT;
          return (
            <div key={it.pokemonId} className={`mark-row${i === cur ? " is-current" : ""}${outOfOrder ? " is-warn" : ""}`}>
              <span className="mark-no">{i + 1}</span>
              <span className="mark-name">{it.name}</span>
              <span className="mark-time">{fmt(t)}</span>
              <span className="mark-actions">
                <button type="button" onClick={() => t != null && seek(t - 1)} disabled={t == null} title="この少し前から再生">
                  ▶
                </button>
                <button type="button" onClick={() => t != null && setMark(it.pokemonId, t - 0.2)} disabled={t == null} title="0.2秒早める">
                  −
                </button>
                <button type="button" onClick={() => t != null && setMark(it.pokemonId, t + 0.2)} disabled={t == null} title="0.2秒遅らせる">
                  ＋
                </button>
                <button type="button" onClick={() => setCur(i)} title="ここから記録しなおす">
                  ここから
                </button>
                <button type="button" onClick={() => setMark(it.pokemonId, null)} disabled={t == null} title="記録を消す">
                  ×
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
