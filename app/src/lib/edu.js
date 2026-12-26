/* 学校の基本情報：校則以外の項目（生徒数・入試・進路など）。mock6 の edu.js の計算の部分。
 * 千葉の値は CHIBA-HS-EDU-2026.csv から build_schools.py が schools.js の edu に入れる（項目コードは元のデータと同じ）。
 * ほかの県の値は scripts/build-national-edu.py が eduNational.js に作る。時点と数え方が県で違うので、分布・中央値・校数は、その県の中だけで数える。
 * 数値は区分（例：400〜600人未満）に分けて、校則と同じ「項目 × 値」で探す・分析・分布に出す。実際の数値は区分と並べて出す。
 *
 * show: false の項目は、比べる必要性が薄そうなもの（検討中）。どの画面にも出さない。出すときは true にするだけでよい。
 * filter: false の項目は、値の種類が多すぎるので、並べると学校の画面にだけ出す（探す・分析・分布には出さない）。
 * 数値の大きい順の並べ替え、順位、「上位◯校」は出さない。区分の名前は数値の範囲だけにする。 */
import { SCHOOL_DATA } from "../data/schools.js";
import { EDU_COLS, EDU_NATIONAL, EDU_SOURCE } from "../data/eduNational.js";

export const NO_DATA = "データなし";

export const EDU_SOURCES = {
  list: { name: "県立中・高等学校名簿", when: "2026年6月" },
  area: { name: "全日制普通科の通学区域", when: "2025年9月" },
  book: { name: "令和7年版教育便覧", when: "2025年5月1日時点" },
  exam: { name: "令和8年度入試の志願者確定数", when: "2026年2月" },
  mark: { name: "SSH研究指定校・進学指導重点校", when: "令和8年度" },
  area4: { name: "地域協議会の基礎資料", when: "" }
};

// scope："ft" は全日制だけの値、"all" は学校全体の値（定時制を併設する学校では、定時制の分も入る）
// year：学校によって時点が違う項目の、時点の列。bins：区分の境目（この値から次の区分）
export const EDU_ITEMS = [
  { id: "A04", group: "学校", label: "所在地（市区町村）", kind: "text", source: "list", show: true, filter: false },
  { id: "A14", group: "学校", label: "学区", kind: "text", prefix: "第", unit: "学区", source: "area", show: true },
  { id: "A08", group: "学校", label: "課程", kind: "text", source: "book", show: false },
  { id: "A10", group: "学校", label: "所在地", kind: "text", source: "list", show: false, filter: false },
  { id: "C05", group: "学校", label: "SSH（スーパーサイエンスハイスクール）の指定", kind: "flag", source: "mark", show: false },
  { id: "C06", group: "学校", label: "進学指導重点校", kind: "flag", source: "mark", show: false },

  { id: "B01", group: "生徒・教員", label: "生徒数", unit: "人", digits: 0, bins: [400, 600, 800, 1000], scope: "ft", source: "book", show: true },
  { id: "B02", group: "生徒・教員", label: "男子の生徒数", unit: "人", digits: 0, bins: [200, 400, 600], scope: "ft", source: "book", show: false },
  { id: "B03", group: "生徒・教員", label: "女子の生徒数", unit: "人", digits: 0, bins: [200, 400, 600], scope: "ft", source: "book", show: false },
  { id: "B04", group: "生徒・教員", label: "女子生徒の割合", unit: "%", digits: 1, bins: [40, 50, 60], scope: "ft", source: "book", show: true },
  { id: "B08", group: "生徒・教員", label: "教員1人当たりの生徒数", unit: "人", digits: 1, bins: [10, 12, 14, 16], scope: "all", source: "book", show: true },
  { id: "B05", group: "生徒・教員", label: "教員数", unit: "人", digits: 0, bins: [40, 50, 60], scope: "all", source: "book", show: false },
  { id: "B06", group: "生徒・教員", label: "女性教員の割合", unit: "%", digits: 1, bins: [30, 40], scope: "all", source: "book", show: false },
  { id: "B07", group: "生徒・教員", label: "職員数", unit: "人", digits: 0, bins: [6, 9], scope: "all", source: "book", show: false },

  { id: "C02", group: "入試", label: "募集人員", unit: "人", digits: 0, bins: [160, 240, 320], scope: "ft", source: "exam", show: true },
  { id: "C04", group: "入試", label: "倍率", unit: "倍", digits: 2, bins: [0.8, 1.0, 1.2], binDigits: 1, scope: "ft", source: "exam", show: true,
    note: "志願者数を募集人員で割った値です。" },
  { id: "C01", group: "入試", label: "募集定員", unit: "人", digits: 0, bins: [160, 240, 320], scope: "ft", source: "exam", show: false },
  { id: "C03", group: "入試", label: "志願者数", unit: "人", digits: 0, bins: [100, 200, 300, 400], scope: "ft", source: "exam", show: false },

  { id: "D03", group: "進路・部活動", label: "大学進学の割合", unit: "%", digits: 1, bins: [20, 40, 60, 80], year: "D01", source: "area4", show: true },
  { id: "D05", group: "進路・部活動", label: "専修学校進学の割合", unit: "%", digits: 1, bins: [10, 20, 30, 40], year: "D01", source: "area4", show: true },
  { id: "D06", group: "進路・部活動", label: "就職の割合", unit: "%", digits: 1, bins: [5, 20, 40], year: "D01", source: "area4", show: true },
  { id: "D08", group: "進路・部活動", label: "部活動の加入率", unit: "%", digits: 1, bins: [50, 70, 100], year: "D07", source: "area4", show: true,
    note: "兼部も数えるので、100%を超えることがあります。" },
  { id: "D02", group: "進路・部活動", label: "卒業者数", unit: "人", digits: 0, bins: [150, 250, 350], year: "D01", source: "area4", show: false },
  { id: "D04", group: "進路・部活動", label: "4年制大学進学の割合", unit: "%", digits: 1, bins: [20, 40, 60, 80], year: "D01", source: "area4", show: false }
];

// 県をまたいで比べない項目。入試は募集の数え方が、進路は卒業の年が、県で違う。学区は名前なので値がそろわない
export function eduLocal(item) {
  return item.kind === "text" || item.group === "入試" || item.group === "進路・部活動";
}

// 千葉・北海道以外の県の値。学校コード → 項目の値。mixed は、定時制・通信制も足した値の種類（B=生徒数など、C=入試）
export const EDU_OF_CODE = new Map(EDU_NATIONAL.map((row) => {
  const edu = { A05: row[0], A10: "", mixed: row[row.length - 1] };
  EDU_ITEMS.forEach((item) => { edu[item.id] = ""; });
  EDU_COLS.forEach((id, index) => { edu[id] = row[index + 1]; });
  return [row[0], edu];
}));

export const EDU_SHOWN = EDU_ITEMS.filter((item) => item.show);
export const EDU_GROUP_NAMES = [...new Set(EDU_SHOWN.map((item) => item.group))];

// 校則は全日制なのに、ほかの値が定時制のものしかない学校（佐倉南）。数値は出さない
export function eduOtherCourse(item, row) {
  return item.kind !== "text" && row.edu.A08 !== "" && !row.edu.A08.includes("全日制");
}

export function eduHas(item, row) {
  return !eduOtherCourse(item, row) && Boolean(row.edu[item.id]);
}

function eduNum(n, digits, grouping) {
  return n.toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: grouping });
}

export function eduNumber(item, n) {
  return eduNum(n, item.digits, true) + item.unit;
}

// 区分の名前。URL とボタンの値に使うので、桁区切りのカンマは入れない
export function eduBinLabels(item) {
  const f = (n) => eduNum(n, item.binDigits || 0, false);
  const b = item.bins;
  return [`${f(b[0])}${item.unit}未満`]
    .concat(b.slice(1).map((to, index) => `${f(b[index])}〜${f(to)}${item.unit}未満`))
    .concat(`${f(b[b.length - 1])}${item.unit}以上`);
}

export function eduText(item, row) {
  if (!eduHas(item, row)) return NO_DATA;
  const raw = row.edu[item.id];
  // 千葉の学区は番号だけなので「第1学区」にする。北海道の学区（石狩学区など）は名前のまま
  if (item.kind === "text") return /^\d+$/.test(raw) ? (item.prefix || "") + raw + (item.unit || "") : raw;
  if (item.kind === "flag") return raw === "1" ? "指定あり" : "指定なし";
  return eduNumber(item, Number(raw));
}

// 区分。数値でない項目は値そのもの
export function eduBin(item, row) {
  if (!eduHas(item, row)) return NO_DATA;
  if (!item.bins) return eduText(item, row);
  const n = Number(row.edu[item.id]);
  return eduBinLabels(item)[item.bins.filter((edge) => n >= edge).length];
}

// 時点：2025-03 → 2025年3月卒、2025 → 2025年度
export function eduYear(item, row) {
  if (!item.year || !eduHas(item, row) || !row.edu[item.year]) return "";
  const [year, month] = row.edu[item.year].split("-");
  return month ? `${year}年${Number(month)}月卒` : `${year}年度`;
}

export function eduYears(item, rows) {
  return [...new Set(rows.filter((row) => eduHas(item, row)).map((row) => eduYear(item, row)))].sort();
}

// 値の下に添える注記（時点、定時制を含む）
export function eduMarks(item, row) {
  if (!eduHas(item, row)) return [];
  const mixed = row.edu.mixed === undefined
    ? item.scope === "all" && row.edu.A08.includes("定時制")
    : row.edu.mixed.includes(item.id[0]);
  return [eduYear(item, row), mixed ? row.edu.mixed === undefined ? "定時制を含む" : "定時制などを含む" : ""].filter(Boolean);
}

const CHIBA = 12;
const HOKKAIDO = 1;
export function eduSource(item, pref) {
  if (pref === HOKKAIDO) return "北海道教育委員会「Kitapath」の学校のページ（2026年12月に取得）";
  if (pref !== CHIBA) return (EDU_SOURCE[pref] || {})[item.id] || "";
  const source = EDU_SOURCES[item.source];
  return `千葉県教育委員会「${source.name}」${source.when ? `（${source.when}）` : ""}`;
}

// 探すの項目の説明
function eduHint(item) {
  return [
    "都道府県教育委員会などの公表値です。",
    item.note || "",
    eduLocal(item) ? "時点や数え方が県で違うので、県をまたいでは比べられません。" : "時点が県で違い、定時制などの分を含む学校があります。"
  ].join("");
}

// 分布の画面の説明。rows はその県の、学校の基本情報がある学校
export function eduLead(item, pref, rows) {
  const years = eduYears(item, rows);
  const missing = rows.filter((row) => !eduHas(item, row)).length;
  const mixed = rows.some((row) => eduMarks(item, row).includes("定時制などを含む"));
  return [
    `${eduSource(item, pref)}。`,
    item.note || "",
    pref === CHIBA && item.scope === "ft" ? "定時制を併設する学校も、全日制だけの値です。" : "",
    pref === CHIBA && item.scope === "all" ? "定時制を併設する学校は、定時制の分も含みます。" : "",
    mixed ? "定時制・通信制を併設する学校は、その分も含みます。" : "",
    years.length > 1 ? `時点が学校によって違います（${years.join("・")}）。` : "",
    missing ? `${NO_DATA}は、資料に値がない学校です（${missing}校）。` : ""
  ].join("");
}

function eduValues(item) {
  let values;
  if (item.bins) values = eduBinLabels(item);
  else if (item.kind === "flag") values = ["指定あり", "指定なし"];
  else {
    values = [...new Set(SCHOOL_DATA.filter((row) => eduHas(item, row)).map((row) => eduText(item, row)))]
      .sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
  }
  return values.concat(NO_DATA);
}

// 探す・分析・分布に出す項目。校則の項目（RULE_ITEMS）と同じ形にする
export const DATA_ITEMS = EDU_SHOWN.filter((item) => item.filter !== false).map((edu) => ({
  id: edu.id,
  group: edu.group,
  label: edu.label,
  values: eduValues(edu),
  hint: eduHint(edu),
  data: edu
}));

// 県内の中央値。時点が違う学校は混ぜない。rows はその県の学校
export function eduMedian(item, year, rows) {
  const list = rows.filter((other) => eduHas(item, other) && eduYear(item, other) === year)
    .map((other) => Number(other.edu[item.id]))
    .sort((a, b) => a - b);
  const mid = list.length >> 1;
  return { n: list.length, value: list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2 };
}

export function eduItemOf(edu) {
  return DATA_ITEMS.find((item) => item.id === edu.id);
}
