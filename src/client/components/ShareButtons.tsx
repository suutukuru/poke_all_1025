import { useState } from "react";
import { HASHTAG } from "../../shared/constants";
import { t } from "../i18n";
import { openExternal } from "./ShareMenu";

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
    <div className="pass-box">
      <div className="pass-url">
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label={t("share.linkLabel")} />
        <button type="button" className="btn btn-small" onClick={copy}>
          {copied ? t("share.copied") : t("share.copy")}
        </button>
      </div>
      <div className="pass-row">
        {/* リンクではなくボタンにする（広告ブロッカーに共有ボタンとして隠されないように。ShareMenu の openExternal を参照） */}
        <button type="button" className="btn btn-xpost" onClick={() => openExternal(x)}>
          {t("share.xRelay")}
        </button>
        <button type="button" className="btn btn-lineapp" onClick={() => openExternal(line)}>
          {t("share.line")}
        </button>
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
