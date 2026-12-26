/* 校則の項目と学校の一覧。mock6 の script.js の、画面を描かない部分。
 * 探す・分析・分布・項目の画面は、校則と学校の基本情報を同じ「項目 × 値」で扱う。反応・根拠の場所・並べるの比較表は校則だけ */
import { SCHOOL_DATA } from "../data/schools.js";
import { NATIONAL_RULES } from "../data/rulesNational.js";
import { LEDGER, HOKKAIDO_DATA } from "../data/national.js";
import { GEO_CITIES } from "../data/cities.js";
import { GEO_PREFS } from "../data/geo.js";
import { DATA_ITEMS, EDU_OF_CODE, NO_DATA, eduBin } from "./edu.js";

export const LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html";
export const ANA_CHIBA = 12;

const STANDARD_HAIR = {
  source: "千葉県議会での県教委の答弁（2025年11月）",
  text: "2024年度の黒染め指導は54校で、校則に書いてあるのは12校です。地毛証明は53校・1,461人で、校則に書いてあるのは14校です。この画面の文書の集計とは、時点も調べ方も違います。"
};

// 校則の18項目。学校の基本情報（生徒数・入試など）は edu.js の DATA_ITEMS で、ITEMS にまとめる
export const RULE_ITEMS = [
  {
    id: "reason_stated",
    group: "見直しの手続き",
    label: "校則の理由・背景",
    values: ["あり", "一部", "書いていない"],
    hint: "ありは、ほとんどの校則に理由が書いてある場合です。"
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
    hint: "免許の取得、乗ること、通学のうち、いちばん強い校則です。"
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
export const UNKNOWN = "確かめられない";
RULE_ITEMS.forEach((item) => item.values.push(UNKNOWN));

export const ITEMS = RULE_ITEMS.concat(DATA_ITEMS);

export function isRule(item) {
  return !item.data;
}

// 全国の台帳（national.js）。校則・学校の基本情報が無い都道府県の学校も、検索・分析の地図・学校の画面で使う
export const LEDGER_ROWS = LEDGER.map(([code, pref, city, x, y, est, branch, name]) => ({ id: "n" + code, code, pref, city, x, y, name, est, isPublic: est === "公立", values: { branch } }));
export const LEDGER_BY_CODE = new Map(LEDGER_ROWS.map((row) => [row.code, row]));

// 校則のある学校。千葉は schools.js（build_schools.py が校則データから作る）、ほかの県は rulesNational.js（scripts/build-national-rules.py が作業表から作る）。
// draft は、人の確認がまだの AI の下書き。no（画面の No）は、どの県も「都道府県コード-3桁」にそろえる。千葉の3桁は、県の校則一覧の番号
const RECORDS = SCHOOL_DATA.map((row) => ({ ...row, no: `${ANA_CHIBA}-${row.no}`, pref: ANA_CHIBA, draft: false }))
  .concat(NATIONAL_RULES.map((row) => ({ ...row, short: row.short || row.name.replace(/高校$/, "") })));
function cityCodeByName(pref, name) {
  const found = GEO_CITIES.find(([code, label]) => Number(code.slice(0, 2)) === pref && name.endsWith(label));
  return found ? found[0] : "";
}
function byPlace(a, b) {
  return a.pref - b.pref || a.no.localeCompare(b.no, "ja");
}
// 千葉以外の学校の基本情報を足す。所在地は、校則のデータにある方を使う
const HOKKAIDO_EDU = new Map(HOKKAIDO_DATA.map((row) => [row.code, { ...row.edu, mixed: /定時制|通信制/.test(row.edu.A08) ? "B" : "" }]));
function withEdu(row) {
  const edu = row.pref === ANA_CHIBA ? null : EDU_OF_CODE.get(row.code) || HOKKAIDO_EDU.get(row.code);
  return edu ? { ...row, edu: { ...edu, A04: row.edu.A04 || edu.A04, A10: row.edu.A10 || edu.A10 } } : row;
}
export const SCHOOLS = RECORDS.sort(byPlace).map(withEdu).map((row) => {
  const values = {};
  RULE_ITEMS.forEach((item) => { values[item.id] = row.values[item.id] || UNKNOWN; });
  // 学校の基本情報は区分（例：400〜600人未満）を値にする。実際の数値は row.edu に残る
  DATA_ITEMS.forEach((item) => { values[item.id] = eduBin(item.data, row); });
  const ledger = LEDGER_BY_CODE.get(row.code);
  // 千葉以外の位置と市区町村は、全国の台帳にそろえる（政令市の区を市にまとめた地図の形とつなぐため）。
  // 台帳に市区町村が無い学校（新しい学校）は、所在地の市区町村名からたどる
  const place = row.pref !== ANA_CHIBA && ledger ? { city: ledger.city || cityCodeByName(row.pref, row.edu.A04), x: ledger.x, y: ledger.y } : {};
  return { ...row, ...place, docTitle: row.docTitle || "文書が見つからない", values };
});
// 校則を載せている都道府県
export const RULE_PREFS = [...new Set(SCHOOLS.map((row) => row.pref))]
  .map((code) => ({ code, name: GEO_PREFS[code - 1][1], count: SCHOOLS.filter((row) => row.pref === code).length }));
export const RULE_SCOPE = `${RULE_PREFS.length}県（${RULE_PREFS.map((pref) => pref.name.replace("県", "")).join("・")}）の県立高校（全日制）`;
const SCHOOL_BY_ID = new Map(SCHOOLS.map((row) => [row.id, row]));
const SCHOOL_BY_CODE = new Map(SCHOOLS.map((row) => [row.code, row]));

// 校則を載せていない学校のうち、学校の基本情報があるもの。学校の基本情報の項目だけ値を持つ（学校の画面は schoolPageById で作る）
const PLAIN_EDU_ROWS = HOKKAIDO_DATA.map((row) => ({ ...row, edu: { ...row.edu, mixed: /定時制|通信制/.test(row.edu.A08) ? "B" : "" } }))
  .concat([...EDU_OF_CODE].filter(([code]) => LEDGER_BY_CODE.has(code)).map(([code, edu]) => {
    const { pref, city, x, y, name } = LEDGER_BY_CODE.get(code);
    return { id: "h" + code, code, pref, city, x, y, name, fullName: name.replace(/高校/, "高等学校"), edu };
  }))
  .filter((row) => !SCHOOL_BY_CODE.has(row.code))
  .map((row) => {
    const values = {};
    DATA_ITEMS.forEach((item) => { values[item.id] = eduBin(item.data, row); });
    return { ...row, plain: true, values };
  });
// 学校の基本情報（生徒数・入試・進路）がある学校。分布・中央値・校数は、県の中だけで数える
export const EDU_ROWS = SCHOOLS.filter((row) => DATA_ITEMS.some((item) => row.values[item.id] !== NO_DATA)).concat(PLAIN_EDU_ROWS);
const EDU_BY_PREF = new Map();
EDU_ROWS.forEach((row) => EDU_BY_PREF.set(row.pref, (EDU_BY_PREF.get(row.pref) || []).concat(row)));
export function eduSchools(pref) {
  return EDU_BY_PREF.get(pref) || [];
}
// その項目の値がある県。itemId で調べる
const EDU_PREFS_OF = new Map(DATA_ITEMS.map((item) => [item.id, [...EDU_BY_PREF.keys()].sort((a, b) => a - b)
  .filter((pref) => eduSchools(pref).some((row) => row.values[item.id] !== NO_DATA))]));
export function eduPrefsOf(itemId) {
  return EDU_PREFS_OF.get(itemId) || [];
}
// 「県内」「都内」など
export function insideName(pref) {
  return { 1: "道内", 13: "都内", 26: "府内", 27: "府内" }[pref] || "県内";
}
export function itemSchools(item, pref = ANA_CHIBA) {
  return item.data ? eduSchools(pref) : SCHOOLS;
}
export { PLAIN_EDU_ROWS };

// 学校の画面。校則のある学校はそのまま、ほかの学校は全国の台帳と、あれば学校の基本情報から作る。
// id は台帳と同じ「n + 学校コード」。学校の基本情報の行の「h + 学校コード」でも開ける
const EDU_BY_CODE = new Map(PLAIN_EDU_ROWS.map((row) => [row.code, row]));
const PLAIN_CACHE = new Map();
export function schoolPageById(id) {
  if (!id) return null;
  const own = schoolById(id);
  if (own) return own;
  if (!/^[nh]/.test(id)) return null;
  const code = id.slice(1);
  if (SCHOOL_BY_CODE.has(code)) return SCHOOL_BY_CODE.get(code);
  if (PLAIN_CACHE.has(code)) return PLAIN_CACHE.get(code);
  const ledger = LEDGER_BY_CODE.get(code);
  const data = EDU_BY_CODE.get(code);
  if (!ledger && !data) return null;
  const base = ledger || data;
  const page = {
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

export function isKnown(value) {
  return value !== UNKNOWN && value !== NO_DATA;
}

// 改訂日：日付・年度、文書に書いていない、文書を確かめられない、を分ける
export function revisedText(row) {
  if (!row.docRevised) return UNKNOWN;
  return /^\d/.test(row.docRevised) ? row.docRevised : "記載なし";
}

// 並べた学校の値が違うか。確かめられない値は、違うとも同じとも数えない
export function differs(item, rows) {
  return new Set(rows.map((row) => row.values[item.id]).filter(isKnown)).size > 1;
}

// 校則の値は色みで分け、学校の基本情報の区分は、小さい方から濃くなる1色の濃淡にする（大小の順があるため）
export function segTone(value, index, item) {
  if (!isKnown(value)) return "seg-unknown";
  if (item && item.data && item.data.bins) {
    const last = item.data.bins.length;
    return `seg-q${Math.round((index / last) * 4)}`;
  }
  return value === "書いていない" ? "seg-none" : `seg-${index % 4}`;
}

export function itemById(id) {
  return ITEMS.find((item) => item.id === id);
}

export function schoolById(id) {
  return SCHOOL_BY_ID.get(id);
}

// 全角・半角と、大文字・小文字の違いをそろえる（「００１」でも「001」を探せる）
export function foldText(text) {
  return text.normalize("NFKC").toLowerCase();
}

export function keywordHit(row, q) {
  if (!q) return true;
  const words = foldText(q).split(/\s+/).filter(Boolean);
  const text = foldText(`${row.no} ${row.name} ${row.fullName} ${row.docTitle}`);
  // 3桁までの数は、番号の「-」のうしろで探す（「11」で、埼玉県の学校が全部出ないように）
  const tail = row.no.slice(row.no.indexOf("-") + 1);
  return words.every((word) => (/^\d{1,3}$/.test(word) ? tail.includes(word) : text.includes(word)));
}

// 市区町村の条件は、項目（ITEMS）ではなく学校の場所で見る。filters には city として、市区町村コードを入れる
export const CITY_FILTER = "city";
export const SCHOOL_CITIES = GEO_CITIES
  .map(([code, name]) => ({ code, name, count: SCHOOLS.filter((row) => row.city === code).length }))
  .filter((city) => city.count)
  .sort((a, b) => a.code.localeCompare(b.code));
const CITY_NAMES = new Map(SCHOOL_CITIES.map((city) => [city.code, city.name]));
export function cityName(code) {
  return CITY_NAMES.get(code) || "";
}

export function matchingSchools(filters, q = "") {
  const ids = Object.keys(filters);
  return SCHOOLS.filter((row) => keywordHit(row, q) && ids.every((id) => filters[id].includes(id === CITY_FILTER ? row.city : id === PREF_FILTER ? String(row.pref) : row.values[id])));
}

// 検索の対象：全国の台帳のすべての高校（国立・私立も含む）。校則を集める対象は公立だけなので、国立・私立は est で分かるようにする。
// 校則のある学校を先に、ほかは学校コードの順に並べる（画面では都道府県ごとに分ける）。
// 校則の無い学校（plain）は校則の値を持たないので、校則の条件を付けると外れる（「確かめられない」にも入れない）
export const PREF_FILTER = "pref";
export const REGION_FILTER = "region";
export const REGIONS = [
  { name: "北海道", prefs: [1] },
  { name: "東北", prefs: [2, 3, 4, 5, 6, 7] },
  { name: "関東", prefs: [8, 9, 10, 11, 12, 13, 14] },
  { name: "中部", prefs: [15, 16, 17, 18, 19, 20, 21, 22, 23] },
  { name: "近畿", prefs: [24, 25, 26, 27, 28, 29, 30] },
  { name: "中国", prefs: [31, 32, 33, 34, 35] },
  { name: "四国", prefs: [36, 37, 38, 39] },
  { name: "九州・沖縄", prefs: [40, 41, 42, 43, 44, 45, 46, 47] }
];
export function regionOf(pref) {
  return REGIONS.find((region) => region.prefs.includes(Number(pref))).name;
}
export const FIND_ROWS = SCHOOLS.concat(
  LEDGER_ROWS.filter((row) => !SCHOOL_BY_CODE.has(row.code))
    .map((row) => {
      const data = EDU_BY_CODE.get(row.code);
      return {
        id: row.id, code: row.code, plain: true, est: row.est, pref: row.pref, city: row.city, no: "", docTitle: "",
        name: row.name, fullName: row.name.replace(/高校/, "高等学校"),
        edu: data ? data.edu : null, values: data ? data.values : {}
      };
    })
    .sort((a, b) => a.pref - b.pref || a.code.localeCompare(b.code))
);
const countBy = (key) => FIND_ROWS.reduce((map, row) => map.set(row[key], (map.get(row[key]) || 0) + 1), new Map());
const PREF_COUNTS = countBy("pref");
const CITY_COUNTS = countBy("city");
export const FIND_PREFS = GEO_PREFS.map((row, index) => ({ code: String(index + 1), name: row[1], count: PREF_COUNTS.get(index + 1) || 0 }));
const FIND_CITIES = GEO_CITIES
  .map(([code, name]) => ({ code, name, pref: String(Number(code.slice(0, 2))), count: CITY_COUNTS.get(code) || 0 }))
  .filter((city) => city.count)
  .sort((a, b) => a.code.localeCompare(b.code));
const FIND_CITY_BY_CODE = new Map(FIND_CITIES.map((city) => [city.code, city]));

export function findCitiesOf(prefs) {
  return FIND_CITIES.filter((city) => prefs.includes(city.pref));
}
export function findCity(code) {
  return FIND_CITY_BY_CODE.get(code);
}
export function findPrefName(code) {
  const pref = FIND_PREFS[Number(code) - 1];
  return pref ? pref.name : "";
}

export function findSchoolRows(filters, q = "") {
  const ids = Object.keys(filters);
  const valueOf = (row, id) => (id === REGION_FILTER ? regionOf(row.pref) : id === PREF_FILTER ? String(row.pref) : id === CITY_FILTER ? row.city : row.values[id]);
  return FIND_ROWS.filter((row) => ids.every((id) => filters[id].includes(valueOf(row, id))) && keywordHit(row, q));
}

export function findGroups(list = ITEMS) {
  const groups = [];
  list.forEach((item) => {
    if (!groups.length || groups[groups.length - 1].name !== item.group) {
      groups.push({ name: item.group, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  });
  return groups;
}

export const CHECKED_ON = SCHOOLS.reduce((last, row) => (row.checkedOn > last ? row.checkedOn : last), "");

export function pct(count, total) {
  return total ? Math.round((count / total) * 100) : 0;
}

export function countOf(itemId, value) {
  return SCHOOLS.filter((row) => row.values[itemId] === value).length;
}

// 画面に出す学校名。「若松」だけだと地名に見えるので「高校」まで付ける
export function shortName(row) {
  return row.name;
}

// 値の濃さ：校則の強さで3段に分ける（良し悪しではない）。「書いていない」「確かめられない」は点線の枠
export const VALUE_TONES = {
  "あり": "strong", "求める": "strong", "禁止": "strong", "選べない": "strong",
  "一部": "mid", "一部可": "mid", "許可制": "mid", "届出制": "mid", "あいまい": "mid",
  "なし": "weak", "求めない": "weak", "自由": "weak", "選べる": "weak",
  "書いていない": "none", "確かめられない": "unknown"
};

export function differItems(rows) {
  return RULE_ITEMS.filter((item) => differs(item, rows));
}
