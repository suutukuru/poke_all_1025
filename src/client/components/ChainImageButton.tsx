import { useEffect, useState } from "react";
import { config } from "../config";
import { HASHTAG } from "../../shared/constants";
import type { LineageData } from "../../shared/types";
import { CHAIN_IMAGE_MAX, chainChunks, composeChainImage } from "../drawing/chainImage";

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
  const shareText = `${finished ? `${total}匹つながってゴール！` : `${total}匹つながったリレー！ 続きを描いてつなごう`} #${HASHTAG}`;

  // 全部まとめた1枚と、36匹ずつに分けた画像
  const choices: Choice[] = [{ key: "all", label: total > CHAIN_IMAGE_MAX ? `全部まとめて1枚（${total}匹）` : `画像を作る（${total}匹）`, from: 0, to: total }];
  if (total > CHAIN_IMAGE_MAX) {
    for (const ch of chainChunks(total)) choices.push({ key: `${ch.from}`, label: `${ch.from + 1}〜${ch.to}匹目`, from: ch.from, to: ch.to });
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
        onProgress: (d, t) => t > 36 && setProgress(`絵を読み込み中… ${d} / ${t}`),
      });
      const part = ch.key === "all" ? "" : `-${ch.from + 1}-${ch.to}`;
      const file = new File([blob], `poke-relay-${total}${part}.jpg`, { type: "image/jpeg" });
      setMade({ url: URL.createObjectURL(blob), file, label: ch.label });
    } catch (e) {
      setError(e instanceof Error ? e.message : "画像を作れませんでした");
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
      <div className="modal" role="dialog" aria-modal="true" aria-label="画像にしてシェア" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong>📸 画像にしてシェア</strong>
          <button type="button" className="modal-close" onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>
        <div className="chain-image-box">
          {total > CHAIN_IMAGE_MAX && (
            <p className="small muted">
              全部まとめた1枚は、絵が小さくなります。X には {CHAIN_IMAGE_MAX}匹ずつの画像が見やすいです（1回に4枚まで貼れます）。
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
                {busy === ch.key ? "作成中…" : ch.label}
              </button>
            ))}
          </div>
          {progress && <p className="small muted">{progress}</p>}
          {error && <p className="error">{error}</p>}
          {made && (
            <div className="chain-image-result">
              <img src={made.url} alt={`リレーのつながり（${made.label}）の画像`} />
              {made.file.size > 5 * 1024 * 1024 && <p className="small muted">大きな画像なので、X には載らないことがあります（保存はできます）。</p>}
              <div className="row">
                {canShareFile(made.file) && (
                  <button type="button" className="btn" onClick={share}>
                    シェアする
                  </button>
                )}
                <a className="btn btn-ghost" href={made.url} download={made.file.name}>
                  保存する
                </a>
                <a
                  className="btn btn-ghost"
                  href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(chainUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  X に投稿（画像は保存してから添付）
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
