// 利用規約・プライバシーポリシー・よくある質問の組み立て方（画面と、サーバーが HTML に入れる本文の両方で使う）
// 文言は辞書（src/shared/i18n/ja.ts の terms.* privacy.* faq.*）にある。

export const LEGAL_ENACTED = "2026年12月2日";
export const LEGAL_REVISED = "2026年12月7日";

export interface LegalSection {
  /** 条の番号（キーの一部） */
  n: number;
  /** 前書きの段落があるか */
  lead?: boolean;
  /** 箇条書きの数（disclaimerFirst のときはそれも含む） */
  items?: number;
  /** 箇条書きの先頭に「本サイトはファンサイトです」の注意書きを入れる（辞書のキーは1つずれる） */
  disclaimerFirst?: boolean;
  /** 見出しのアンカー */
  id?: string;
  /** 最後に窓口を出す */
  contact?: boolean;
}

export const TERMS_SECTIONS: LegalSection[] = [
  { n: 1, items: 3, disclaimerFirst: true },
  { n: 2, items: 3 },
  { n: 3, items: 6 },
  { n: 4, items: 4 },
  { n: 5, items: 2 },
  { n: 6, lead: true, items: 8 },
  { n: 7, lead: true },
  { n: 8, lead: true },
  { n: 9, lead: true },
  { n: 10, items: 2 },
  { n: 11, lead: true, id: "contact", contact: true },
  { n: 12, lead: true },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  { n: 1, items: 6 },
  { n: 2, lead: true },
  { n: 3, items: 3 },
  { n: 4, items: 3 },
  { n: 5, lead: true },
  { n: 6, lead: true, contact: true },
  { n: 7, lead: true },
];

export const FAQ_IDS = ["cost", "skill", "which", "branch", "draft", "delete", "updates", "hidden", "hole", "nickname", "stream", "official", "ads"] as const;
