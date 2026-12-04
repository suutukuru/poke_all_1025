import { useEffect, useRef } from "react";
import { config } from "../config";
import { t } from "../i18n";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

let scriptLoaded = false;
function loadAdScript() {
  if (scriptLoaded) return;
  scriptLoaded = true;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.adsenseClient)}`;
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
}

/**
 * 広告枠。ADS_ENABLED=true かつ ADSENSE_CLIENT が設定されているときだけ表示する。
 * 1ページ最大2枠まで。お絵描き中の画面（キャンバスの近く）・通報がついた投稿のページには置かない（呼び出し側で制御）。お絵描きは投稿前の確認画面にだけ置く。
 */
/** 広告枠のキー（ADSENSE_SLOTS で枠ごとに広告ユニットIDを分けられる。どの位置が稼いでいるか見るため） */
export type AdPlacement = "home" | "detail" | "chain" | "done" | "pokemon" | "list" | "draw_top" | "draw_confirm";

export function AdSlot({
  show = true,
  name,
  placement,
  size,
}: {
  show?: boolean;
  name: string;
  placement: AdPlacement;
  /** 固定サイズの広告（例：お絵描き画面の上の 320×50）。省略時はレスポンシブ */
  size?: { width: number; height: number };
}) {
  const ref = useRef<HTMLModElement>(null);
  const enabled = show && config.adsEnabled && !!config.adsenseClient && !config.adsPreview;
  const slot = config.adsenseSlots?.[placement] || config.adsenseSlot || undefined;
  useEffect(() => {
    if (!enabled || !ref.current || ref.current.dataset.adStatus) return;
    loadAdScript();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* 広告ブロッカー等 */
    }
  }, [enabled]);
  // 配置の検討用：ADS_PREVIEW=true のとき、広告の代わりに目印を出す
  if (config.adsPreview) {
    return (
      <div className={`ad ad-preview${size ? " ad-fixed" : ""}`} aria-hidden>
        <span className="ad-label">{t("ad.previewLabel")}</span>
        <div className="ad-preview-box" style={size ? { width: size.width, height: size.height, minHeight: 0 } : undefined}>
          {name}
          <small>{t("ad.previewKey", { key: placement })}</small>
          {!show && <small>{t("ad.previewOff")}</small>}
        </div>
      </div>
    );
  }
  if (!enabled) return null;
  return (
    <div className={`ad${size ? " ad-fixed" : ""}`}>
      <span className="ad-label">{t("ad.label")}</span>
      {size ? (
        <ins
          ref={ref}
          className="adsbygoogle"
          style={{ display: "inline-block", width: size.width, height: size.height }}
          data-ad-client={config.adsenseClient}
          data-ad-slot={slot}
        />
      ) : (
        <ins
          ref={ref}
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client={config.adsenseClient}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      )}
    </div>
  );
}
