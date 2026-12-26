/* 画面のアドレス（#/…）。mock6 と同じ形にする（選んだ条件をアドレスのまま人に送れる） */
import { CITY_FILTER, ITEMS, RULE_PREFS, cityIn, itemById, schoolById, schoolPageById } from "./model.ts";
import { anaLevels, decodePart, parseAnalysis, parseAnalysisPath } from "./analysis.ts";
import type { AnaState, Crumb, DistRoute, Filters, Route } from "../types.ts";

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodePart);
  const head = parts[0] || "home";
  if (head === "items") return { view: "items", group: parts[1] || "" };
  if (head === "dist" && itemById(parts[1])) {
    const rest = parts.slice(2);
    const openValue = rest.find((part) => !/^(pref|p)=/.test(part)) || "";
    return { view: "dist", itemId: parts[1], pref: parsePref(rest), openValue, page: parsePage(rest) };
  }
  if (head === "find") {
    const rest = parts.slice(1);
    const pref = parsePref(rest);
    return { view: "find", pref, filters: parseFilters(rest, pref), q: parseQuery(rest), page: parsePage(rest) };
  }
  const school = head === "school" ? schoolPageById(parts[1]) : null;
  if (school) return { view: "school", schoolId: school.id };
  if (head === "analysis") return parseAnalysis(parts.slice(1));
  if (head === "compare") {
    // 並べる学校はアドレスに残す（#/compare/nD112210000011,nD112210000020）。学校が無いアドレスは、このブラウザの「並べる」の一覧を出す
    const wanted = [...new Set((parts[1] || "").split(",").filter(Boolean))];
    const ids = wanted.filter((id) => schoolById(id)).slice(0, 3);
    return { view: "compare", ids, missing: ids.length < Math.min(wanted.length, 3) };
  }
  // トップは「探す」の画面。条件のない状態で開く。無い学校や項目のアドレスのときは、そのことも知らせる
  return { view: "find", pref: 0, filters: {}, q: "", page: 1, missing: head !== "home" };
}

// pref=12 のように、都道府県コードで書く。無ければ（校則の無い県でも）0＝全国
function parsePref(parts: string[]): number {
  const found = parts.find((part) => part.startsWith("pref="));
  const pref = found ? Number(found.slice(5)) : 0;
  return RULE_PREFS.includes(pref) ? pref : 0;
}

// 市区町村は、選んだ県の中のものだけを読む
function parseFilters(parts: string[], pref: number): Filters {
  const filters: Filters = {};
  parts.forEach((part) => {
    const eq = part.indexOf("=");
    if (eq < 1) return;
    const picked = part.slice(eq + 1).split(",");
    if (part.slice(0, eq) === CITY_FILTER) {
      const cities = [...new Set(picked)].filter((code) => cityIn(code, pref));
      if (cities.length) filters[CITY_FILTER] = cities;
      return;
    }
    const item = itemById(part.slice(0, eq));
    if (!item) return;
    const values = item.values.filter((value) => picked.includes(value));
    if (values.length) filters[item.id] = values;
  });
  return filters;
}

function parseQuery(parts: string[]): string {
  const found = parts.find((part) => part.startsWith("q="));
  return found ? found.slice(2).trim() : "";
}

// 一覧のページ（p=2 など）。ないときや数でないときは1ページ目
function parsePage(parts: string[]): number {
  const found = parts.find((part) => /^p=[1-9]\d*$/.test(part));
  return found ? Number(found.slice(2)) : 1;
}

export function findPath(filters: Filters, { q = "", pref = 0, page = 1 }: { q?: string; pref?: number; page?: number } = {}): string {
  const parts = ITEMS.map((item) => {
    const values = filters[item.id];
    if (!values || !values.length) return "";
    return item.id + "=" + values.map((value) => encodeURIComponent(value)).join(",");
  }).filter(Boolean);
  const cities = filters[CITY_FILTER];
  if (cities && cities.length) parts.unshift(`${CITY_FILTER}=${cities.join(",")}`);
  if (q) parts.unshift("q=" + encodeURIComponent(q));
  if (pref) parts.unshift("pref=" + pref);
  if (page > 1) parts.push("p=" + page);
  return parts.length ? "find/" + parts.join("/") : "find";
}

export function comparePath(ids: string[]): string {
  return ids.length ? "compare/" + ids.join(",") : "compare";
}

// ページは、値を開いて学校の一覧を出しているときだけ
export function distPath(itemId: string, { openValue = "", pref = 0, page = 1 }: { openValue?: string; pref?: number; page?: number } = {}): string {
  const parts = ["dist", itemId];
  if (RULE_PREFS.includes(pref)) parts.push("pref=" + pref);
  if (openValue) parts.push(encodeURIComponent(openValue));
  if (openValue && page > 1) parts.push("p=" + page);
  return parts.join("/");
}

// 同じ画面のままか（同じなら、スクロールとフォーカスをそのまま残す）
export function viewKey(state: Route): string {
  if (state.view === "dist") return "dist/" + state.itemId;
  if (state.view === "school") return "school/" + state.schoolId;
  if (state.view === "items") return "items/" + state.group;
  return state.view;
}

export const TITLES: Record<Route["view"], string> = { items: "項目", dist: "分布", analysis: "分析", find: "トップ", school: "学校", compare: "並べる" };

// ---- パンくずリスト --------------------------------------------------------------

export function trailHome(): Crumb[] {
  return [{ label: "トップ", path: "" }];
}

export function trailItems(): Crumb[] {
  return trailHome().concat({ label: "項目", path: "items" });
}

export function trailDist(state: Omit<DistRoute, "view">): Crumb[] {
  const item = itemById(state.itemId);
  if (!item) return trailItems();
  const trail = trailItems().concat({ label: item.label, path: distPath(item.id, { pref: state.pref }) });
  if (state.openValue) trail.push({ label: state.openValue, path: distPath(item.id, state) });
  return trail;
}

// 「探す」がトップなので1段だけ。学校の画面からは、選んだ条件のまま戻れる
export function trailFind(path: string): Crumb[] {
  return [{ label: "トップ", path: path || "" }];
}

export function trailAnalysis(state: AnaState): Crumb[] {
  return trailHome().concat(anaLevels(state).map((level, index) => ({ label: index ? level.name : "分析", path: level.path })));
}

// 学校の画面のパンくず。市区町村を押すと、その学校を選んだままの地図へ戻る
export function trailAnalysisBack(path: string): Crumb[] {
  const state = parseAnalysisPath(path);
  const trail = trailAnalysis({ ...state, schoolId: "" });
  trail[trail.length - 1].path = path;
  return trail;
}
