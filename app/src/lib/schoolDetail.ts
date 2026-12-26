/* 1校の詳細（校則18項目の値・根拠の場所・文書の情報）。DB の school_rules の1行を、学校の画面の形にする。
 * 形がおかしければ throw（手元のデータでは補わない） */
import { RULE_ITEMS } from "./model.js";
import { NO_DOC, ruleValue } from "./ruleValues.ts";
import type { DetailRow } from "../api/schoolsController.ts";
import type { SchoolDetail } from "../types.ts";

// "2:p.1・p.4"（番号なしは1番目の文書）→ 文書が2つ以上なら "文書1 p.4／文書2 p.1"
function placeText(raw: string, docCount: number): string {
  const parts = raw.split(/[・,、]/).map((part) => part.trim()).filter(Boolean);
  if (docCount < 2) return parts.map((part) => part.replace(/^\d+:/, "")).join("・");
  const byDoc = new Map<number, string[]>();
  parts.forEach((part) => {
    const [, no = "1", place = part] = part.match(/^(?:(\d+):)?(.*)$/) || [];
    byDoc.set(Number(no), (byDoc.get(Number(no)) || []).concat(place));
  });
  return [...byDoc].sort(([a], [b]) => a - b).map(([no, places]) => `文書${no} ${places.join("・")}`).join("／");
}

export function toSchoolDetail(row: DetailRow | null): SchoolDetail {
  // 掲載先と確認日は、元のデータに無い学校がある（null）。列そのものが無いのは形の違い
  if (!row || row.list_url === undefined || row.checked_on === undefined || !row.coverage_status) throw new Error("校則のデータの形が違います");
  const docUrls = (row.doc_url || "").split(";").filter(Boolean);
  const evidence = Object.fromEntries((row.evidence || "").split(";").filter(Boolean).map((part) => {
    const eq = part.indexOf("=");
    return [part.slice(0, eq), placeText(part.slice(eq + 1), docUrls.length)];
  }));
  const values = Object.fromEntries(RULE_ITEMS.map((item) => {
    const raw = row[item.id];
    if (raw !== null && typeof raw !== "string") throw new Error(`${item.id} の列がありません`);
    const value = ruleValue(raw);
    if (!item.values.includes(value)) throw new Error(`${item.id} の値が項目の定義と違います：${raw}`);
    return [item.id, value];
  }));
  return {
    values, evidence, docUrls,
    docTitle: row.doc_title || NO_DOC,
    docRevised: row.doc_revised || "",
    checkedOn: row.checked_on || "",
    coverage: row.coverage_status,
    listUrl: row.list_url || ""
  };
}
