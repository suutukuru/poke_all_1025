import { useEffect, useState } from "react";
import { config } from "../config";
import { HASHTAG } from "../../shared/constants";
import type { LineageData } from "../../shared/types";
import { CHAIN_IMAGE_MAX, chainChunks, composeChainImage } from "../drawing/chainImage";
import { t } from "../i18n";
import { openExternal } from "./ShareMenu";

type Made = { url: string; file: File; label: string };
type Choice = { key: string; label: string; from: number; to: number };

/** 一本道を画像にして、保存・シェアするモーダル（スマホは共有シートから X などへそのまま送れる） */
export function ChainImageModal({ data, chainUrl, onClose }: { data: LineageData; chainUrl: string; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<string>("");
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<string | null>(null);
  const total = data.items.length;
  const finished = !data.lastHasNext;
  const host = new URL(config.siteOrigin || location.origin).host;
  const shareText = `${finished ? t("chainImg.shareGoal", { n: total }) : t("chainImg.shareOngoing", { n: total })} #${HASHTAG}`;

  // 全部まとめた1枚と、36匹ずつに分けた画像
  const choices: Choice[] = [{ key: "all", label: total > CHAIN_IMAGE_MAX ? t("chainImg.all", { n: total }) : t("chainImg.make", { n: total }), from: 0, to: total }];
  if (total > CHAIN_IMAGE_MAX) {
    for (const ch of chainChunks(total)) choices.push({ key: `${ch.from}`, label: t("chainImg.range", { from: ch.from + 1, to: ch.to }), from: ch.from, to: ch.to });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.documentElement.classList.add("modal-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("modal-open");
    };
  }, [onClose]);

  useEffect(() => () => void (made && URL.revokeObjectURL(made.url)), [made]);

  const make = async (ch: Choice) => {
    setBusy(ch.key);
    setError(null);
    setMade(null);
    setProgress("");
    try {
      const first = data.items.find((it) => !it.hidden);
      const blob = await composeChainImage({
        siteName: config.siteName,
        host,
        themeName: data.theme.name,
        fromMemory: !!(first && !first.hidden && first.fromMemory),
        total,
        finished,
        items: data.items.slice(ch.from, ch.to),
        offset: ch.from,
        onProgress: (d, n) => n > 36 && setProgress(t("chainImg.loading", { done: d, total: n })),
      });
      const part = ch.key === "all" ? "" : `-${ch.from + 1}-${ch.to}`;
      const file = new File([blob], `poke-baton-${total}${part}.jpg`, { type: "image/jpeg" });
      setMade({ url: URL.createObjectURL(blob), file, label: ch.label });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("chainImg.failed"));
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const canShareFile = (f: File) => {
    try {
      return typeof navigator.canShare === "function" && navigator.canShare({ files: [f] });
    } catch {
      return false;
    }
  };

  const share = async () => {
    if (!made) return;
    try {
      await navigator.share({ files: [made.file], text: `${shareText}\n${chainUrl}` });
    } catch {
      /* キャンセルなど */
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={t("chainImg.title")} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong>📸 {t("chainImg.title")}</strong>
          <button type="button" className="modal-close" onClick={onClose} aria-label={t("common.close")}>
            ✕
          </button>
        </div>
        <div className="chain-image-box">
          {total > CHAIN_IMAGE_MAX && (
            <p className="small muted">
              {t("chainImg.allNote", { n: CHAIN_IMAGE_MAX })}
            </p>
          )}
          <div className="row">
            {choices.map((ch) => (
              <button
                key={ch.key}
                type="button"
                className={`btn btn-small${ch.key === "all" ? "" : " btn-ghost"}`}
                disabled={busy !== null}
                onClick={() => make(ch)}
              >
                {busy === ch.key ? t("chainImg.busy") : ch.label}
              </button>
            ))}
          </div>
          {progress && <p className="small muted">{progress}</p>}
          {error && <p className="error">{error}</p>}
          {made && (
            <div className="chain-image-result">
              <img src={made.url} alt={t("chainImg.alt", { label: made.label })} />
              {made.file.size > 5 * 1024 * 1024 && <p className="small muted">{t("chainImg.tooBig")}</p>}
              <div className="row">
                {canShareFile(made.file) && (
                  <button type="button" className="btn" onClick={share}>
                    {t("chainImg.share")}
                  </button>
                )}
                <a className="btn btn-ghost" href={made.url} download={made.file.name}>
                  {t("chainImg.save")}
                </a>
                {/* リンクではなくボタン（広告ブロッカーに隠されないように。ShareMenu の openExternal を参照） */}
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => openExternal(`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(chainUrl)}`)}
                >
                  {t("chainImg.postX")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
