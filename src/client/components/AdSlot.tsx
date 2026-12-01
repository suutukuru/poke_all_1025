import { useEffect, useRef } from "react";
import { config } from "../config";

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
 * 1ページ最大2枠まで。お絵描き画面・通報中/非表示の投稿ページには置かない（呼び出し側で制御）。
 */
export function AdSlot({ show = true }: { show?: boolean }) {
  const ref = useRef<HTMLModElement>(null);
  const enabled = show && config.adsEnabled && !!config.adsenseClient;
  useEffect(() => {
    if (!enabled || !ref.current || ref.current.dataset.adStatus) return;
    loadAdScript();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* 広告ブロッカー等 */
    }
  }, [enabled]);
  if (!enabled) return null;
  return (
    <div className="ad">
      <span className="ad-label">広告</span>
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={config.adsenseClient}
        data-ad-slot={config.adsenseSlot || undefined}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
