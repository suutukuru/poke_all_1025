import type { PublicConfig } from "../shared/types";

declare global {
  interface Window {
    __APP_CONFIG__?: Partial<PublicConfig>;
  }
}

export const config: PublicConfig = {
  siteName: "POKE RELAY",
  turnstileSiteKey: "",
  adsEnabled: false,
  adsPreview: false,
  adsenseClient: "",
  adsenseSlot: "",
  contactEmail: "",
  maintenance: false,
  allowEmptyStart: false,
  ...(typeof window !== "undefined" ? window.__APP_CONFIG__ : {}),
};
