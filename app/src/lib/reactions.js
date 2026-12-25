/* 決まりへの反応：学校ではなく「項目 × 値」（value_id）につける。学校ごとには足し上げない。
 * 件数と割合は DB の値だけを使い、ここでは増減しない。ブラウザに残すのは、自分がどれを押したかと、ランダムな番号だけ */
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

// 前の形の記録（"kosoku-reactions"・"kosoku-reactions-db"）は、今の DB の反応と結び付かないので読まない
export const REACTION_KEY = "kosoku-my-reactions";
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

// このブラウザの記録：voter は押し直しを二重に数えないためのランダムな番号、kinds は決まりごとに自分が押した反応。
// 番号だけが変わると押した分を取り消せなくなるので、いつも一緒に残す
let unsaved = null; // localStorage に保存できないときだけ、この画面の間の記録を持つ
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function loadMine() {
  if (unsaved) return unsaved;
  try {
    const { voter, kinds } = JSON.parse(localStorage.getItem(REACTION_KEY)) || {};
    if (!UUID.test(voter) || !kinds || typeof kinds !== "object") return null;
    const known = REACTION_KINDS.map((kind) => kind.id);
    return { voter, kinds: Object.fromEntries(Object.entries(kinds).filter(([, kind]) => known.includes(kind))) };
  } catch (error) {
    return null;
  }
}

function saveMine(mine) {
  try {
    localStorage.setItem(REACTION_KEY, JSON.stringify(mine));
    unsaved = null;
  } catch (error) {
    unsaved = mine;
  }
}

// crypto.randomUUID は https か localhost でしか使えないので、getRandomValues から作る（UUID v4）
function newVoter() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function loadReactions() {
  return loadMine()?.kinds || {};
}

// 番号は、はじめて押すときに作る。応答を受け取れなくても同じ番号で送り直せるように、送る前に残す
export function loadVoter() {
  const mine = loadMine() || { voter: newVoter(), kinds: {} };
  saveMine(mine);
  return mine.voter;
}

// 保存できた反応を記録し、新しい記録を返す。kind が null なら消す
export function recordReaction(voter, id, kind) {
  const next = { ...loadReactions() };
  if (kind) next[id] = kind;
  else delete next[id];
  saveMine({ voter, kinds: next });
  return next;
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
