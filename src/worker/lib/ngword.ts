import { t } from "../../shared/i18n";
// ニックネームの正規化とNGワード判定

const KATAKANA_RE = /[ァ-ヶ]/g;

/** 比較用に正規化：全角半角・大小文字・カタカナ/ひらがなの違い、空白や記号を吸収する */
export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(KATAKANA_RE, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

/** URLやメールアドレスっぽいもの（スパム・個人情報対策） */
const URLISH_RE = /(https?|www|\.com|\.net|\.jp|@)/i;

export function sanitizeNickname(raw: string | null | undefined, maxLength: number): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw == null) return { ok: true, value: null };
  const value = raw
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!value) return { ok: true, value: null };
  if ([...value].length > maxLength) return { ok: false, error: t("nickname.tooLong", { max: maxLength }) };
  if (URLISH_RE.test(value)) return { ok: false, error: t("nickname.noUrl") };
  return { ok: true, value };
}

export function containsNgWord(value: string, words: string[]): boolean {
  const target = normalizeForMatch(value);
  return words.some((w) => {
    const n = normalizeForMatch(w);
    return n.length > 0 && target.includes(n);
  });
}
