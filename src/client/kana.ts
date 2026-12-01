/** 検索用：ひらがな→カタカナ、全角半角をそろえる */
export function normalizeQuery(s: string) {
  return s
    .normalize("NFKC")
    .trim()
    .replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
    .toLowerCase();
}
