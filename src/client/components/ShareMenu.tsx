import { useEffect, useRef, useState } from "react";
import { HASHTAG } from "../../shared/constants";
import { isFreeTheme } from "../../shared/themes";
import { config } from "../config";
import { t } from "../i18n";

export function shareUrlForSubmission(id: string) {
  // 独自ドメイン（SITE_ORIGIN）があれば、workers.dev などで開いていてもそちらのURLを共有する
  return `${config.siteOrigin || location.origin}/s/${id}`;
}

export function shareTextFor(pokemonName: string, nextName: string | null, themeSlug?: string) {
  if (nextName) return t("share.textNext", { name: pokemonName, next: nextName });
  if (isFreeTheme(themeSlug)) return t("share.textFree", { name: pokemonName });
  return t("share.textGoal", { name: pokemonName });
}

/**
 * X・LINE の共有ページを新しいタブで開く。
 * 広告ブロッカーは「share」という名前や、共有ページへのリンク（href）を持つ要素をまとめて隠すことがあるので、
 * クラス名に share を使わず、リンクではなくボタンにして、押したときに開く
 */
export function openExternal(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

/** 「共有」ボタン。押すと X・LINE・リンクコピー（スマホなら端末の共有も）のメニューを出す */
export function ShareMenu({ url, text, size = "small" }: { url: string; text: string; size?: "small" | "big" }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const x = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}&hashtags=${encodeURIComponent(HASHTAG)}`;
  const line = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`;
  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div className="pass-menu" ref={ref} onClick={stop}>
      <button
        type="button"
        className={`pass-btn ${size}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
        title={t("share.button")}
      >
        <span aria-hidden>↗</span>
        {size === "big" ? <span>{t("share.button")}</span> : <span className="visually-hidden">{t("share.button")}</span>}
      </button>
      {open && (
        <div className="pass-pop" role="menu">
          <button type="button" role="menuitem" onClick={() => (setOpen(false), openExternal(x))}>
            {t("share.x")}
          </button>
          <button type="button" role="menuitem" onClick={() => (setOpen(false), openExternal(line))}>
            {t("share.line")}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              await copyText(url);
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
                setOpen(false);
              }, 1200);
            }}
          >
            {copied ? t("share.copied") : t("share.copy")}
          </button>
          {canNative && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigator.share({ text: `${text} #${HASHTAG}`, url }).catch(() => undefined);
              }}
            >
              {t("share.other")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
