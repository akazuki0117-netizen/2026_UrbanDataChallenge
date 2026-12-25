/* 画面のアドレス（#/…）。mock6 と同じ形にする（選んだ条件をアドレスのまま人に送れる） */
import { ITEMS, RULE_PREFS, itemById, schoolPageById } from "./model.js";
import { anaLevels, parseAnalysis, parseAnalysisPath } from "./analysis.js";

export function parseHash(hash) {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const head = parts[0] || "home";
  if (head === "items") return { view: "items", group: parts[1] || "" };
  if (head === "dist" && itemById(parts[1])) {
    const rest = parts.slice(2);
    return { view: "dist", itemId: parts[1], pref: parsePref(rest), openValue: rest.find((part) => !part.startsWith("p=")) || "" };
  }
  if (head === "find") return { view: "find", pref: parsePref(parts.slice(1)), filters: parseFilters(parts.slice(1)), q: parseQuery(parts.slice(1)) };
  if (head === "school" && schoolPageById(parts[1])) return { view: "school", schoolId: schoolPageById(parts[1]).id };
  if (head === "analysis") return parseAnalysis(parts.slice(1));
  if (head === "compare") return { view: "compare" };
  // トップは「探す」の画面。条件のない状態で開く
  return { view: "find", pref: 0, filters: {}, q: "" };
}

// p=12 のように、都道府県コードで書く。無ければ（校則の無い県でも）0＝全国
function parsePref(parts) {
  const found = parts.find((part) => part.startsWith("p="));
  const pref = found ? Number(found.slice(2)) : 0;
  return RULE_PREFS.includes(pref) ? pref : 0;
}

function parseFilters(parts) {
  const filters = {};
  parts.forEach((part) => {
    const eq = part.indexOf("=");
    if (eq < 1) return;
    const item = itemById(part.slice(0, eq));
    if (!item) return;
    const picked = part.slice(eq + 1).split(",");
    const values = item.values.filter((value) => picked.includes(value));
    if (values.length) filters[item.id] = values;
  });
  return filters;
}

function parseQuery(parts) {
  const found = parts.find((part) => part.startsWith("q="));
  return found ? found.slice(2).trim() : "";
}

export function distPath(itemId, { openValue = "", pref = 0 } = {}) {
  return ["dist", itemId].concat(RULE_PREFS.includes(pref) ? `p=${pref}` : [], openValue ? encodeURIComponent(openValue) : []).join("/");
}

export function findPath(filters, q = "", pref = 0) {
  const parts = ITEMS.map((item) => {
    const values = filters[item.id];
    if (!values || !values.length) return "";
    return item.id + "=" + values.map((value) => encodeURIComponent(value)).join(",");
  }).filter(Boolean);
  if (q) parts.unshift("q=" + encodeURIComponent(q));
  if (pref) parts.unshift("p=" + pref);
  return parts.length ? "find/" + parts.join("/") : "find";
}

// 同じ画面のままか（同じなら、スクロールとフォーカスをそのまま残す）
export function viewKey(state) {
  if (state.view === "dist") return "dist/" + state.itemId;
  if (state.view === "school") return "school/" + state.schoolId;
  if (state.view === "items") return "items/" + state.group;
  return state.view;
}

export const TITLES = { items: "項目", dist: "分布", analysis: "分析", find: "トップ", school: "学校", compare: "並べる" };

// ---- パンくずリスト --------------------------------------------------------------

export function trailHome() {
  return [{ label: "トップ", path: "" }];
}

export function trailItems() {
  return trailHome().concat({ label: "項目", path: "items" });
}

export function trailDist(state) {
  const item = itemById(state.itemId);
  const trail = trailItems().concat({ label: item.label, path: distPath(item.id, { pref: state.pref }) });
  if (state.openValue) trail.push({ label: state.openValue, path: distPath(item.id, state) });
  return trail;
}

// 「探す」がトップなので1段だけ。学校の画面からは、選んだ条件のまま戻れる
export function trailFind(path) {
  return [{ label: "トップ", path: path || "" }];
}

export function trailAnalysis(state) {
  return trailHome().concat(anaLevels(state).map((level, index) => ({ label: index ? level.name : "分析", path: level.path })));
}

// 学校の画面のパンくず。市区町村を押すと、その学校を選んだままの地図へ戻る
export function trailAnalysisBack(path) {
  const state = parseAnalysisPath(path);
  const trail = trailAnalysis({ ...state, schoolId: "" });
  trail[trail.length - 1].path = path;
  return trail;
}
