/* 決まりへの反応：学校ではなく「項目 × 値」（value_id）につける。学校ごとには足し上げない。
 * いまは反応を集めるサーバーが無いので、件数は0から始まり、数えるのは自分が押した分だけ。ただし「並べる」の上部の比較だけは、見本の数で出す。
 * 集める仕組みができたら、value_id ごとの件数を reactionCounts で足す。少ないうち（REACTION_MIN 未満）は、人数も割合も出さない */
import { ITEMS, SCHOOLS, isKnown, isRule } from "./model.ts";
import type { Item, ReactionKind, Reactions, School } from "../types.ts";

// 自分の反応を含めた件数
export interface ReactionCounts {
  id: string;
  mine: ReactionKind | "";
  keep: number;
  revisit: number;
  total: number;
  enough: boolean;
  share: number;
}

const VALUE_CODES: Record<string, string> = {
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
export const REACTION_KINDS: { id: ReactionKind; label: string }[] = [
  { id: "keep", label: "このままでいい" },
  { id: "revisit", label: "見直したい" }
];
const REACTION_MIN = 10;

export function valueId(itemId: string, value: string): string {
  return `${itemId}.${VALUE_CODES[value]}`;
}

export function reactable(value: string): boolean {
  // 「書いていない」にも押せる（見直す手続きが無い、などに反応できるように）。文書を確かめられない値には押せない
  return isKnown(value);
}

export function loadReactions(): Reactions {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(REACTION_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const isKind = (kind: unknown): kind is ReactionKind => REACTION_KINDS.some((row) => row.id === kind);
    return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, ReactionKind] => isKind(entry[1])));
  } catch (error) {
    return {};
  }
}

export function saveReactions(mine: Reactions): void {
  try {
    localStorage.setItem(REACTION_KEY, JSON.stringify(mine));
  } catch (error) {
    // 保存できなくても、この画面の間は動く
  }
}

export function reactionCounts(itemId: string, value: string, myReactions: Reactions): ReactionCounts {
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

export function reactionText(counts: ReactionCounts): string {
  if (!counts.enough) return "";
  return `このままでいい ${100 - counts.share}%・見直したい ${counts.share}%（${counts.total}人）`;
}

const PROCEDURE_IDS = ["reason_stated", "revision_procedure", "student_voice", "penalty_stated"];
const RESTRICT_ON_ARI = ["black_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "club_required"];
const RESTRICT_VALUES = ["禁止", "求める", "選べない"];
const CHOICE_VALUES = ["自由", "一部可", "許可制", "届出制", "選べる", "求めない"];

function ruleKind(itemId: string, value: string): "restrict" | "choice" | "" {
  if (RESTRICT_VALUES.includes(value)) return "restrict";
  if (CHOICE_VALUES.includes(value)) return "choice";
  if (RESTRICT_ON_ARI.includes(itemId)) {
    if (value === "あり") return "restrict";
    if (value === "なし") return "choice";
  }
  return "";
}

function hashOf(text: string): number {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// 見本の集計。実際に集めた反応ではない。「並べる」の上部の比較だけで使い、画面にも見本と書く
function reactionSeed(itemId: string, value: string): Record<ReactionKind, number> {
  const h = hashOf(valueId(itemId, value));
  let rate: number;
  if (PROCEDURE_IDS.includes(itemId)) rate = value === "なし" ? 0.66 : value === "一部" ? 0.42 : 0.2;
  else if (value === "あいまい") rate = 0.62;
  else rate = { restrict: 0.74, choice: 0.24, "": 0.5 }[ruleKind(itemId, value)];
  rate = Math.min(0.95, Math.max(0.05, rate + ((h % 17) - 8) / 100));
  const total = h % 29 === 0 ? 2 + (h % 7) : 30 + (h % 230);
  const revisit = Math.round(total * rate);
  return { keep: total - revisit, revisit };
}

// 反応の全体：並べた学校ごとに、書いてある決まり（値）への反応を足し、割合にする。「並べる」の上部だけで使う。
// 集める仕組みができるまでは、見本の数に自分が押した分を足す
export function schoolReaction(row: School, items: Item[], myReactions: Reactions) {
  const sum = { keep: 0, revisit: 0, rules: 0 };
  items.forEach((item) => {
    const value = row.values[item.id];
    if (!reactable(value) || value === "書いていない") return;
    const counts = reactionSeed(item.id, value);
    const mine = myReactions[valueId(item.id, value)];
    if (mine) counts[mine] += 1;
    sum.keep += counts.keep;
    sum.revisit += counts.revisit;
    sum.rules += 1;
  });
  const total = sum.keep + sum.revisit;
  const revisit = total ? Math.round((sum.revisit / total) * 100) : 0;
  return { rules: sum.rules, total, revisit, keep: total ? 100 - revisit : 0 };
}

// 読み込んだときに、データと項目の定義が合っているかを確かめる
ITEMS.forEach((item) => {
  const missing = SCHOOLS.filter((row) => !item.values.includes(row.values[item.id]));
  if (missing.length) throw new Error(item.id + " の値が項目定義と違います");
  if (!isRule(item)) return;
  const uncoded = item.values.filter((value) => !VALUE_CODES[value]);
  if (uncoded.length) throw new Error(item.id + " の値に value_id がありません：" + uncoded.join("、"));
});
