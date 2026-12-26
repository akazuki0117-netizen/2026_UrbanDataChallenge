/* 校則への反応：学校ではなく「項目 × 値」（value_id）につける。学校ごとには足し上げない。
 * いまは反応を集めるサーバーが無いので、件数は0から始まり、数えるのは自分が押した分だけ。
 * 集める仕組みができたら、value_id ごとの件数を reactionCounts で足す。少ないうち（REACTION_MIN 未満）は、人数も割合も出さない */
import { ITEMS, isKnown, isRule, itemSchools } from "./model.js";

const VALUE_CODES = {
  あり: "yes",
  一部: "partial",
  なし: "no",
  求める: "require",
  求めない: "not_require",
  禁止: "ban",
  一部可: "partly",
  自由: "free",
  許可制: "permit",
  届出制: "notify",
  選べる: "choosable",
  選べない: "not_choosable",
  あいまい: "vague",
  書いていない: "unwritten",
  確かめられない: "unknown"
};

export const REACTION_KEY = "kosoku-reactions";
export const REACTION_KINDS = [
  { id: "keep", label: "このままでいい" },
  { id: "revisit", label: "見直したい" }
];
const REACTION_MIN = 10;

export function valueId(itemId, value) {
  return `${itemId}.${VALUE_CODES[value]}`;
}

export function reactable(value) {
  // 「書いていない」にも押せる（見直す手続きが無い、などに反応できるように）。文書を確かめられない値には押せない
  return isKnown(value);
}

export function loadReactions() {
  try {
    const raw = JSON.parse(localStorage.getItem(REACTION_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const kinds = REACTION_KINDS.map((kind) => kind.id);
    return Object.fromEntries(Object.entries(raw).filter(([, kind]) => kinds.includes(kind)));
  } catch (error) {
    return {};
  }
}

export function saveReactions(mine) {
  try {
    localStorage.setItem(REACTION_KEY, JSON.stringify(mine));
  } catch (error) {
    // 保存できなくても、この画面の間は動く
  }
}

export function reactionCounts(itemId, value, myReactions) {
  const id = valueId(itemId, value);
  const counts = { keep: 0, revisit: 0 };
  const mine = myReactions[id] || "";
  if (mine) counts[mine] += 1;
  const total = counts.keep + counts.revisit;
  return {
    id,
    mine,
    keep: counts.keep,
    revisit: counts.revisit,
    total,
    enough: total >= REACTION_MIN,
    share: total ? Math.round((counts.revisit / total) * 100) : 0
  };
}

export function reactionText(counts) {
  if (!counts.enough) return "";
  return `このままでいい ${100 - counts.share}%・見直したい ${counts.share}%（${counts.total}人）`;
}

// 読み込んだときに、データと項目の定義が合っているかを確かめる
ITEMS.forEach((item) => {
  const missing = itemSchools(item).filter((row) => !item.values.includes(row.values[item.id]));
  if (missing.length) throw new Error(item.id + " の値が項目定義と違います");
  if (!isRule(item)) return;
  const uncoded = item.values.filter((value) => !VALUE_CODES[value]);
  if (uncoded.length) throw new Error(item.id + " の値に value_id がありません：" + uncoded.join("、"));
});
