/* 画面のアドレス（#/…）。mock6 と同じ形にする（選んだ条件をアドレスのまま人に送れる） */
import { ANA_CHIBA, CITY_FILTER, ITEMS, PREF_FILTER, REGIONS, REGION_FILTER, eduPrefsOf, findCity, findPrefName, itemById, regionOf, schoolById, schoolPageById } from "./model.js";
import { anaLevels, decodePart, parseAnalysis, parseAnalysisPath } from "./analysis.js";

// 「探す」で一度に選べる、項目の値の数の上限（場所と学校名は数えない）
export const FIND_LIMIT = 10;
export function countPicks(filters) {
  return ITEMS.reduce((sum, item) => sum + (filters[item.id] || []).length, 0);
}

export function parseHash(hash) {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodePart);
  const head = parts[0] || "home";
  if (head === "sitemap") return { view: "sitemap" };
  if (head === "items") return { view: "items", group: parts[1] || "" };
  if (head === "dist" && itemById(parts[1])) {
    // 学校の基本情報の分布は、県ごと（pref=23）。無いときは千葉県
    const picked = Number((parts.find((part) => part.startsWith("pref=")) || "").slice(5));
    const pref = eduPrefsOf(parts[1]).includes(picked) ? picked : ANA_CHIBA;
    const rest = parts.slice(2).filter((part) => !part.startsWith("pref="));
    return { view: "dist", itemId: parts[1], pref, openValue: rest[0] || "", page: parsePage(rest.slice(1)) };
  }
  if (head === "find") return { view: "find", filters: parseFilters(parts.slice(1)), q: parseQuery(parts.slice(1)), page: parsePage(parts.slice(1)) };
  if (head === "school" && schoolPageById(parts[1])) return { view: "school", schoolId: schoolPageById(parts[1]).id };
  if (head === "data") return { view: "data" };
  if (head === "privacy") return { view: head };
  if (head === "disclaimer") return { view: head, section: ["about", "sources", "disclaimer", "privacy"].includes(parts[1]) ? parts[1] : "" };
  if (head === "analysis") return parseAnalysis(parts.slice(1));
  if (head === "compare") {
    // 並べる学校はアドレスに残す（#/compare/001,002）。学校が無いアドレスは、このブラウザの「並べる」の一覧を出す
    const wanted = [...new Set((parts[1] || "").split(",").filter(Boolean))];
    const ids = wanted.filter((id) => schoolById(id)).slice(0, 3);
    return { view: "compare", ids, missing: ids.length < Math.min(wanted.length, 3) };
  }
  // トップはサイトの紹介。無い学校や項目のアドレスのときもトップを出し、そのことを知らせる
  return { view: "home", missing: head !== "home" };
}

function parseFilters(parts) {
  const filters = {};
  parts.forEach((part) => {
    const eq = part.indexOf("=");
    if (eq < 1) return;
    const picked = part.slice(eq + 1).split(",");
    if (part.slice(0, eq) === REGION_FILTER) {
      if (REGIONS.some((region) => region.name === picked[0])) filters[REGION_FILTER] = [picked[0]];
      return;
    }
    if (part.slice(0, eq) === PREF_FILTER) {
      const prefs = [...new Set(picked)].filter((code) => /^[1-9]\d?$/.test(code) && findPrefName(code));
      if (prefs.length) filters[PREF_FILTER] = prefs;
      return;
    }
    if (part.slice(0, eq) === CITY_FILTER) {
      const cities = [...new Set(picked)].filter(findCity);
      if (cities.length) filters[CITY_FILTER] = cities;
      return;
    }
    const item = itemById(part.slice(0, eq));
    if (!item) return;
    const values = item.values.filter((value) => picked.includes(value));
    if (values.length) filters[item.id] = values;
  });
  // 上限を超えるアドレスは、項目の順に上限までを使う
  let left = FIND_LIMIT;
  ITEMS.filter((item) => filters[item.id]).forEach((item) => {
    const values = filters[item.id].slice(0, left);
    left -= values.length;
    if (values.length) filters[item.id] = values;
    else delete filters[item.id];
  });
  // 市区町村があれば、都道府県はその市区町村に合わせる（都道府県の無い、前のアドレスもそのまま開ける）
  if (filters[CITY_FILTER]) filters[PREF_FILTER] = [...new Set(filters[CITY_FILTER].map((code) => findCity(code).pref))];
  // 地方も、選んだ都道府県に合わせる（2つ以上の地方にまたがるときは、地方の条件は付けない）
  if (filters[PREF_FILTER]) {
    const regions = [...new Set(filters[PREF_FILTER].map(regionOf))];
    if (regions.length === 1) filters[REGION_FILTER] = regions;
    else delete filters[REGION_FILTER];
  }
  return filters;
}

function parseQuery(parts) {
  const found = parts.find((part) => part.startsWith("q="));
  return found ? found.slice(2).trim() : "";
}

// 一覧のページ（p=2 など）。ないときや数でないときは1ページ目
function parsePage(parts) {
  const found = parts.find((part) => /^p=[1-9]\d*$/.test(part));
  return found ? Number(found.slice(2)) : 1;
}

export function findPath(filters, q = "", page = 1) {
  const parts = ITEMS.map((item) => {
    const values = filters[item.id];
    if (!values || !values.length) return "";
    return item.id + "=" + values.map((value) => encodeURIComponent(value)).join(",");
  }).filter(Boolean);
  if (filters[CITY_FILTER] && filters[CITY_FILTER].length) parts.unshift(`${CITY_FILTER}=${filters[CITY_FILTER].join(",")}`);
  if (filters[PREF_FILTER] && filters[PREF_FILTER].length) parts.unshift(`${PREF_FILTER}=${filters[PREF_FILTER].join(",")}`);
  if (filters[REGION_FILTER]) parts.unshift(`${REGION_FILTER}=${encodeURIComponent(filters[REGION_FILTER][0])}`);
  if (q) parts.unshift("q=" + encodeURIComponent(q));
  if (page > 1) parts.push("p=" + page);
  return parts.length ? "find/" + parts.join("/") : "find";
}

export function comparePath(ids) {
  return ids.length ? "compare/" + ids.join(",") : "compare";
}

// pref は学校の基本情報の項目だけ。値の無い県や千葉県のときは書かない
export function distPath(itemId, value = "", page = 1, pref = ANA_CHIBA) {
  return "dist/" + itemId + (pref !== ANA_CHIBA && eduPrefsOf(itemId).includes(pref) ? "/pref=" + pref : "") + (value ? "/" + encodeURIComponent(value) + (page > 1 ? "/p=" + page : "") : "");
}

// 同じ画面のままか（同じなら、スクロールとフォーカスをそのまま残す）
export function viewKey(state) {
  if (state.view === "dist") return "dist/" + state.itemId;
  if (state.view === "school") return "school/" + state.schoolId;
  if (state.view === "items") return "items/" + state.group;
  return state.view;
}

// 画面の名前。トップの機能名とパンくずで使う（ヘッダーのタブは短い名前のまま）
export const TITLES = { items: "学校データ一覧", dist: "分布", analysis: "校則データ分析", home: "トップ", find: "学校検索", school: "学校", compare: "学校比較", data: "データダウンロード", privacy: "プライバシーポリシー", disclaimer: "免責事項", sitemap: "サイトマップ" };

// ---- パンくずリスト --------------------------------------------------------------

export function trailHome() {
  return [{ label: "トップ", path: "" }];
}

export function trailItems() {
  return trailHome().concat({ label: TITLES.items, path: "items" });
}

export function trailDist(state) {
  const item = itemById(state.itemId);
  const trail = trailItems().concat({ label: item.label, path: distPath(item.id, "", 1, state.pref) });
  if (state.openValue) trail.push({ label: state.openValue, path: distPath(item.id, state.openValue, state.page, state.pref) });
  return trail;
}

// 検索の画面。学校の画面からは、選んだ条件のまま戻れる
export function trailFind(path) {
  return trailHome().concat({ label: TITLES.find, path: path || "find" });
}

export function trailAnalysis(state) {
  return trailHome().concat(anaLevels(state).map((level, index) => ({ label: index ? level.name : TITLES.analysis, path: level.path })));
}

// 学校の画面のパンくず。市区町村を押すと、その学校を選んだままの地図へ戻る
export function trailAnalysisBack(path) {
  const state = parseAnalysisPath(path);
  const trail = trailAnalysis({ ...state, schoolId: "" });
  trail[trail.length - 1].path = path;
  return trail;
}
