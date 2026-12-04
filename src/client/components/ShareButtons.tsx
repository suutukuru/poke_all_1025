import { useState } from "react";
import { HASHTAG } from "../../shared/constants";
import { t } from "../i18n";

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
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label={t("share.linkLabel")} />
        <button type="button" className="btn btn-small" onClick={copy}>
          {copied ? t("share.copied") : t("share.copy")}
        </button>
      </div>
      <div className="share-buttons">
        <a className="btn btn-x" href={x} target="_blank" rel="noopener noreferrer">
          {t("share.xRelay")}
        </a>
        <a className="btn btn-line" href={line} target="_blank" rel="noopener noreferrer">
          {t("share.line")}
        </a>
        {canNativeShare && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigator.share({ text: `${text} #${HASHTAG}`, url }).catch(() => undefined)}
          >
            {t("share.other")}
          </button>
        )}
      </div>
    </div>
  );
}
