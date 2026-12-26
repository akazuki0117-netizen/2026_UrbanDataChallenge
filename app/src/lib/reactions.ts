/* 決まりへの反応：学校ではなく「項目 × 値」（value_id）につける。学校ごとには足し上げない。
 * 件数と割合は DB の値だけを使い、ここでは増減しない。ブラウザに残すのは、自分がどれを押したかと、ランダムな番号だけ */
import { ITEMS, RULE_ITEMS, SCHOOLS, isKnown, isRule } from "./model.ts";
import type { AllReactionCounts, Item, ReactionCounts, ReactionKind, Reactions, School } from "../types.ts";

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

// 前の形の記録（"kosoku-reactions"・"kosoku-reactions-db"）は、今の DB の反応と結び付かないので読まない
export const REACTION_KEY = "kosoku-my-reactions";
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

// このブラウザの記録：voter は押し直しを二重に数えないためのランダムな番号、kinds は決まりごとに自分が押した反応。
// 番号だけが変わると押した分を取り消せなくなるので、いつも一緒に残す
interface MyReactions {
  voter: string;
  kinds: Reactions;
}
let unsaved: MyReactions | null = null; // localStorage に保存できないときだけ、この画面の間の記録を持つ
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const isKind = (kind: unknown): kind is ReactionKind => REACTION_KINDS.some((row) => row.id === kind);

function loadMine(): MyReactions | null {
  if (unsaved) return unsaved;
  try {
    const { voter, kinds } = JSON.parse(localStorage.getItem(REACTION_KEY) || "{}") || {};
    if (typeof voter !== "string" || !UUID.test(voter) || !kinds || typeof kinds !== "object") return null;
    return { voter, kinds: Object.fromEntries(Object.entries(kinds).filter((entry): entry is [string, ReactionKind] => isKind(entry[1]))) };
  } catch (error) {
    return null;
  }
}

function saveMine(mine: MyReactions): void {
  try {
    localStorage.setItem(REACTION_KEY, JSON.stringify(mine));
    unsaved = null;
  } catch (error) {
    unsaved = mine;
  }
}

// crypto.randomUUID は https か localhost でしか使えないので、getRandomValues から作る（UUID v4）
function newVoter(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function loadReactions(): Reactions {
  return loadMine()?.kinds || {};
}

// 番号は、はじめて押すときに作る。応答を受け取れなくても同じ番号で送り直せるように、送る前に残す
export function loadVoter(): string {
  const mine = loadMine() || { voter: newVoter(), kinds: {} };
  saveMine(mine);
  return mine.voter;
}

// 保存できた反応を記録し、新しい記録を返す。kind が null なら消す
export function recordReaction(voter: string, id: string, kind: ReactionKind | null): Reactions {
  const next = { ...loadReactions() };
  if (kind) next[id] = kind;
  else delete next[id];
  saveMine({ voter, kinds: next });
  return next;
}

const isCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

// DB の1行 → 画面の件数。形がおかしければ throw（見本の数では補わない）
export function toCounts(row: unknown): ReactionCounts {
  const { value_id: id, keep_count: keep, revisit_count: revisit, total, keep_pct: keepPct, revisit_pct: revisitPct } = (row || {}) as Record<string, unknown>;
  const wrong = () => new Error("反応の件数の形が違います：" + JSON.stringify(row));
  if (typeof id !== "string" || !id || !isCount(keep) || !isCount(revisit) || !isCount(total) || total !== keep + revisit) throw wrong();
  const base = { id, keep, revisit, total, enough: total >= REACTION_MIN };
  if (total === 0) {
    if (keepPct !== null || revisitPct !== null) throw wrong();
    return { ...base, keepPct, revisitPct };
  }
  if (!isCount(keepPct) || !isCount(revisitPct) || keepPct + revisitPct !== 100) throw wrong();
  return { ...base, keepPct, revisitPct };
}

// DB の全行 → { value_id: 件数 }。画面で反応できる決まりが1つでも欠けていれば throw
export function toAllCounts(rows: unknown): AllReactionCounts {
  if (!Array.isArray(rows)) throw new Error("反応の件数の形が違います");
  const all: AllReactionCounts = Object.fromEntries(rows.map(toCounts).map((counts) => [counts.id, counts]));
  const missing = RULE_ITEMS.flatMap((item) => item.values.filter(reactable).map((value) => valueId(item.id, value))).filter((id) => !all[id]);
  if (missing.length) throw new Error("反応の件数がありません：" + missing.join("、"));
  return all;
}

export function reactionText(counts: ReactionCounts): string {
  if (!counts.enough) return `まだ少ない（${counts.total}人）`;
  return `このままでいい ${counts.keepPct}%・見直したい ${counts.revisitPct}%（${counts.total}人）`;
}

// 反応の全体：並べた学校ごとに、書いてある決まり（値）への反応を足し、割合にする。「並べる」の上部だけで使う。
export function schoolReaction(row: School, items: Item[], allCounts: AllReactionCounts) {
  const sum = { keep: 0, revisit: 0, rules: 0 };
  items.forEach((item) => {
    const value = row.values[item.id];
    if (!reactable(value) || value === "書いていない") return;
    const counts = allCounts[valueId(item.id, value)];
    if (!counts) return;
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
