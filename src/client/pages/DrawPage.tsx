import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { DrawCanvas, type DrawCanvasHandle } from "../drawing/DrawCanvas";
import { composeOgp, exportDrawing } from "../drawing/export";
import { ApiError, apiGet, apiPost } from "../api";
import { config } from "../config";
import { Turnstile } from "../components/Turnstile";
import { ErrorView, Loading } from "../components/Status";
import { load, rememberMySubmission, save } from "../storage";
import { DRAW_SECONDS, MAX_STREAK, NICKNAME_MAX_LENGTH } from "../../shared/constants";
import type { CreateSubmissionResult, NextData, PokemonRef, StartData } from "../../shared/types";
import { useTitle } from "../hooks";

type Phase = "ready" | "loading" | "drawing" | "confirm" | "posting";
interface Topic {
  pokemon: PokemonRef;
  depth: number;
}

/** 描画中はページのスクロール・ピンチズームを止める */
function useLockViewport(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    html.classList.add("is-drawing");
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const prev = meta?.content;
    if (meta) meta.content = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";
    return () => {
      html.classList.remove("is-drawing");
      if (meta && prev) meta.content = prev;
    };
  }, [active]);
}

export function DrawPage({ mode }: { mode: "relay" | "start" }) {
  const { token = "", dex = "" } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const streak = Math.min(Math.max(Number(search.get("streak")) || 1, 1), MAX_STREAK);
  const autoStart = search.get("go") === "1";

  const [phase, setPhase] = useState<Phase>("ready");
  const [topic, setTopic] = useState<Topic | null>(null);
  const [startInfo, setStartInfo] = useState<StartData | null>(null);
  const [fatal, setFatal] = useState<{ message: string; status?: number } | null>(null);
  const [remaining, setRemaining] = useState(DRAW_SECONDS);
  const [preview, setPreview] = useState<string | null>(null);
  const [nickname, setNickname] = useState(() => load("uroboe.nick") ?? "");
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [postError, setPostError] = useState<string | null>(null);
  const [canvasKey, setCanvasKey] = useState(0);
  const canvasRef = useRef<DrawCanvasHandle>(null);

  useTitle(`お絵描き — ${config.siteName}`);
  useLockViewport(phase === "drawing");

  // 開始投稿：描き始めてよいポケモンか確認（名前は自分で選んだものなので先に出してよい）
  useEffect(() => {
    if (mode !== "start") return;
    apiGet<StartData>(`/start/${dex}`)
      .then((d) => {
        setStartInfo(d);
        if (d.allowed) setTopic({ pokemon: { id: d.pokemon.id, name: d.pokemon.name }, depth: 1 });
      })
      .catch((e: ApiError) => setFatal({ message: e.message, status: e.status }));
  }, [mode, dex]);

  const begin = useCallback(async () => {
    setPostError(null);
    if (mode === "relay") {
      setPhase("loading");
      try {
        const next = await apiGet<NextData>(`/r/${token}/next`);
        setTopic({ pokemon: next.pokemon, depth: next.depth });
      } catch (e) {
        const err = e as ApiError;
        setFatal({ message: err.message, status: err.status });
        return;
      }
    }
    setRemaining(DRAW_SECONDS);
    setPhase("drawing");
  }, [mode, token]);

  useEffect(() => {
    if (mode === "relay" && autoStart && phase === "ready") void begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 60秒タイマー（時間切れで自動的に確認画面へ）
  useEffect(() => {
    if (phase !== "drawing") return;
    const deadline = Date.now() + DRAW_SECONDS * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) finish();
    }, 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // 描画中・確認中のうっかり離脱を防ぐ
  useEffect(() => {
    if (phase !== "drawing" && phase !== "confirm") return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  const finish = () => {
    const cv = canvasRef.current?.canvas;
    if (cv) setPreview(cv.toDataURL("image/png"));
    setPhase("confirm");
  };

  const retryBlank = () => {
    setCanvasKey((k) => k + 1);
    setPreview(null);
    setRemaining(DRAW_SECONDS);
    setPhase("drawing");
  };

  const submit = async () => {
    const cv = canvasRef.current?.canvas;
    if (!cv || !topic) return;
    setPhase("posting");
    setPostError(null);
    try {
      const [image, ogp] = await Promise.all([
        exportDrawing(cv),
        composeOgp(cv, { pokemonName: topic.pokemon.name, depth: topic.depth, siteName: config.siteName }),
      ]);
      const form = new FormData();
      if (mode === "relay") form.set("parent_token", token);
      else form.set("start_pokemon_id", String(topic.pokemon.id));
      form.set("pokemon_id", String(topic.pokemon.id));
      if (nickname.trim()) form.set("nickname", nickname.trim());
      form.set("cf-turnstile-response", turnstileToken);
      form.set("image", image, image.type === "image/webp" ? "drawing.webp" : "drawing.png");
      form.set("ogp", ogp, "ogp.png");
      const res = await apiPost<CreateSubmissionResult>("/submissions", form);
      save("uroboe.nick", nickname.trim());
      rememberMySubmission({
        id: res.id,
        shareToken: res.shareToken,
        pokemonName: topic.pokemon.name,
        depth: topic.depth,
        createdAt: new Date().toISOString(),
      });
      navigate(`/s/${res.id}/done?streak=${streak}`, {
        replace: true,
        state: { shareToken: res.shareToken, pokemonName: topic.pokemon.name, depth: topic.depth, imageUrl: preview },
      });
    } catch (e) {
      setPostError(e instanceof Error ? e.message : "投稿に失敗しました");
      setTurnstileReset((n) => n + 1);
      setPhase("confirm");
    }
  };

  if (fatal) return <ErrorView message={fatal.message} status={fatal.status} />;
  if (mode === "start" && !startInfo) return <Loading />;
  if (mode === "start" && startInfo && !startInfo.allowed) {
    return (
      <div className="panel center">
        <h1 className="title">{startInfo.pokemon.name}</h1>
        <p>{startInfo.reason}</p>
        <p>
          <Link className="btn" to={`/p/${startInfo.pokemon.id}`}>
            みんなの{startInfo.pokemon.name}を見る
          </Link>
        </p>
      </div>
    );
  }

  if (phase === "ready" || phase === "loading") {
    return (
      <div className="panel center ready">
        {streak > 1 && <p className="streak">連続チャレンジ {streak}/{MAX_STREAK}匹目</p>}
        {mode === "start" && topic ? (
          <>
            <p className="eyebrow">新しいリレーのスタート</p>
            <h1 className="topic-name">{topic.pokemon.name}</h1>
          </>
        ) : (
          <>
            <p className="eyebrow">次のお題は…？</p>
            <h1 className="topic-name secret">？？？</h1>
          </>
        )}
        <ul className="rules">
          <li>お手本はありません。うろ覚えでOK！</li>
          <li>
            制限時間は<strong>{DRAW_SECONDS}秒</strong>。時間切れで自動的に終わります
          </li>
        </ul>
        <button type="button" className="btn btn-big" onClick={begin} disabled={phase === "loading"}>
          {phase === "loading" ? "お題を準備中…" : mode === "start" ? "60秒で描きはじめる" : "お題を見て描きはじめる"}
        </button>
      </div>
    );
  }

  return (
    <div className="draw-page">
      <div className="topic-bar">
        <div>
          <span className="eyebrow">
            {topic!.depth}代目のお題{streak > 1 && `（連続 ${streak}/${MAX_STREAK}）`}
          </span>
          <strong className="topic-inline">{topic!.pokemon.name}</strong>
        </div>
        {phase === "drawing" && (
          <div className="topic-actions">
            <div className={`timer${remaining <= 10 ? " is-hurry" : ""}`} aria-live="off">
              <span>{remaining}</span>秒
            </div>
            <button type="button" className="btn btn-small" onClick={finish}>
              できた！
            </button>
          </div>
        )}
      </div>

      <div className={phase === "drawing" ? "" : "visually-hidden-canvas"}>
        <DrawCanvas key={canvasKey} ref={canvasRef} disabled={phase !== "drawing"} />
      </div>

      {(phase === "confirm" || phase === "posting") && (
        <div className="confirm panel">
          {remaining === 0 && <p className="timeup">⏰ タイムアップ！</p>}
          {preview && <img className="preview" src={preview} alt="描いた絵" width={512} height={512} />}
          {canvasRef.current?.isEmpty() ? (
            <>
              <p className="error">白紙のままでは投稿できません。</p>
              <button type="button" className="btn" onClick={retryBlank}>
                もう一度描く
              </button>
            </>
          ) : (
            <>
              <label className="field">
                <span>ニックネーム（任意）</span>
                <input
                  value={nickname}
                  maxLength={NICKNAME_MAX_LENGTH}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="名無しのトレーナー"
                  autoComplete="nickname"
                />
              </label>
              <p className="fine">
                投稿すると<Link to="/terms" target="_blank">利用規約</Link>に同意したことになります。個人情報は書かないでね。
              </p>
              <Turnstile onToken={setTurnstileToken} resetKey={turnstileReset} />
              {postError && <p className="error">{postError}</p>}
              <button
                type="button"
                className="btn btn-big"
                onClick={submit}
                disabled={phase === "posting" || (!!config.turnstileSiteKey && !turnstileToken)}
              >
                {phase === "posting" ? "投稿中…" : "投稿してバトンを渡す"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
