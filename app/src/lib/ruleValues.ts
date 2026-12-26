/* 校則の値の、DB の表記 → 画面の表記。model.js が読み込む前に使うので、model.js を import しない */
export const UNKNOWN = "確かめられない"; // DB では null。「書いていない」とは別

// DB は元の CSV のままの表記。画面では「あいまい」と出す
const SHOWN_AS: Record<string, string> = { "抽象的な表現のみ": "あいまい" };

export const NO_DOC = "文書が見つからない";

export function ruleValue(raw: string | null): string {
  return raw === null ? UNKNOWN : SHOWN_AS[raw] || raw;
}
