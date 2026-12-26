/* 校則の項目と学校の一覧。mock6 の script.js の、画面を描かない部分。
 * 探す・分析・分布・項目の画面は、校則と学校のデータを同じ「項目 × 値」で扱う。反応・根拠の場所・並べるの比較表は校則だけ */
import { UNKNOWN } from "./ruleValues.ts";
import { DATA_ONLY, SCHOOL_DATA, prefInfo } from "./schoolData.ts";
import { GEO_CITIES } from "../data/cities.ts";
import { LEDGER } from "../data/national.ts";
import { GEO_PREFS } from "../data/geo.ts";
import { DATA_ITEMS, NO_DATA, eduBin, hasEdu } from "./edu.ts";
import type { DataSchool, EduRow, Filters, Item, ItemGroup, ItemValues, LedgerSchool, PlainSchool, School, SchoolPage } from "../types.ts";

export const LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html";
export const ANA_CHIBA = 12;

const STANDARD_HAIR = {
  source: "千葉県議会での県教委の答弁（2025年11月）",
  text: "2024年度の黒染め指導は54校で、校則に書いてあるのは12校です。地毛証明は53校・1,461人で、校則に書いてあるのは14校です。この画面の文書の集計とは、時点も調べ方も違います。"
};

// 校則の18項目。学校のデータ（生徒数・入試など）は edu.ts の DATA_ITEMS で、ITEMS にまとめる
export const RULE_ITEMS: Item[] = [
  {
    id: "reason_stated",
    group: "見直しの手続き",
    label: "決まりの理由・背景",
    values: ["あり", "一部", "書いていない"],
    hint: "ありは、ほとんどの決まりに理由が書いてある場合です。"
  },
  {
    id: "revision_procedure",
    group: "見直しの手続き",
    label: "見直す手続き",
    values: ["あり", "書いていない"],
    hint: "校則を見直す手続きが文書に書いてあるかです。"
  },
  {
    id: "student_voice",
    group: "見直しの手続き",
    label: "見直しに生徒が関わる仕組み",
    values: ["あり", "書いていない"],
    hint: "生徒会の提案など、生徒が関わる仕組みが書いてあるかです。"
  },
  {
    id: "penalty_stated",
    group: "見直しの手続き",
    label: "違反したときの指導・措置",
    values: ["あり", "書いていない"],
    hint: "違反したときの指導や措置が書いてあるかです。"
  },
  {
    id: "jige_shomei",
    group: "頭髪",
    label: "地毛証明",
    values: ["求める", "求めない", "書いていない"],
    hint: "地毛であることの届け出を求めるかです。",
    standard: STANDARD_HAIR
  },
  {
    id: "hair_dye",
    group: "頭髪",
    label: "染髪・脱色・パーマ",
    values: ["禁止", "一部可", "自由", "あいまい", "書いていない"],
    hint: "あいまいは、「高校生らしい」など具体的でない書き方です。",
    standard: STANDARD_HAIR,
    survey: "日本財団18歳意識調査（2024年3月）では、「パーマ・巻き髪の禁止」を見直すべきと答えた割合は71.2%です。"
  },
  {
    id: "black_dye",
    group: "頭髪",
    label: "黒く染め直す指導",
    values: ["あり", "なし", "書いていない"],
    hint: "染めた髪を元に戻す指導が書いてあるかです。",
    standard: STANDARD_HAIR,
    survey: "日本財団18歳意識調査（2024年3月）では、「頭髪の色は黒と指定する」を見直すべきと答えた割合は76.1%です。"
  },
  {
    id: "hairstyle",
    group: "頭髪",
    label: "髪型の制限",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "ツーブロック、刈り上げ、結び方、長さなどの制限です。",
    survey: "日本財団18歳意識調査（2024年3月）では、「特定の髪型を指定・禁止する」を見直すべきと答えた割合は80.2%です。"
  },
  {
    id: "underwear_color",
    group: "服装・身だしなみ",
    label: "下着の色・形",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "色や形の指定が書いてあるかです。"
  },
  {
    id: "socks_shoes",
    group: "服装・身だしなみ",
    label: "靴下・靴の色・形",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "靴下や靴の色・形の指定が書いてあるかです。",
    survey: "日本財団18歳意識調査（2024年3月）では、「靴下の色・長さを指定する」を見直すべきと答えた割合は76.8%です。"
  },
  {
    id: "cold_wear",
    group: "服装・身だしなみ",
    label: "防寒着の制限",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "コート、セーター、タイツ、マフラーなどの制限です。"
  },
  {
    id: "uniform_choice",
    group: "服装・身だしなみ",
    label: "制服を性別によらず選べるか",
    values: ["選べる", "選べない", "書いていない"],
    hint: "スラックスとスカートなどを、性別と別の選び方で書いてあるかです。",
    survey: "日本財団18歳意識調査（2024年3月）では、「性別ごとの制服を毎日着る」を見直すべきと答えた割合は72.9%です。"
  },
  {
    id: "makeup",
    group: "服装・身だしなみ",
    label: "化粧",
    values: ["禁止", "一部可", "自由", "あいまい", "書いていない"],
    hint: "眉を整えることや、色つきリップを含みます。"
  },
  {
    id: "accessories",
    group: "服装・身だしなみ",
    label: "ピアス・アクセサリー",
    values: ["禁止", "一部可", "自由", "あいまい", "書いていない"],
    hint: "着用の禁止、一部の許可、自由のどれが書いてあるかです。"
  },
  {
    id: "smartphone",
    group: "生活",
    label: "スマホの校内での使用",
    values: ["禁止", "一部可", "自由", "書いていない"],
    hint: "一部可は、放課後だけなど場面が限られている場合です。",
    survey: "日本財団18歳意識調査（2024年3月）では、「携帯電話の持ち込みを禁止する」を見直すべきと答えた割合は73.6%です。"
  },
  {
    id: "part_time_job",
    group: "生活",
    label: "アルバイト",
    values: ["禁止", "許可制", "届出制", "自由", "書いていない"],
    hint: "許可制は許可が要る場合、届出制は届け出だけでよい場合です。"
  },
  {
    id: "motorbike",
    group: "生活",
    label: "バイク",
    values: ["禁止", "許可制", "届出制", "自由", "書いていない"],
    hint: "免許の取得、乗ること、通学のうち、いちばん強い決まりです。"
  },
  {
    id: "club_required",
    group: "生活",
    label: "部活動の全員加入",
    values: ["あり", "なし", "書いていない"],
    hint: "いずれかの部活動に入ることが書いてあるかです。",
    survey: "日本財団18歳意識調査（2024年3月）では、「全員がいずれかの部活に入る」を見直すべきと答えた割合は77.1%です。"
  }
];

// 文書が見つからない・一部しか読めず、読めた範囲に無い（元のデータでは空欄）。「書いていない」とは別の値として出す
export { UNKNOWN };
RULE_ITEMS.forEach((item) => item.values.push(UNKNOWN));

export const ITEMS = RULE_ITEMS.concat(DATA_ITEMS);

export function isRule(item: Item): boolean {
  return !item.data;
}

// 全国の台帳（national.ts）。校則・学校のデータが無い都道府県も、学校の数と種類はここで見られる。
// 校則は公立だけを集めているので、設置者は項目にしない（私立の校則もあるように読めるため）
export const LEDGER_ITEMS: Item[] = [
  {
    id: "branch",
    group: "学校の種類",
    label: "本校・分校",
    values: ["本校", "分校"],
    hint: "文部科学省の学校コードでの分け方です。",
    ledger: true
  }
];
export const LEDGER_ROWS: LedgerSchool[] = LEDGER.map(([code, pref, city, x, y, est, branch, name]) => ({ id: "n" + code, code, pref, city, x, y, name, isPublic: est === "公立", values: { branch } }));
export const LEDGER_BY_CODE = new Map(LEDGER_ROWS.map((row) => [row.code, row]));

// 地図（cities.ts）は、政令市の区（3桁目が1）を1つの市にまとめている。区のコードは、すぐ前の市のコードにする（12101 → 12100、14131 → 14130）。
// 地図に無い島の市町村（47207 石垣市など）は、そのまま
const MAP_CITIES = GEO_CITIES.map(([code]) => code).sort();
const MAP_CITY_SET = new Set(MAP_CITIES);
function mapCity(code: string): string {
  if (!code || MAP_CITY_SET.has(code) || code[2] !== "1") return code;
  const before = MAP_CITIES.filter((other) => other < code && other.slice(0, 3) === code.slice(0, 3)).pop();
  return before || code;
}

// 学校のデータの項目の値。区分（例：400〜600人未満）を値にする。実際の数値は row.edu に残る
function dataValues(row: EduRow): ItemValues {
  return Object.fromEntries(DATA_ITEMS.flatMap((item) => (item.data ? [[item.id, eduBin(item.data, row)]] : [])));
}

// 校則のある学校の一覧。値は DB から（schoolData.ts）
export const SCHOOLS: School[] = SCHOOL_DATA.map((row) => {
  const values: ItemValues = {};
  RULE_ITEMS.forEach((item) => {
    values[item.id] = row.values[item.id];
    if (!values[item.id]) throw new Error(`${row.fullName} の ${item.id} がありません`);
  });
  Object.assign(values, dataValues(row));
  // 全国の台帳（本校・分校）の値。分析の画面で、全国の学校と同じ帯に入れる
  const ledger = LEDGER_BY_CODE.get(row.code);
  LEDGER_ITEMS.forEach((item) => { values[item.id] = ledger ? ledger.values[item.id] : UNKNOWN; });
  return { ...row, city: mapCity(row.cityCode), values };
});
const SCHOOL_BY_ID = new Map(SCHOOLS.map((row) => [row.id, row]));

// 校則がまだ無い学校。学校のデータの項目だけ値を持つ（学校の画面は schoolPageById で作る）。どの県も同じ形で、県は pref で見分ける
export const DATA_ONLY_ROWS: DataSchool[] = DATA_ONLY.map((row) => ({ ...row, city: mapCity(row.cityCode), values: dataValues(row) }));

// その種類のデータがある県の、学校の呼び方（千葉県立高校と北海道立高校（全日制））。県が多いときは数で書く
export function coveredText(rows: { pref: number }[]): string {
  const codes = [...new Set(rows.map((row) => row.pref))].sort((a, b) => a - b);
  return codes.length > 3 ? `${codes.length}都道府県の公立高校` : codes.map((code) => `${prefInfo(code).name}立高校`).join("と") + "（全日制）";
}

// 学校の画面。校則のある学校はそのまま、ほかの学校は全国の台帳（と、あれば学校のデータ）から作る。
// id は台帳と同じ「n + 学校コード」。以前のリンクの「h + 学校コード」でも開ける
const SCHOOL_BY_CODE = new Map(SCHOOLS.map((row) => [row.code, row]));
const DATA_ONLY_BY_CODE = new Map(DATA_ONLY_ROWS.map((row) => [row.code, row]));
const PLAIN_CACHE = new Map<string, PlainSchool>();
export function schoolPageById(id: string): SchoolPage | null {
  if (!id) return null;
  const own = schoolById(id);
  if (own) return own;
  if (!/^[nh]/.test(id)) return null;
  const code = id.slice(1);
  const known = SCHOOL_BY_CODE.get(code) || PLAIN_CACHE.get(code);
  if (known) return known;
  const ledger = LEDGER_BY_CODE.get(code);
  const data = DATA_ONLY_BY_CODE.get(code);
  const base = ledger || data;
  if (!base) return null;
  const page: PlainSchool = {
    id: "n" + code,
    code,
    plain: true,
    pref: base.pref,
    city: base.city,
    name: (data && data.name) || base.name,
    fullName: (data && data.fullName) || base.name,
    ledger: ledger || null,
    data: data || null
  };
  PLAIN_CACHE.set(code, page);
  return page;
}

// ---- 数える範囲。pref は都道府県コード、0 は全国 ------------------------------------

export function prefName(pref: number): string {
  return pref ? GEO_PREFS[pref - 1][1] : "全国";
}

// 県内・道内・都内・府内
export function areaName(pref: number): string {
  return prefName(pref).slice(-1) + "内";
}

export function schoolsIn(pref: number): School[] {
  return pref ? SCHOOLS.filter((row) => row.pref === pref) : SCHOOLS;
}

// その項目を数えるときの学校。学校のデータの項目は、データを集めていない県の学校を入れない
export function schoolsFor(item: Item, pref: number): School[] {
  return isRule(item) ? schoolsIn(pref) : schoolsIn(pref).filter(hasEdu);
}

// 学校のデータを、同じ県の中で比べるときの学校（校則がまだ無い学校も入れる）
export function dataPeers(pref: number): (School | DataSchool)[] {
  return [...SCHOOLS, ...DATA_ONLY_ROWS].filter((row) => row.pref === pref && hasEdu(row));
}

// 校則のある県のコード（小さい順）
export const RULE_PREFS = [...new Set(SCHOOLS.map((row) => row.pref))].sort((a, b) => a - b);

// 千葉県は公開文書と照らし合わせた値。ほかの県は、人が確認する前の下書き
export const HAS_DRAFT = RULE_PREFS.some((pref) => pref !== ANA_CHIBA);

// 呼び名：都道府県名や「◯◯市立」を除いた名前（北海道札幌西高校 → 札幌西高校）
export function callName(row: { name: string }): string {
  return row.name.replace(/^(北海道|東京都|大阪府|京都府|.{2,3}県)立?/, "").replace(/^[^立]{1,6}?[市町村区]立/, "") || row.name;
}

export function isKnown(value: string): boolean {
  return value !== UNKNOWN && value !== NO_DATA;
}

// 改訂日：日付・年度、文書に書いていない、文書を確かめられない、を分ける
export function revisedText(row: Pick<School, "docRevised">): string {
  if (!row.docRevised) return UNKNOWN;
  return /^\d/.test(row.docRevised) ? row.docRevised : "記載なし";
}

// 並べた学校の値が違うか。確かめられない値は、違うとも同じとも数えない
export function differs(item: Item, rows: School[]): boolean {
  return new Set(rows.map((row) => row.values[item.id]).filter(isKnown)).size > 1;
}

// 校則の値は色みで分け、学校のデータの区分は、小さい方から濃くなる1色の濃淡にする（大小の順があるため）
export function segTone(value: string, index: number, item: Item): string {
  if (!isKnown(value)) return "seg-unknown";
  if (item.data && item.data.bins) {
    const last = item.data.bins.length;
    return `seg-q${Math.round((index / last) * 4)}`;
  }
  return value === "書いていない" ? "seg-none" : `seg-${index % 4}`;
}

export function itemById(id: string): Item | undefined {
  return ITEMS.find((item) => item.id === id);
}

export function schoolById(id: string): School | undefined {
  return SCHOOL_BY_ID.get(id);
}

// id の順のまま学校にする。無い学校の id は飛ばす
export function schoolsByIds(ids: string[]): School[] {
  return ids.map(schoolById).filter((row) => row !== undefined);
}

// 全角・半角と、大文字・小文字の違いをそろえる（「００１」でも「001」を探せる）
export function foldText(text: string): string {
  return text.normalize("NFKC").toLowerCase();
}

export function keywordHit(row: School, q: string): boolean {
  if (!q) return true;
  const words = foldText(q).split(/\s+/).filter(Boolean);
  const text = foldText(`${row.no} ${row.name} ${row.fullName} ${row.docTitle}`);
  return words.every((word) => text.includes(word));
}

// 県 → 校則一覧の番号 → 学校コードの順
export function bySchool(a: School, b: School): number {
  return a.pref - b.pref || a.no.localeCompare(b.no, "ja") || a.code.localeCompare(b.code);
}

// 市区町村の条件は、項目（ITEMS）ではなく学校の場所で見る。filters には city として、市区町村コードを入れる
export const CITY_FILTER = "city";
export interface SchoolCity {
  code: string;
  name: string;
  pref: number;
  count: number;
}
// 校則のある学校が1校でもある市区町村。地図に無い島の市町村は、学校のデータの市区町村名を使う
const MAP_CITY_NAMES = new Map(GEO_CITIES.map(([code, name]) => [code, name]));
export const SCHOOL_CITIES: SchoolCity[] = [...new Set(SCHOOLS.map((row) => row.city))]
  .map((code) => {
    const rows = SCHOOLS.filter((row) => row.city === code);
    return { code, name: MAP_CITY_NAMES.get(code) || rows[0].edu.A04 || "", pref: rows[0].pref, count: rows.length };
  })
  .filter((city) => city.code && city.name)
  .sort((a, b) => a.code.localeCompare(b.code));
const CITY_BY_CODE = new Map(SCHOOL_CITIES.map((city) => [city.code, city]));
export function cityName(code: string): string {
  return CITY_BY_CODE.get(code)?.name || "";
}
// その県の市区町村か。pref が 0（全国）なら、どの市区町村でもよい
export function cityIn(code: string, pref: number): boolean {
  const city = CITY_BY_CODE.get(code);
  return !!city && (!pref || city.pref === pref);
}

export function matchingSchools(filters: Filters, q = "", pref = 0): School[] {
  const tests = Object.entries(filters).map(([id, picked = []]) => {
    if (id === CITY_FILTER) return (row: School) => picked.includes(row.city);
    const item = itemById(id);
    return (row: School) => !!item && (isRule(item) || hasEdu(row)) && picked.includes(row.values[id]);
  });
  return schoolsIn(pref).filter((row) => keywordHit(row, q) && tests.every((test) => test(row))).sort(bySchool);
}

export function findGroups(list: Item[] = ITEMS): ItemGroup[] {
  const groups: ItemGroup[] = [];
  list.forEach((item) => {
    if (!groups.length || groups[groups.length - 1].name !== item.group) {
      groups.push({ name: item.group, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  });
  return groups;
}

// 千葉県の校則を最後に確認した日
export const CHECKED_ON = schoolsIn(ANA_CHIBA).reduce((last, row) => (row.checkedOn > last ? row.checkedOn : last), "");

export function pct(count: number, total: number): number {
  return total ? Math.round((count / total) * 100) : 0;
}

export function countOf(item: Item, value: string, pref = 0): number {
  return schoolsFor(item, pref).filter((row) => row.values[item.id] === value).length;
}

// 画面に出す学校名。「若松」だけだと地名に見えるので「高校」まで付ける
export function shortName(row: { name: string }): string {
  return row.name;
}

// 値の濃さ：決まりの強さで3段に分ける（良し悪しではない）。「書いていない」「確かめられない」は点線の枠
export const VALUE_TONES: Record<string, string> = {
  "あり": "strong", "求める": "strong", "禁止": "strong", "選べない": "strong",
  "一部": "mid", "一部可": "mid", "許可制": "mid", "届出制": "mid", "あいまい": "mid",
  "なし": "weak", "求めない": "weak", "自由": "weak", "選べる": "weak",
  "書いていない": "none", "確かめられない": "unknown"
};

export function differItems(rows: School[]): Item[] {
  return RULE_ITEMS.filter((item) => differs(item, rows));
}
