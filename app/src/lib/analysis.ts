/* 分析の画面の計算：左の地図で 全国 → 都道府県 →（北海道は振興局 →）市区町村 → 学校 と入っていき、右の帯グラフがその範囲に変わる。
 * 項目の種類は3つ。校則と学校のデータは、DB にある県の学校だけ。全国の台帳は全国のすべての高校。
 * どの都道府県も、市区町村 → 学校まで入れる。校則の画面があるのは、校則のある学校だけ。 */
import { GEO_PREFS } from "../data/geo.ts";
import { GEO_CITIES, GEO_AREAS } from "../data/cities.ts";
import { LEDGER_DATE } from "../data/national.ts";
import { DATA_ITEMS, hasEdu } from "./edu.ts";
import {
  ANA_CHIBA, DATA_ONLY_ROWS, LEDGER_ITEMS, LEDGER_ROWS, RULE_ITEMS, SCHOOLS, callName, coveredText, isKnown, itemById, shortName
} from "./model.ts";
import type { AnaRow, AnaState, AnalysisRoute, Box, DataSchool, FamilyId, GeoArea, GeoCity, Item, PickedValue, School, ViewBox } from "../types.ts";

export { ANA_CHIBA, GEO_PREFS };
export const ANA_JAPAN_BOX: Box = [5500, 300, 21900, 15900];
// 市の名前を、丸の左右どちらに書くか（込み合う北西部と、東の端を左にする）
const ANA_LABEL_LEFT = ["12207", "12204", "12202", "12206"];

// ジャンルのアイコン（24×24 の線の形）
export const ANA_GROUP_ICONS: Record<string, string> = {
  "すべて": "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  "見直しの手続き": "M6 3.5h9l4 4V13M6 3.5v17h6M9 9h6M9 13h4M14.5 20.5l.6-2.8 5-5 2.2 2.2-5 5z",
  "頭髪": "M5 20c-1-9 0-16 7-16s8 7 7 16M8 13c3-.5 5-2 6-4.5.5 2 1 3.5 2 4.5M8 12.5V15a4 4 0 0 0 8 0v-2",
  "服装・身だしなみ": "M8.5 4 4 6.5 2.5 12l3.5 1v7.5h12V13l3.5-1L20 6.5 15.5 4 12 8zM12 8v12",
  "生活": "M7.5 2.5h9v19h-9zM10.5 18.5h3",
  "学校": "M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5L21 11v9zM10.5 20v-4h3v4",
  "生徒・教員": "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5.5a3 3 0 0 1 0 5.5M17.5 14c2 .6 3.5 2.8 3.5 6",
  "入試": "M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h3",
  "進路・部活動": "M2.5 9 12 4.5 21.5 9 12 13.5zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v6",
  "学校の種類": "M3 20h18M5 20V9l7-4.5L19 9v11M9 20v-5h6v5M10 10.5h4"
};
export const ANA_SCHOOL_SHAPE = "M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5L21 11v9zM10.5 20v-4h3v4";

const DATA_ROWS: (School | DataSchool)[] = [...SCHOOLS, ...DATA_ONLY_ROWS].filter(hasEdu);

export interface AnaFamily {
  id: FamilyId;
  label: string;
  items: Item[];
  rows: AnaRow[];
  covers: string;
}

// 項目の種類。分析の画面では、どれか1つの帯を出す。rows はその種類の値を持つ学校
export const ANA_FAMILIES: AnaFamily[] = [
  { id: "", label: "校則", items: RULE_ITEMS, rows: SCHOOLS, covers: `校則は、${coveredText(SCHOOLS)}だけを集めています。` },
  { id: "data", label: "学校のデータ", items: DATA_ITEMS, rows: DATA_ROWS, covers: `学校のデータは、${coveredText(DATA_ROWS)}です。県によって時点と数え方が違います。` },
  { id: "ledger", label: "全国の台帳", items: LEDGER_ITEMS, rows: LEDGER_ROWS, covers: `全国の高校（文部科学省 学校コード、${LEDGER_DATE}時点）の学校の数と種類です。校則は入っていません。` }
];
const LEDGER_FAMILY = ANA_FAMILIES[2];

export function anaFamily(state: Pick<AnaState, "fam">): AnaFamily {
  return ANA_FAMILIES.find((family) => family.id === state.fam) || ANA_FAMILIES[0];
}

export function anaItemById(id: string): Item | undefined {
  return itemById(id) || LEDGER_ITEMS.find((item) => item.id === id);
}

export function anaPrefName(code: number): string {
  return GEO_PREFS[code - 1][1];
}

const ANA_CITY_BY_CODE = new Map(GEO_CITIES.map((row) => [row[0], row]));
export function anaCity(code: string): GeoCity | undefined {
  return ANA_CITY_BY_CODE.get(code);
}
// 地図にあると分かっている市区町村（アドレスを読むときに確かめた state.city など）
export function anaCityOf(code: string): GeoCity {
  const city = anaCity(code);
  if (!city) throw new Error(`市区町村 ${code} が地図のデータにありません`);
  return city;
}

export function anaPrefCities(pref: number): GeoCity[] {
  const head = String(pref).padStart(2, "0");
  return GEO_CITIES.filter((row) => row[0].startsWith(head));
}

// 都道府県と市区町村のあいだの段（北海道の振興局）。1行 = [id, 都道府県, 名前, 短い名前, 形, 範囲, 中心, 市区町村コード]
const ANA_AREA_BY_ID = new Map(GEO_AREAS.map((row) => [row[0], row]));
const ANA_AREA_BY_CITY = new Map(GEO_AREAS.flatMap((row) => row[7].map((code): [string, GeoArea] => [code, row])));
export function anaArea(id: string): GeoArea | undefined {
  return ANA_AREA_BY_ID.get(id);
}
// 地図にあると分かっている振興局（state.area など）
export function anaAreaOf(id: string): GeoArea {
  const area = anaArea(id);
  if (!area) throw new Error(`振興局 ${id} が地図のデータにありません`);
  return area;
}
export function anaPrefAreas(pref: number): GeoArea[] {
  return GEO_AREAS.filter((row) => row[1] === pref);
}
export function anaCityArea(code: string): GeoArea | undefined {
  return ANA_AREA_BY_CITY.get(code);
}
// 地図に出す市区町村：振興局を選んでいれば、その中だけ
export function anaShownCities(state: Pick<AnaState, "pref" | "area">): GeoCity[] {
  const cities = anaPrefCities(state.pref);
  return state.area ? cities.filter(([code]) => anaCityArea(code) === anaArea(state.area)) : cities;
}

// 地図で選べる学校。校則の無い学校は、台帳も学校のデータも同じ id（n + 学校コード）で、学校のデータの行を先に使う。
// 以前のリンクの h… は n… と読む
let anaRowIndex: Map<string, AnaRow> | null = null;
export function anaRowById(id: string): AnaRow | null {
  if (!id) return null;
  if (!anaRowIndex) anaRowIndex = new Map([...LEDGER_ROWS, ...DATA_ONLY_ROWS, ...SCHOOLS].map((row): [string, AnaRow] => [row.id, row]));
  return anaRowIndex.get(id.replace(/^h/, "n")) || null;
}

// 校則の画面がある学校。台帳の行からも、学校コードでたどる
export function anaOwnSchool(row: AnaRow | null): School | null {
  return row ? SCHOOLS.find((other) => other.code === row.code) || null : null;
}

// その種類の学校のうち、都道府県・振興局・市区町村の中にあるもの
export function anaRows(family: AnaFamily, pref: number, city: string, area = ""): AnaRow[] {
  const inArea = area ? anaAreaOf(area)[7] : null;
  return family.rows.filter((row) => (!pref || row.pref === pref) && (!city || row.city === city) && (!inArea || inArea.includes(row.city)));
}

export function anaLedgerRows(pref: number, city = "", area = ""): AnaRow[] {
  return anaRows(LEDGER_FAMILY, pref, city, area);
}

// 地図に出す学校。その種類のデータが無い都道府県は、全国の台帳の学校を色なし（plain）で出す
export function anaMapRows(family: AnaFamily, pref: number): { rows: AnaRow[]; plain: boolean } {
  const rows = anaRows(family, pref, "");
  if (rows.length || !pref) return { rows, plain: false };
  return { rows: LEDGER_ROWS.filter((row) => row.pref === pref), plain: true };
}

// 帯に出す値。項目の値に無い値（北海道の学区など）は、データなし の前に足す
export function anaValues(item: Item, rows: Pick<AnaRow, "values">[]): string[] {
  const extra = [...new Set(rows.map((row) => row.values[item.id]).filter((value) => value !== undefined && !item.values.includes(value)))]
    .sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
  if (!extra.length) return item.values;
  const tail = item.values.filter((value) => !isKnown(value));
  return item.values.filter(isKnown).concat(extra, tail);
}

// 名前の項目（学区）は都道府県ごとに値が違うので、全国の段では出さない
export function anaShownItems(state: Pick<AnaState, "fam" | "pref">): Item[] {
  return anaFamily(state).items.filter((item) => state.pref || !(item.data && item.data.kind === "text"));
}

export function parseAnalysis(parts: string[]): AnalysisRoute {
  const state: AnalysisRoute = { view: "analysis", pref: 0, area: "", city: "", schoolId: "", fam: "", group: "", on: null };
  parts.forEach((part) => {
    const found = ANA_FAMILIES.find((family) => family.id && part === "f=" + family.id);
    if (found) state.fam = found.id;
  });
  const family = anaFamily(state);
  const places = parts.filter((part) => !part.includes("="));
  if (/^\d{1,2}$/.test(places[0] || "") && GEO_PREFS[Number(places[0]) - 1]) {
    state.pref = Number(places[0]);
    const code = places[1];
    const head = String(state.pref).padStart(2, "0");
    const area = anaArea(code);
    if (area && area[1] === state.pref) {
      state.area = code;
    } else if (code && code.startsWith(head) && anaCity(code) && LEDGER_ROWS.some((row) => row.city === code)) {
      // 市区町村のパスに振興局は書かない（市区町村から決まる）
      state.city = code;
      state.area = anaCityArea(code)?.[0] ?? "";
      const row = anaRowById(places[2]);
      if (row && row.city === state.city) state.schoolId = row.id;
    }
  }
  parts.forEach((part) => {
    if (part.startsWith("g=")) state.group = part.slice(2);
    if (part.startsWith("on=")) {
      const [itemId, value] = part.slice(3).split(",");
      const item = family.items.find((row) => row.id === itemId);
      if (item && anaValues(item, family.rows).includes(value)) state.on = { itemId, value };
    }
  });
  if (state.group && !anaShownItems(state).some((item) => item.group === state.group)) state.group = "";
  return state;
}

// アドレスの1区切りを読む。「100%」のように % の形が壊れているときは、そのままの文字として扱う
export function decodePart(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch (error) {
    return part;
  }
}

export function parseAnalysisPath(path: string): AnalysisRoute {
  return parseAnalysis(path.split("/").slice(1).map(decodePart));
}

export function anaPath(state: AnaState, change?: Partial<AnaState>): string {
  const next = { ...state, ...change };
  const parts = ["analysis"];
  if (next.pref) parts.push(String(next.pref));
  if (next.pref && next.city) parts.push(next.city);
  else if (next.pref && next.area) parts.push(next.area);
  if (next.pref && next.city && next.schoolId) parts.push(next.schoolId);
  if (next.fam) parts.push("f=" + next.fam);
  if (next.group) parts.push("g=" + encodeURIComponent(next.group));
  if (next.on) parts.push("on=" + next.on.itemId + "," + encodeURIComponent(next.on.value));
  return parts.join("/");
}

export interface AnaLevel {
  kind: string;
  name: string;
  path: string;
}

// 範囲の段：全国 / 都道府県 /（振興局）/ 市区町村 / 学校。選んだ項目と値は、段を移っても残す
export function anaLevels(state: AnaState): AnaLevel[] {
  const family = anaFamily(state);
  const prefs = new Set(family.rows.map((row) => row.pref)).size;
  const levels = [{ kind: `${family.label}　${prefs} / ${GEO_PREFS.length}都道府県`, name: "全国", path: anaPath(state, { pref: 0, area: "", city: "", schoolId: "" }) }];
  if (state.pref) levels.push({ kind: "都道府県", name: anaPrefName(state.pref), path: anaPath(state, { area: "", city: "", schoolId: "" }) });
  if (state.area) levels.push({ kind: "振興局", name: anaAreaOf(state.area)[2], path: anaPath(state, { city: "", schoolId: "" }) });
  if (state.city) levels.push({ kind: "市区町村", name: anaCityOf(state.city)[1], path: anaPath(state, { schoolId: "" }) });
  if (state.schoolId) levels.push({ kind: "学校", name: anaRowById(state.schoolId)?.name ?? "", path: anaPath(state) });
  return levels;
}

export function anaMatch(row: AnaRow, on: PickedValue | null): boolean {
  return !!on && row.values[on.itemId] === on.value;
}

export function anaTargetBox(state: Pick<AnaState, "pref"> & Partial<Pick<AnaState, "area" | "city">>): Box {
  const pad = (box: Box, rate: number): Box => {
    const dx = (box[2] - box[0]) * rate;
    const dy = (box[3] - box[1]) * rate;
    return [box[0] - dx, box[1] - dy, box[2] + dx, box[3] + dy];
  };
  if (state.city) return pad(anaCityOf(state.city)[3], 0.16);
  if (state.area) return pad(anaAreaOf(state.area)[5], 0.06);
  if (state.pref) return pad(GEO_PREFS[state.pref - 1][3], 0.05);
  return ANA_JAPAN_BOX;
}

// 地図の枠の縦横比に合わせて、範囲を広げる
export function anaFit(box: Box, width: number, height: number): ViewBox {
  let w = box[2] - box[0];
  let h = box[3] - box[1];
  if (w / h < width / height) w = h * (width / height);
  else h = w * (height / width);
  return [(box[0] + box[2] - w) / 2, (box[1] + box[3] - h) / 2, w, h];
}

export function anaTone(rows: AnaRow[], on: PickedValue | null): number {
  if (!on) return 34;
  return Math.round(14 + (rows.filter((row) => anaMatch(row, on)).length / rows.length) * 76);
}

export function anaTip(name: string, rows: AnaRow[], on: PickedValue | null): string {
  if (!on) return `${name}　${rows.length}校`;
  return `${name}　${on.value} ${rows.filter((row) => anaMatch(row, on)).length} / ${rows.length}校`;
}

// 市区町村ごとに学校を分ける
export function anaByCity(rows: AnaRow[]): Map<string, AnaRow[]> {
  const map = new Map<string, AnaRow[]>();
  rows.forEach((row) => {
    const list = map.get(row.city);
    if (list) list.push(row);
    else map.set(row.city, [row]);
  });
  return map;
}

// ピンに書く短い名前（「東京都立」「北海道」「◯◯市立」などを省く）
export function anaPinName(row: AnaRow): string {
  return SCHOOLS.some((school) => school === row && school.no) ? shortName(row) : callName(row);
}

// ---- 地図の上の丸・ピンの置き場所（描いたあとに DOM を測って決める） ----------------------

interface Mark {
  mark: HTMLElement;
  x: number;
  y: number;
}

// 近すぎる丸・ピンを、どれも押せるように少しずつ離す（地図の上の位置は、実際の所在地から少しずれることがある）
function spreadMarks(rows: Mark[]): void {
  const gap = rows.length ? rows[0].mark.offsetWidth + 1 : 0;
  for (let turn = 0; turn < 80; turn += 1) {
    let moved = false;
    rows.forEach((a, index) => rows.slice(index + 1).forEach((b) => {
      const dx = b.x - a.x || 0.1;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= gap) return;
      const push = (gap - d) / 2 + 0.1;
      a.x -= (dx / d) * push;
      a.y -= (dy / d) * push;
      b.x += (dx / d) * push;
      b.y += (dy / d) * push;
      moved = true;
    }));
    if (!moved) return;
  }
}

// 名前どうしや丸・ピンが重ならない側に名前を書く。どちらにも書けない名前は隠し、マウスを重ねるか押したときに出す
export function placeAnaMarks(stage: HTMLElement, view: ViewBox): void {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  // React は前に描いた要素をそのまま使うので、前の置き方の印を消してから測る
  stage.querySelectorAll<HTMLElement>("[data-x]").forEach((mark) => mark.classList.remove("is-left", "is-above", "is-crowded"));
  const all = [...stage.querySelectorAll<HTMLElement>("[data-x]")].map((mark): Mark => {
    const x = ((Number(mark.dataset.x) - view[0]) / view[2]) * width;
    const y = ((Number(mark.dataset.y) - view[1]) / view[3]) * height;
    mark.hidden = x < width * 0.04 || x > width * 0.96 || y < height * 0.04 || y > height * 0.96;
    return { mark, x, y };
  });
  ["map-pin", "map-dot"].forEach((cls) => spreadMarks(all.filter((row) => !row.mark.hidden && row.mark.classList.contains(cls))));
  all.forEach(({ mark, x, y }) => {
    mark.style.left = x + "px";
    mark.style.top = y + "px";
  });
  const marks = all.filter((row) => !row.mark.hidden && !row.mark.classList.contains("map-call"));
  const taken = marks.map(({ mark, x, y }): { mark: HTMLElement; box: Box } => {
    const r = mark.offsetWidth / 2;
    return { mark, box: [x - r, y - r, x + r, y + r] };
  });
  const up = stage.querySelector<HTMLElement>(".map-up");
  if (up) taken.push({ mark: up, box: [up.offsetLeft, up.offsetTop, up.offsetLeft + up.offsetWidth, up.offsetTop + up.offsetHeight] });
  const free = (mark: HTMLElement, box: Box) => box[0] >= 2 && box[2] <= width - 2 && box[1] >= 2 && box[3] <= height - 2
    && taken.every((other) => other.mark === mark
      || box[2] <= other.box[0] || box[0] >= other.box[2] || box[3] <= other.box[1] || box[1] >= other.box[3]);
  // 選んだ学校、学校のピン、市の丸の順に場所を取る
  const order = ({ mark }: { mark: HTMLElement }) => (mark.getAttribute("aria-pressed") === "true" ? 0 : mark.classList.contains("map-pin") ? 1 : 2);
  marks.sort((a, b) => order(a) - order(b)).forEach(({ mark, x, y }) => {
    const dot = mark.classList.contains("map-dot");
    const name = mark.querySelector<HTMLElement>(dot ? ".map-dot-name" : ".map-pin-name");
    if (!name) return;
    const r = mark.offsetWidth / 2;
    const w = name.offsetWidth;
    const h = name.offsetHeight;
    const gap = order({ mark }) === 0 ? 8 : 4;
    const sides: [cls: string, box: Box][] = dot
      ? [["", [x + r + 3, y - h / 2, x + r + 3 + w, y + h / 2]], ["is-left", [x - r - 3 - w, y - h / 2, x - r - 3, y + h / 2]]]
      : [["", [x - w / 2, y + r + gap, x + w / 2, y + r + gap + h]], ["is-above", [x - w / 2, y - r - gap - h, x + w / 2, y - r - gap]]];
    if (dot && ANA_LABEL_LEFT.includes(mark.dataset.code ?? "")) sides.reverse();
    const side = sides.find(([, box]) => free(mark, box));
    const inside = sides.find(([, box]) => box[0] >= 2 && box[2] <= width - 2 && box[3] <= height - 2) || sides[0];
    const cls = (side || inside)[0];
    mark.classList.toggle("is-left", cls === "is-left");
    mark.classList.toggle("is-above", cls === "is-above");
    mark.classList.toggle("is-crowded", !side);
    if (side) taken.push({ mark: name, box: side[1] });
  });
}
