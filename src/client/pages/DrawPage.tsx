import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { DrawCanvas, type DrawCanvasHandle } from "../drawing/DrawCanvas";
import { composeOgp, exportDrawing } from "../drawing/export";
import { ApiError, apiGet, apiPost } from "../api";
import { config } from "../config";
import { Turnstile } from "../components/Turnstile";
import { PokemonPicker } from "../components/PokemonPicker";
import { THEMES } from "../../shared/themes";
import { ErrorView, Loading } from "../components/Status";
import { load, loadFromMemory, rememberMySubmission, save } from "../storage";
import { NICKNAME_MAX_LENGTH } from "../../shared/constants";
import type { CreateSubmissionResult, HoleInfo, NextData, PokemonRef, StartData, ThemeRef } from "../../shared/types";
import { useTitle } from "../hooks";
import { AdSlot } from "../components/AdSlot";

type Phase = "ready" | "loading" | "drawing" | "confirm" | "posting";
interface Topic {
  theme: ThemeRef;
  /** 描くポケモン。なんでもOKモードでは描く人が選ぶ（選ぶまで null） */
  pokemon: PokemonRef | null;
  /** なんでもOKモード */
  free: boolean;
  depth: number;
  /** そのさらに次のポケモン（共有カードに「次は〇〇」と書く） */
  following: PokemonRef | null;
}

/** 描画中はページのスクロール・ピンチズーム（ページ全体の）を止める */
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

export function DrawPage({ mode }: { mode: "relay" | "start" | "free" | "fill" }) {
  const { token = "", dex = "", id: holeId = "" } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const themeParam = search.get("theme") || "allstars";
  const streak = Math.max(Math.floor(Number(search.get("streak"))) || 1, 1);

  const [phase, setPhase] = useState<Phase>("ready");
  const [topic, setTopic] = useState<Topic | null>(null);
  const [startInfo, setStartInfo] = useState<StartData | null>(null);
  const [fatal, setFatal] = useState<{ message: string; status?: number } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [blank, setBlank] = useState(false);
  const [nickname, setNickname] = useState(() => load("uroboe.nick") ?? "");
  // うろ覚えかどうかはリレー単位。新しく始めるときは自分の設定、続きのときは親のリレーに従う
  const [fromMemory, setFromMemory] = useState(() => (mode === "start" || mode === "free" ? loadFromMemory() : false));
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [turnstileMount, setTurnstileMount] = useState(0);
  const [postError, setPostError] = useState<string | null>(null);
  const canvasRef = useRef<DrawCanvasHandle>(null);

  useTitle(`お絵描き — ${config.siteName}`);
  // 上の広告はスマホにも出す（そのぶんキャンバスが少し小さくなる）。ただしキャンバスが280pxを切るほど縦が短い画面には出さない。
  // 開いたときに一度だけ決める（styles.css の .has-top-ad .studio の --vp と同じ計算）
  const [topAd] = useState(() => {
    if (typeof window === "undefined") return false;
    const w = window.innerWidth >= 900 ? 640 : Math.min(window.innerWidth - 24, 640);
    return Math.min(w, window.innerHeight - 310) >= 280;
  });
  useLockViewport(phase === "drawing");

  // 開始投稿：描き始めてよいポケモンか確認（名前は自分で選んだものなので先に出してよい）
  useEffect(() => {
    if (mode !== "start") return;
    apiGet<StartData>(`/start/${dex}?theme=${encodeURIComponent(themeParam)}`)
      .then((d) => {
        setStartInfo(d);
        if (d.allowed) {
          setTopic({ theme: d.theme, pokemon: { id: d.pokemon.id, name: d.pokemon.name }, free: false, depth: 1, following: d.following });
          setPhase("drawing");
        }
      })
      .catch((e: ApiError) => setFatal({ message: e.message, status: e.status }));
  }, [mode, dex]);

  const begin = useCallback(async () => {
    setPostError(null);
    if (mode === "fill") {
      // 穴埋め：抜けた絵と同じポケモンを、同じ位置に描く
      setPhase("loading");
      try {
        const h = await apiGet<HoleInfo>(`/holes/${holeId}`);
        setTopic({ theme: h.theme, pokemon: h.pokemon, free: false, depth: h.depth, following: h.following });
        setFromMemory(h.fromMemory);
      } catch (e) {
        const err = e as ApiError;
        if (err.code === "hole_filled" && typeof err.data.replacedBy === "string") {
          navigate(`/s/${err.data.replacedBy}`, { replace: true });
          return;
        }
        setFatal({ message: err.message, status: err.status });
        return;
      }
      setPhase("drawing");
      return;
    }
    if (mode === "relay") {
      setPhase("loading");
      try {
        const next = await apiGet<NextData>(`/r/${token}/next`);
        setTopic({ theme: next.theme, pokemon: next.pokemon, free: next.free, depth: next.depth, following: next.following });
        setFromMemory(next.fromMemory);
      } catch (e) {
        const err = e as ApiError;
        setFatal({ message: err.message, status: err.status });
        return;
      }
    }
    setPhase("drawing");
  }, [mode, token, holeId, navigate]);

  // 次のお題は秘密にしないので、開いたらすぐ描きはじめる
  useEffect(() => {
    if (mode === "free") {
      // なんでもOKモードで新しく始める：描くポケモンは描く人が選ぶ
      const t = THEMES.free;
      setTopic({ theme: { slug: t.slug, name: t.name }, pokemon: null, free: true, depth: 1, following: null });
      setPhase("drawing");
      return;
    }
    if ((mode === "relay" || mode === "fill") && phase === "ready") void begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 描画中・確認中のうっかり離脱を防ぐ（下書きは自動保存もしている）
  useEffect(() => {
    if (phase !== "drawing" && phase !== "confirm") return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  const finish = () => {
    const handle = canvasRef.current;
    if (!handle) return;
    setBlank(handle.isEmpty());
    setPreview(handle.exportCanvas().toDataURL("image/png"));
    setPhase("confirm");
  };

  const setChosen = (p: PokemonRef | null) => setTopic((t) => (t ? { ...t, pokemon: p } : t));

  const submit = async () => {
    const handle = canvasRef.current;
    if (!handle || !topic) return;
    const pokemon = topic.pokemon;
    if (!pokemon) {
      setPostError("描いたポケモンを選んでください");
      return;
    }
    setPhase("posting");
    setPostError(null);
    try {
      const cv = handle.exportCanvas();
      const [image, ogp] = await Promise.all([
        exportDrawing(cv),
        composeOgp(cv, {
          pokemonName: pokemon.name,
          nextName: topic.free ? null : (topic.following?.name ?? null),
          freeNext: topic.free,
          themeName: topic.theme.name,
          fromMemory,
          siteName: config.siteName,
        }),
      ]);
      const form = new FormData();
      if (mode === "relay") form.set("parent_token", token);
      else if (mode === "fill") form.set("fill_id", holeId);
      else {
        form.set("start_pokemon_id", String(pokemon.id));
        form.set("theme", topic.theme.slug);
      }
      form.set("pokemon_id", String(pokemon.id));
      if (nickname.trim()) form.set("nickname", nickname.trim());
      if ((mode === "start" || mode === "free") && fromMemory) form.set("from_memory", "1");
      form.set("cf-turnstile-response", turnstileToken);
      form.set("image", image, `drawing.${image.type.split("/")[1]}`);
      form.set("ogp", ogp, "ogp.jpg");
      const res = await apiPost<CreateSubmissionResult>("/submissions", form);
      handle.clearDraft();
      save("uroboe.nick", nickname.trim());
      rememberMySubmission({
        id: res.id,
        shareToken: res.shareToken,
        pokemonName: pokemon.name,
        depth: topic.depth,
        createdAt: new Date().toISOString(),
      });
      navigate(`/s/${res.id}/done?streak=${streak}${res.filled ? "&filled=1" : ""}`, {
        replace: true,
        state: { shareToken: res.shareToken, pokemonId: pokemon.id, pokemonName: pokemon.name, depth: topic.depth, imageUrl: preview },
      });
    } catch (e) {
      // ボット対策を入れる前に開いた画面：サイトキーを受け取って確認欄を出し直す（描いた絵はそのまま）
      const siteKey = e instanceof ApiError && e.code === "turnstile_failed" ? e.data.siteKey : null;
      if (typeof siteKey === "string" && siteKey && !config.turnstileSiteKey) {
        config.turnstileSiteKey = siteKey;
        setTurnstileMount((n) => n + 1);
        setPostError("ボット対策の確認を表示しました。確認が終わったら、もう一度「投稿する」を押してください");
        setPhase("confirm");
        return;
      }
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

  if (phase === "ready" || phase === "loading" || !topic) return <Loading />;

  const draftKey =
    mode === "relay" ? `r:${token}` : mode === "fill" ? `h:${holeId}` : mode === "free" ? "free:start" : `p:${themeParam}:${topic?.pokemon?.id ?? dex}`;

  return (
    <div className={`draw-page${fromMemory ? " is-memory" : ""}${topAd ? " has-top-ad" : ""}`}>
      {/*
        上の広告は小さな固定サイズ（320×50）にして、下の「できた！」ボタン・ツールと間をあける。
        パレットやキャンバスのすぐ近くは誤タップが起きやすいので置かない
      */}
      {topAd && <AdSlot placement="draw_top" name="お絵描き：画面の一番上（320×50）" size={{ width: 320, height: 50 }} />}
      <div className="topic-bar">
        <div className="topic-text">
          <span className="eyebrow">
            {mode === "fill" && "穴埋め・"}#{topic.depth}（{topic.theme.name}）{streak > 1 && `・連続 ${streak}匹目`}
          </span>
          <div className="topic-line">
            {topic.free ? (
              <PokemonPicker value={topic.pokemon} onChange={setChosen} />
            ) : (
              <strong className="topic-inline">{topic.pokemon?.name}</strong>
            )}
            <span
              className={`relay-kind${fromMemory ? " is-memory" : ""}`}
              title={fromMemory ? "うろ覚えリレー：お手本を見ずに描こう" : "ふつうのリレー：資料を見て描いてもOK"}
            >
              {fromMemory ? "うろ覚え：お手本を見ないで" : "ふつう：資料を見てもOK"}
            </span>
          </div>
        </div>
        {phase === "drawing" && (
          <button type="button" className="btn btn-small" onClick={finish}>
            できた！
          </button>
        )}
      </div>

      <div className={phase === "drawing" ? "" : "visually-hidden-canvas"}>
        <DrawCanvas ref={canvasRef} draftKey={draftKey} />
      </div>

      {(phase === "confirm" || phase === "posting") && (
        <div className="confirm panel">
          {preview && <img className="preview" src={preview} alt="描いた絵" width={512} height={512} />}
          <button type="button" className="btn btn-small btn-ghost" onClick={() => setPhase("drawing")} disabled={phase === "posting"}>
            ← もどって描き足す
          </button>
          {blank ? (
            <p className="error">白紙のままでは投稿できません。</p>
          ) : (
            <>
              {topic.free && (
                <div className="field">
                  <span>描いたポケモン</span>
                  <PokemonPicker value={topic.pokemon} onChange={setChosen} />
                </div>
              )}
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
                投稿すると<Link to="/terms" target="_blank">利用規約</Link>に同意したものとみなします。ニックネームに個人情報を入力しないでください。
              </p>
              <Turnstile key={turnstileMount} onToken={setTurnstileToken} resetKey={turnstileReset} />
              {postError && <p className="error">{postError}</p>}
              <button
                type="button"
                className="btn btn-big"
                onClick={submit}
                disabled={phase === "posting" || !topic.pokemon || (!!config.turnstileSiteKey && !turnstileToken)}
              >
                {phase === "posting"
                  ? "投稿中…"
                  : config.turnstileSiteKey && !turnstileToken
                    ? "確認中…"
                    : "投稿してバトンを渡す"}
              </button>
            </>
          )}
        </div>
      )}

      {/*
        広告は「できた！」のあとの確認画面だけ。描いている最中はキャンバスやパレットのすぐ近くになり、
        指やペンが当たって誤クリックになりやすい（AdSense の規約違反になりうる）ので出さない
      */}
      {(phase === "confirm" || phase === "posting") && (
        <div className="draw-ad">
          <AdSlot placement="draw_confirm" name="お絵描き：投稿の確認画面の下" />
        </div>
      )}
    </div>
  );
}
