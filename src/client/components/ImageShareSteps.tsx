import { useState } from "react";
import { t } from "../i18n";
import { copyText, openExternal } from "./ShareMenu";

function canShareFile(f: File) {
  try {
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [f] });
  } catch {
    return false;
  }
}

/**
 * 作った画像（まとめ・一本道）を投稿するまでの手順。
 * ① 画像を保存（スマホは端末の共有メニューの「画像を保存」で写真へ。PC はダウンロード）
 * ② 投稿（X は文とリンクが入った投稿画面を開く。ほかのSNSには文とリンクをコピーして貼る）
 */
export function ImageShareSteps({ file, objectUrl, text, url }: { file: File; objectUrl: string; text: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const native = canShareFile(file);
  return (
    <ol className="share-steps">
      <li>
        <strong>{t("imgShare.step1")}</strong>
        {native ? (
          <>
            {/* 画像だけを渡す（文も一緒に渡すと、iPhone で「画像を保存」が出ないことがある） */}
            <button type="button" className="btn" onClick={() => navigator.share({ files: [file] }).catch(() => undefined)}>
              {t("imgShare.saveNative")}
            </button>
            <span className="small muted">{t("imgShare.saveNativeNote")}</span>
          </>
        ) : (
          <a className="btn" href={objectUrl} download={file.name}>
            {t("imgShare.download")}
          </a>
        )}
      </li>
      <li>
        <strong>{t("imgShare.step2")}</strong>
        {/* リンクではなくボタン（広告ブロッカーに隠されないように。ShareMenu の openExternal を参照） */}
        <button
          type="button"
          className="btn btn-xpost"
          onClick={() => openExternal(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`)}
        >
          {t("imgShare.postX")}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={async () => {
            await copyText(`${text}\n${url}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? t("share.copied") : t("imgShare.copyText")}
        </button>
        <span className="small muted">{t("imgShare.attachNote")}</span>
      </li>
    </ol>
  );
}
