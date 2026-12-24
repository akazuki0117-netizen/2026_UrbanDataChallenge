/* 決まりへの反応：学校ではなく「項目 × 値」（value_id）につける。学校ごとには足し上げない。
 * 件数と割合は DB の値だけを使い、ここでは増減しない。ブラウザに残すのは、自分がどれを押したかだけ */
import { ITEMS, RULE_ITEMS, SCHOOLS, isKnown, isRule } from "./model.js";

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

// 以前の "kosoku-reactions" は DB に数えていない記録なので、読まない
export const REACTION_KEY = "kosoku-reactions-db";
export const REACTION_KINDS = [
  { id: "keep", label: "このままでいい" },
  { id: "revisit", label: "見直したい" }
];
const REACTION_MIN = 10;

export function valueId(itemId, value) {
  return `${itemId}.${VALUE_CODES[value]}`;
}

export function reactable(value) {
  return value !== "書いていない" && isKnown(value);
}

let unsaved = null; // localStorage に保存できないときだけ、この画面の間の記録を持つ

export function loadReactions() {
  if (unsaved) return unsaved;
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
    unsaved = null;
  } catch (error) {
    unsaved = mine;
  }
}

// DB の1行 → 画面の件数。形がおかしければ throw（見本の数では補わない）
export function toCounts(row) {
  const { value_id: id, keep_count: keep, revisit_count: revisit, total, keep_pct: keepPct, revisit_pct: revisitPct } = row || {};
  const whole = [keep, revisit].every((n) => Number.isInteger(n) && n >= 0) && total === keep + revisit;
  const pcts = total === 0
    ? keepPct === null && revisitPct === null
    : [keepPct, revisitPct].every((n) => Number.isInteger(n) && n >= 0) && keepPct + revisitPct === 100;
  if (!id || !whole || !pcts) throw new Error("反応の件数の形が違います：" + JSON.stringify(row));
  return { id, keep, revisit, total, keepPct, revisitPct, enough: total >= REACTION_MIN };
}

// DB の全行 → { value_id: 件数 }。画面で反応できる決まりが1つでも欠けていれば throw
export function toAllCounts(rows) {
  if (!Array.isArray(rows)) throw new Error("反応の件数の形が違います");
  const all = Object.fromEntries(rows.map((row) => [row?.value_id, toCounts(row)]));
  const missing = RULE_ITEMS.flatMap((item) => item.values.filter(reactable).map((value) => valueId(item.id, value))).filter((id) => !all[id]);
  if (missing.length) throw new Error("反応の件数がありません：" + missing.join("、"));
  return all;
}

export function reactionText(counts) {
  if (!counts.enough) return `まだ少ない（${counts.total}人）`;
  return `このままでいい ${counts.keepPct}%・見直したい ${counts.revisitPct}%（${counts.total}人）`;
}

// 反応の全体：並べた学校ごとに、書いてある決まり（値）への反応を足し、割合にする。「並べる」の上部だけで使う。
export function schoolReaction(row, items, allCounts) {
  const sum = { keep: 0, revisit: 0, rules: 0 };
  items.forEach((item) => {
    const value = row.values[item.id];
    if (!reactable(value)) return;
    const counts = allCounts[valueId(item.id, value)];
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
