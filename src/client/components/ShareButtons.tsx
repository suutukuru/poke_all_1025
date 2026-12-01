import { useState } from "react";
import { HASHTAG } from "../../shared/constants";

export function shareUrlFor(token: string) {
  return `${location.origin}/r/${token}`;
}

export function ShareButtons({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const x = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}&hashtags=${encodeURIComponent(HASHTAG)}`;
  const line = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <div className="share">
      <div className="share-url">
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="共有リンク" />
        <button type="button" className="btn btn-small" onClick={copy}>
          {copied ? "コピーした！" : "リンクをコピー"}
        </button>
      </div>
      <div className="share-buttons">
        <a className="btn btn-x" href={x} target="_blank" rel="noopener noreferrer">
          𝕏 でつなぐ
        </a>
        <a className="btn btn-line" href={line} target="_blank" rel="noopener noreferrer">
          LINE で送る
        </a>
        {canNativeShare && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigator.share({ text: `${text} #${HASHTAG}`, url }).catch(() => undefined)}
          >
            ほかのアプリ
          </button>
        )}
      </div>
    </div>
  );
}
