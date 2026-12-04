import { useEffect, useState } from "react";
import { config } from "../config";
import { HASHTAG } from "../../shared/constants";
import type { LineageData } from "../../shared/types";
import { chainChunks, composeChainImage } from "../drawing/chainImage";

type Made = { url: string; file: File; label: string };

/** 一本道を画像にして、保存・シェアする（スマホは共有シートから X などへそのまま送れる） */
export function ChainImageButton({ data, chainUrl }: { data: LineageData; chainUrl: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chunks = chainChunks(data.items.length);
  const total = data.items.length;
  const finished = !data.lastHasNext;
  const host = new URL(config.siteOrigin || location.origin).host;
  const shareText = `${finished ? `${total}匹つながってゴール！` : `${total}匹つながったリレー！ 続きを描いてつなごう`} #${HASHTAG}`;

  useEffect(() => () => void (made && URL.revokeObjectURL(made.url)), [made]);

  const make = async (i: number) => {
    setBusy(i);
    setError(null);
    try {
      const { from, to } = chunks[i];
      const first = data.items.find((it) => !it.hidden);
      const blob = await composeChainImage({
        siteName: config.siteName,
        host,
        themeName: data.theme.name,
        fromMemory: !!(first && !first.hidden && first.fromMemory),
        total,
        finished,
        items: data.items.slice(from, to),
        offset: from,
      });
      const label = chunks.length > 1 ? `${from + 1}〜${to}匹目` : `${total}匹`;
      const file = new File([blob], `poke-relay-${total}${chunks.length > 1 ? `-${from + 1}-${to}` : ""}.jpg`, { type: "image/jpeg" });
      setMade({ url: URL.createObjectURL(blob), file, label });
    } catch (e) {
      setError(e instanceof Error ? e.message : "画像を作れませんでした");
    } finally {
      setBusy(null);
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

  if (!open) {
    return (
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>
        📸 画像にしてシェア
      </button>
    );
  }

  return (
    <div className="chain-image-box">
      {chunks.length > 1 && <p className="small muted">長いリレーなので、{chunks.length}枚に分けて作ります。</p>}
      <div className="row">
        {chunks.map((ch, i) => (
          <button key={i} type="button" className="btn btn-small" disabled={busy !== null} onClick={() => make(i)}>
            {busy === i ? "作成中…" : chunks.length > 1 ? `${ch.from + 1}〜${ch.to}匹目` : "画像を作る"}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {made && (
        <div className="chain-image-result">
          <img src={made.url} alt={`リレーのつながり（${made.label}）の画像`} />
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
  );
}
