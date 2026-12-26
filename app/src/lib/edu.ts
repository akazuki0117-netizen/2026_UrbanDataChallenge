/* 学校のデータ：校則以外の項目（生徒数・入試・進路など）。mock6 の edu.js の計算の部分。
 * 値は DB から取り、schoolData.ts の edu に入る（項目コードは元のデータ CHIBA-HS-EDU-2026.csv と同じ）。
 * 数値は区分（例：400〜600人未満）に分けて、校則と同じ「項目 × 値」で探す・分析・分布に出す。実際の数値は区分と並べて出す。
 *
 * show: false の項目は、比べる必要性が薄そうなもの（検討中）。どの画面にも出さない。出すときは true にするだけでよい。
 * filter: false の項目は、値の種類が多すぎるので、並べると学校の画面にだけ出す（探す・分析・分布には出さない）。
 * 数値の大きい順の並べ替え、順位、「上位◯校」は出さない。区分の名前は数値の範囲だけにする。 */
import { PREFS, SCHOOL_DATA, prefInfo } from "./schoolData.ts";
import type { EduItem, EduNumberItem, EduRow, EduSourceId, Item } from "../types.ts";

export const NO_DATA = "データなし";

// 千葉県の、項目ごとの出典。ほかの県は prefectures.stats_source の1つだけ
const CHIBA = 12;
export const EDU_SOURCES: Record<EduSourceId, { name: string; when: string }> = {
  list: { name: "県立中・高等学校名簿", when: "2026年6月" },
  area: { name: "全日制普通科の通学区域", when: "2025年9月" },
  book: { name: "令和7年版教育便覧", when: "2025年5月1日時点" },
  exam: { name: "令和8年度入試の志願者確定数", when: "2026年2月" },
  mark: { name: "SSH研究指定校・進学指導重点校", when: "令和8年度" },
  area4: { name: "地域協議会の基礎資料", when: "" }
};

// scope："ft" は全日制だけの値、"all" は学校全体の値（定時制を併設する学校では、定時制の分も入る）
// year：学校によって時点が違う項目の、時点の列。bins：区分の境目（この値から次の区分）
export const EDU_ITEMS: EduItem[] = [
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

export const EDU_SHOWN = EDU_ITEMS.filter((item) => item.show);
export const EDU_GROUP_NAMES = [...new Set(EDU_SHOWN.map((item) => item.group))];

// 学校のデータを集めた学校か。集めた学校は、課程（A08）が必ず分かっている（北海道の市立高校などは、校則だけで課程が空）
export function hasEdu(row: EduRow): boolean {
  return Boolean(PREFS.get(row.pref)?.source && row.edu.A08);
}

// 校則は全日制なのに、ほかの値が定時制のものしかない学校（佐倉南）。数値は出さない
export function eduOtherCourse(item: Pick<EduItem, "kind">, row: EduRow): boolean {
  return hasEdu(row) && item.kind !== "text" && !row.edu.A08?.includes("全日制");
}

export function eduHas(item: EduItem, row: EduRow): boolean {
  return hasEdu(row) && !eduOtherCourse(item, row) && Boolean(row.edu[item.id]);
}

function eduNum(n: number, digits: number, grouping: boolean): string {
  return n.toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: grouping });
}

export function eduNumber(item: EduNumberItem, n: number): string {
  return eduNum(n, item.digits, true) + item.unit;
}

// 区分の名前。URL とボタンの値に使うので、桁区切りのカンマは入れない
export function eduBinLabels(item: EduNumberItem): string[] {
  const f = (n: number) => eduNum(n, item.binDigits || 0, false);
  const b = item.bins;
  return [`${f(b[0])}${item.unit}未満`]
    .concat(b.slice(1).map((to, index) => `${f(b[index])}〜${f(to)}${item.unit}未満`))
    .concat(`${f(b[b.length - 1])}${item.unit}以上`);
}

export function eduText(item: EduItem, row: EduRow): string {
  if (!eduHas(item, row)) return NO_DATA;
  const raw = row.edu[item.id] || "";
  // 千葉の学区は番号だけなので「第1学区」にする。北海道の学区（石狩学区など）は名前のまま
  if (item.kind === "text") return /^\d+$/.test(raw) ? (item.prefix || "") + raw + (item.unit || "") : raw;
  if (item.kind === "flag") return raw === "1" ? "指定あり" : "指定なし";
  return eduNumber(item, Number(raw));
}

// 区分。数値でない項目は値そのもの
export function eduBin(item: EduItem, row: EduRow): string {
  if (!eduHas(item, row)) return NO_DATA;
  if (!item.bins) return eduText(item, row);
  const n = Number(row.edu[item.id]);
  return eduBinLabels(item)[item.bins.filter((edge) => n >= edge).length];
}

// 時点：2025-03 → 2025年3月卒、2025 → 2025年度
export function eduYear(item: EduItem, row: EduRow): string {
  if (!item.year || !eduHas(item, row)) return "";
  const [year, month] = (row.edu[item.year] || "").split("-");
  if (!year) return "";
  return month ? `${year}年${Number(month)}月卒` : `${year}年度`;
}

export function eduYears(item: EduItem, rows: EduRow[]): string[] {
  return [...new Set(rows.map((row) => eduYear(item, row)).filter(Boolean))].sort();
}

// 値の下に添える注記（時点、定時制を含む）
export function eduMarks(item: EduItem, row: EduRow): string[] {
  if (!eduHas(item, row)) return [];
  // 生徒数が学校全体の値の県（北海道）では、全日制だけの項目にも定時制の分が入る
  const all = item.scope === "all" || (item.id === "B01" && prefInfo(row.pref).scope === "学校全体");
  return [eduYear(item, row), all && row.edu.A08?.includes("定時制") ? "定時制を含む" : ""].filter(Boolean);
}

export function eduSource(item: EduItem, rows: EduRow[]): string {
  const source = EDU_SOURCES[item.source];
  return [...new Set(rows.filter(hasEdu).map((row) => row.pref))].sort((a, b) => a - b)
    .map((pref) => (pref === CHIBA ? `千葉県教育委員会「${source.name}」${source.when ? `（${source.when}）` : ""}` : prefInfo(pref).source)).join("、");
}

// 分布の画面の説明と、探すの項目の説明
export function eduHint(item: EduItem, all: EduRow[]): string {
  const rows = all.filter(hasEdu);
  if (!rows.length) return `${item.note || ""}この範囲の学校のデータは、まだ集めていません。`;
  const years = eduYears(item, rows);
  const missing = rows.filter((row) => !eduHas(item, row)).length;
  const prefs = [...new Set(rows.map((row) => row.pref))].map(prefInfo);
  const whole = prefs.filter((pref) => pref.scope === "学校全体").map((pref) => pref.name).join("・");
  return [
    `${eduSource(item, rows)}。`,
    item.note || "",
    item.scope === "ft" && prefs.some((pref) => pref.scope !== "学校全体")
      ? `${whole ? `${whole}のほかは、` : ""}定時制を併設する学校も、全日制だけの値です。` : "",
    item.id === "B01" && whole ? `${whole}は、すべての課程を合わせた値です。` : "",
    prefs.length > 1 ? "県によって時点と数え方が違います。" : "",
    item.scope === "all" ? "定時制を併設する学校は、定時制の分も含みます。" : "",
    years.length > 1 ? `時点が学校によって違います（${years.join("・")}）。` : "",
    missing ? `${NO_DATA}は、県の資料に値がない学校です（${missing}校）。` : ""
  ].join("");
}

function eduValues(item: EduItem): string[] {
  let values: string[];
  if (item.bins) values = eduBinLabels(item);
  else if (item.kind === "flag") values = ["指定あり", "指定なし"];
  else {
    values = [...new Set(SCHOOL_DATA.filter((row) => eduHas(item, row)).map((row) => eduText(item, row)))]
      .sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
  }
  return SCHOOL_DATA.some((row) => !eduHas(item, row)) ? values.concat(NO_DATA) : values;
}

// 探す・分析・分布に出す項目。校則の項目（RULE_ITEMS）と同じ形にする
export const DATA_ITEMS: Item[] = EDU_SHOWN.filter((item) => item.filter !== false).map((edu) => ({
  id: edu.id,
  group: edu.group,
  label: edu.label,
  values: eduValues(edu),
  hint: eduHint(edu, SCHOOL_DATA),
  data: edu
}));

// rows の中央値。時点が違う学校は混ぜない。rows は1つの県の学校にする（県によって時点と数え方が違う）
export function eduMedian(item: EduNumberItem, year: string, rows: EduRow[]): { n: number; value: number } {
  const list = rows.filter((other) => eduHas(item, other) && eduYear(item, other) === year)
    .map((other) => Number(other.edu[item.id]))
    .sort((a, b) => a - b);
  const mid = list.length >> 1;
  return { n: list.length, value: list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2 };
}

export function eduItemOf(edu: EduItem): Item | undefined {
  return DATA_ITEMS.find((item) => item.id === edu.id);
}
