/* 右下のチャットの答え。質問は外へ送らず、この画面にあるデータ（ITEMS・SCHOOLS）から答える。
 * 根拠の場所だけは、その学校の分を DB から取る（送るのは学校の id だけ）。
 * 答えるのは、項目の分布、学校の値と根拠の場所、画面の使い方だけ。校則の良し悪し、順位、おすすめは答えない。
 * 学校のデータ（生徒数・倍率・進路など）も、区分ごとの学校数と、学校ごとの値で答える。数値の大きい順の一覧は出さない。 */
import { DATA_ITEMS, eduHas, eduHint, eduMarks, eduOtherCourse, eduSource, eduText, hasEdu } from "./edu.ts";
import { GEO_CITIES } from "../data/cities.ts";
import { GEO_PREFS, anaLedgerRows, anaPath, anaValues } from "./analysis.ts";
import {
  ANA_CHIBA, CHECKED_ON, CITY_FILTER, HAS_DRAFT, ITEMS, LIST_URL, RULE_ITEMS, RULE_PREFS, SCHOOLS, SCHOOL_CITIES, callName, cityName, coveredText, dataPeers,
  isKnown, isRule, matchingSchools, prefName, schoolsIn, shortName
} from "./model.ts";
import { comparePath, distPath, findPath } from "./route.ts";
import { NO_DOC } from "./ruleValues.ts";
import { loadSchoolDetail } from "./useSchoolDetails.ts";
import type { EduItem, Filters, Item, ItemValues, School } from "../types.ts";

const RULE_DATA_VERSION = "v1.1"; // DB の school_rules の版（analysis/dataset/chiba-kousoku-data）

export interface ChatLink {
  label: string;
  href: string;
  external?: boolean;
}
export interface ChatAnswer {
  lines: string[];
  links: ChatLink[];
}
// 質問の中で見つけた項目と、その言葉の始まりと終わり
interface ItemHit {
  item: Item;
  at: number;
  end: number;
}
// 項目と、その項目について読んだ値
interface ItemRead {
  item: Item;
  part: string;
  values: string[];
}

// 答えの範囲。pref が 0 なら全国。cities があれば、その市区町村だけ
interface Scope {
  pref: number;
  cities: string[];
}

export const QUICK = [
  "何ができるサイト？",
  "地毛証明の分布",
  "スマホが禁止の学校",
  "倍率の分布",
  "学校を並べるには",
  "「書いていない」とは"
];

// 項目ごとの言いかえ。ラベルそのものに加えて、ここにある言葉でも項目を見つける
const ALIASES: Record<string, string[]> = {
  reason_stated: ["理由", "背景"],
  revision_procedure: ["見直す手続き", "見直しの手続き", "改正", "変える手続き"],
  student_voice: ["生徒が関わる", "生徒会", "生徒の意見", "生徒参加"],
  penalty_stated: ["違反", "罰", "処分", "指導・措置", "ペナルティ"],
  jige_shomei: ["地毛"],
  hair_dye: ["染髪", "髪を染め", "茶髪", "脱色", "パーマ", "カラー"],
  black_dye: ["黒染め", "黒く染め", "染め直"],
  hairstyle: ["髪型", "ツーブロック", "髪の長さ"],
  underwear_color: ["下着"],
  socks_shoes: ["靴下", "靴", "ソックス"],
  cold_wear: ["防寒", "コート", "マフラー", "カーディガン"],
  uniform_choice: ["制服", "スラックス", "スカート", "性別"],
  makeup: ["化粧", "メイク", "リップ"],
  accessories: ["ピアス", "アクセサリー", "ネックレス", "指輪"],
  smartphone: ["スマホ", "スマートフォン", "携帯", "ケータイ"],
  part_time_job: ["アルバイト", "バイト"],
  motorbike: ["バイク", "原付", "二輪", "免許"],
  club_required: ["部活動の全員", "全員加入", "部活に入らなければ"],
  // 学校のデータ（edu.ts）
  A14: ["学区", "通学区域"],
  A08: ["課程", "定時制"],
  C05: ["ssh", "スーパーサイエンス"],
  C06: ["重点校", "進学指導重点"],
  B01: ["生徒数", "生徒の数", "何人"],
  B04: ["女子の割合", "女子生徒", "男女比", "男女の割合"],
  B08: ["教員1人", "先生1人", "教員一人", "先生一人"],
  C02: ["募集人員", "募集人数", "定員"],
  C04: ["倍率", "競争率"],
  D03: ["大学進学", "進学率", "大学に"],
  D05: ["専修学校", "専門学校"],
  D06: ["就職"],
  D08: ["加入率", "部活の加入", "部活動の加入", "部活"]
};

// ---- 質問を読む（純関数） --------------------------------------------------

export function norm(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "").replace(/ヶ/g, "ケ");
}

function findItems(q: string): ItemHit[] {
  const hits: ItemHit[] = [];
  ITEMS.forEach((item) => {
    const words = [item.label].concat(ALIASES[item.id] || []);
    // 当たった言葉のうち、いちばん前の始まりと、いちばん後ろの終わり（値は、項目の言葉のあとから探す）
    let at = -1;
    let end = -1;
    words.forEach((word) => {
      const from = q.indexOf(norm(word));
      if (from < 0) return;
      if (at < 0 || from < at) at = from;
      end = Math.max(end, from + norm(word).length);
    });
    if (at >= 0) hits.push({ item, at, end });
  });
  // 「黒染め」は「染め」も含むので、より長く当たった項目を残すため、黒く染め直す指導を優先する
  if (hits.some((h) => h.item.id === "black_dye")) {
    const rest = hits.filter((h) => h.item.id !== "hair_dye" || /染髪|茶髪|脱色|パーマ|カラー/.test(q));
    return rest.sort((a, b) => a.at - b.at);
  }
  return hits.sort((a, b) => a.at - b.at);
}

// 質問の中の場所：都道府県と市区町村。見つけた言葉は rest から消し、学校名と取り違えないようにする。
// 「船橋市」「船橋の学校」「船橋でスマホ禁止の学校」は市、「船橋高校」「船橋のスマホ」は学校名として読む。千葉も同じで、「千葉の学校」は県のこと
const PREFS = GEO_PREFS.map(([code, name]) => ({ code, name, base: name.replace(/[都府県]$/, "") }));
interface CityWord {
  code: string;
  pref: number;
  // 質問の中の書き方と、「市」などを除いた形
  name: string;
  base: string;
}
const CITY_LABELS = new Map([...GEO_CITIES.map(([code, name]): [string, string] => [code, name]), ...SCHOOL_CITIES.map((city): [string, string] => [city.code, city.name])]);
// 長い名前から見る（「大津市」を「津市」に取り違えない）
const CITY_WORDS: CityWord[] = [...CITY_LABELS]
  .map(([code, name]) => ({ code, pref: Number(code.slice(0, 2)), name: norm(name), base: norm(name).slice(0, -1) }))
  .sort((a, b) => b.name.length - a.name.length);
const PREF_BASES = PREFS.map((pref) => pref.base);
// 「市」を付けずに書いても市区町村と読むもの。ほかの言葉と重なりやすい短い名前は、千葉県の柏・旭だけ
const CITY_BASES = CITY_WORDS.filter((city) => RULE_PREFS.includes(city.pref) && !PREF_BASES.includes(city.base)
  && (city.pref === ANA_CHIBA ? city.base.length > 1 || city.base === "柏" || city.base === "旭" : city.base.length > 1 && city.name.endsWith("市")));
const BASE_WORDS = [...new Set(CITY_BASES.map((city) => city.base))].sort((a, b) => b.length - a.length);
const LISTING = "(?=(?:の|で|に|にある|内の)[^、。]*(?:学校|高校|校則))";
const BASE_RUN = new RegExp(`(?:(?:${BASE_WORDS.join("|")})(?:と|や|、|,|・)?)+${LISTING}`);
// 言葉としても使うので、後ろの形を見る県名（「大分ちがう」「三重に」）
const WORDY_PREFS = [24, 44];

// 呼び名ごとの学校。長い名前から見る。2校以上の組は、同じ名前の学校が複数ある
const nameOf = (row: School) => norm(callName(row)).replace(/高校$/, "");
const SCHOOL_NAMES = [...SCHOOLS.reduce((map, row) => map.set(nameOf(row), (map.get(nameOf(row)) || []).concat(row)), new Map<string, School[]>())]
  .sort(([a], [b]) => b.length - a.length);
// 場所の言葉を含む学校名（「柏の葉」「札幌西」など）。市区町村名・県名そのものの学校名は除く
const PLACE_LIKE = SCHOOL_NAMES.map(([name]) => name).filter((name) => name.length > 2 && !BASE_WORDS.includes(name) && !PREF_BASES.includes(name));

function findPlaces(q: string): { prefs: number[]; cities: string[]; rest: string } {
  let rest = q;
  const prefs: number[] = [];
  const cities: string[] = [];
  const named = PREFS.filter((pref) => q.includes(pref.name)).map((pref) => pref.code);
  const addPref = (code: number) => { if (!prefs.includes(code)) prefs.push(code); };
  const takePref = (pattern: string, code: number) => {
    const found = new RegExp(pattern, "g");
    if (!found.test(rest)) return;
    rest = rest.replace(new RegExp(pattern, "g"), "　");
    addPref(code);
  };
  // 同じ名前の市区町村は、質問にある県のものだけにする。校則の無い県の市区町村（「横浜市」など）は、その県のこととして読む
  const addCities = (same: CityWord[]) => {
    const near = same.filter((city) => named.includes(city.pref));
    const list = near.length ? near : same;
    const own = list.filter((city) => RULE_PREFS.includes(city.pref));
    if (own.length) own.forEach((city) => { if (!cities.includes(city.code)) cities.push(city.code); });
    else addPref(list[0].pref);
  };
  // 市区町村は、県名より先に見る（「千葉市」を千葉県に、「山形市」を山形県だけに取り違えない）。
  // 区は、市が無いときだけ見る（「千葉市中央区」を東京都の中央区と取り違えない）
  const takeCities = (list: CityWord[]) => list.forEach((city) => {
    if (!rest.includes(city.name) || (city.name.length < 3 && city.pref !== ANA_CHIBA)) return;
    rest = rest.split(city.name).join("　");
    addCities(list.filter((other) => other.name === city.name));
  });
  takeCities(CITY_WORDS.filter((city) => !city.name.endsWith("区")));
  if (!cities.length) takeCities(CITY_WORDS.filter((city) => city.name.endsWith("区")));
  // 場所の言葉を含む学校名は、場所として読まない
  const hidden: string[] = [];
  PLACE_LIKE.forEach((name) => {
    if (!rest.includes(name)) return;
    hidden.push(name);
    rest = rest.split(name).join(`<${hidden.length - 1}>`);
  });
  // 「船橋と市川の学校」のように並べた場所も、まとめて読む
  const run = rest.match(BASE_RUN);
  if (run) {
    let words = run[0];
    BASE_WORDS.forEach((base) => {
      if (!words.includes(base)) return;
      words = words.split(base).join("　");
      rest = rest.split(base).join("　");
      addCities(CITY_BASES.filter((city) => city.base === base));
    });
  }
  // 東京都は「京都」を含むので、東京を先に見る。「福岡高校」のように高校が続くときは、学校名として読む
  PREFS.slice().sort((a, b) => Number(b.code === 13) - Number(a.code === 13)).forEach((pref) => {
    takePref(pref.name, pref.code);
    takePref(pref.base + (pref.code === ANA_CHIBA || WORDY_PREFS.includes(pref.code) ? LISTING : "(?!高校|高等学校)"), pref.code);
  });
  // 「千葉と東京のスマホ」のように、ほかの県と並べた千葉は、千葉高校ではなく県のこと
  if (prefs.some((pref) => pref !== ANA_CHIBA)) takePref("千葉(?!高校|高等学校)", ANA_CHIBA);
  rest = rest.replace(/<(\d+)>/g, (_all, index) => hidden[Number(index)]);
  return { prefs, cities, rest };
}

// 質問の中の学校番号。「加入率が100以上」「定員が120」のような数を番号と取り違えないよう、次の形だけを番号と読む：
// 0で始まる3桁（001）、「No.」「学校番号」付き、質問の先頭の番号とその並び（「100のスマホ」「026と100を比べて」）
const NO_HEAD = /^(?:no\.?)?\d{3}(?:[と、,・や](?:no\.?)?\d{3})*(?=$|の(?!学校|高校)|を)/;
function schoolNos(q: string): string[] {
  const head = q.match(NO_HEAD);
  return [
    ...[...q.matchAll(/(?:^|[^\d.])(0\d{2})(?![\d.%人校倍年月])/g)].map((m) => m[1]),
    ...[...q.matchAll(/(?:no\.?|学校番号)(\d{3})(?!\d)/g)].map((m) => m[1]),
    ...((head && head[0].match(/\d{3}/g)) || [])
  ];
}

interface SchoolHit {
  rows: School[];
  at: number;
}

// 正式な名前（「東京都立◯◯高校」「北海道札幌西高校」）。場所の言葉を含むので、場所より先に見る
const FORMAL_NAMES = SCHOOLS.flatMap((row) => [...new Set([norm(row.fullName), norm(row.fullName).replace("高等学校", "高校"), norm(row.name)])]
  .filter((name) => name !== norm(callName(row)) && name !== nameOf(row) + "高等学校").map((name): [string, School] => [name, row]))
  .sort(([a], [b]) => b.length - a.length);
function takeFormal(q: string): { hits: SchoolHit[]; rest: string } {
  let rest = q;
  const hits: SchoolHit[] = [];
  FORMAL_NAMES.forEach(([name, row]) => {
    const at = rest.indexOf(name);
    if (at < 0) return;
    rest = rest.split(name).join("　".repeat(name.length));
    if (!hits.some((hit) => hit.rows[0] === row)) hits.push({ rows: [row], at });
  });
  return { hits, rest };
}

// 長い名前から見る（「市川東」を「市川」に、「柏の葉」を「柏」に取り違えない）。県が分かっていれば、その県の学校だけを見る。
// 1文字の学校名は「柏高校」「柏のスマホ」の形だけ拾う。千葉県以外は学校が多く、ふつうの言葉と重なりやすいので、2文字以上でも後ろの形を見る。
// 質問に出てきた順に返す。2校以上の組は、同じ名前の学校が複数ある
function findSchools(q: string, places: string, prefs: number[]): SchoolHit[] {
  let rest = places;
  const inPref = (row: School) => !prefs.length || prefs.includes(row.pref);
  const nos = schoolNos(q);
  const hits: SchoolHit[] = SCHOOLS.filter((row) => row.no && inPref(row) && (nos.includes(row.no) || (/^\D/.test(row.no) && q.includes(norm(row.no)))))
    .map((row) => ({ rows: [row], at: q.indexOf(norm(row.no)) }));
  SCHOOL_NAMES.forEach(([name, all]) => {
    if (!name || !rest.includes(name)) return;
    const rows = all.filter(inPref);
    if (!rows.length) return;
    const strict = new RegExp(`${name.length > 1 ? "" : "(^|[^一-龠]|立)"}${name}(高校|高等学校|の|は|と|、|・|$)`).test(rest);
    const found = strict ? rows : name.length > 1 ? rows.filter((row) => row.pref === ANA_CHIBA) : [];
    if (!found.length) return;
    const at = rest.indexOf(name);
    rest = rest.split(name).join("　".repeat(name.length));
    if (!hits.some((hit) => found.includes(hit.rows[0]))) hits.push({ rows: found, at });
  });
  return hits;
}

const NEGATION = "(?:(?:では|じゃ|で|が|は|の|も|されて|して|に(?:なって|されて|して))?(?:い|あり)?(?:ない|なく|なかった|ません)|以外)";
function findValues(item: Item, q: string): string[] {
  // 長い値から見る（「一部可」と「一部」、「求めない」と「求める」を取り違えない）
  // 「禁止ではない」「禁止以外」のように打ち消した値は、当たりにしない（逆の答えになるため、値ごとの学校数を答える）
  let rest = q;
  const found = item.values.slice().sort((a, b) => b.length - a.length).filter((value) => {
    const word = norm(value);
    rest = rest.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + NEGATION, "g"), "　");
    if (!rest.includes(word)) return false;
    rest = rest.split(word).join("　");
    return true;
  });
  return item.values.filter((value) => found.includes(value));
}

// 項目ごとの値を読む。値は、その項目の言葉から次の項目の言葉までの間で探す（「スマホが禁止でバイトが許可制」）。
// 「スマホとバイトが禁止」のように並べた項目は、後ろの項目の値を使う。項目が1つなら、質問の全体で探す（「禁止のスマホ」）
function readItems(hits: ItemHit[], q: string): ItemRead[] {
  const list = hits.map(({ item, end }, index) => {
    const next = hits[index + 1];
    const part = hits.length === 1 ? q : q.slice(end, next ? Math.max(end, next.at) : q.length);
    return { item, part, values: findValues(item, part) };
  });
  for (let i = list.length - 2; i >= 0; i -= 1) {
    if (/^(と|や|も|、|,|・|と、|や、)?$/.test(list[i].part)) {
      list[i].values = list[i].item.values.filter((value) => list[i + 1].values.includes(value));
    }
  }
  return list;
}

function itemPath(item: Item, pref: number, openValue = ""): string {
  return `#/${distPath(item.id, { pref, openValue })}`;
}

function cityFilter(cities: string[]): Filters {
  return cities.length ? { [CITY_FILTER]: cities } : {};
}

// 分布の画面の範囲：市区町村で聞かれたら、その県
function scopePref({ pref, cities }: Scope): number {
  const prefs = [...new Set(cities.map((code) => Number(code.slice(0, 2))))];
  return pref || (prefs.length === 1 ? prefs[0] : 0);
}

function placeName({ pref, cities }: Scope): string {
  return cities.length ? cities.map(cityLabel).join("・") : prefName(pref);
}

// 答えの対象の言い方：「千葉県の121校」「船橋市の8校」
function scopeText(scope: Scope, rows: School[]): string {
  return `${placeName(scope)}の${rows.length}校`;
}

// 同じ名前の市区町村が2つ以上の県にあれば、県名を付ける
function cityLabel(code: string): string {
  const name = CITY_LABELS.get(code) || "";
  const same = CITY_WORDS.filter((city) => city.name === norm(name) && RULE_PREFS.includes(city.pref));
  return same.length > 1 ? prefName(Number(code.slice(0, 2))) + name : name;
}

// その項目を数える学校。学校のデータの項目は、データを集めていない学校を入れない
function countable(item: Item, rows: School[]): School[] {
  return isRule(item) ? rows : rows.filter(hasEdu);
}

function schoolList(rows: School[]): string {
  const names = rows.slice(0, 10).map(shortName).join("、");
  return rows.length > 10 ? `${names} ほか${rows.length - 10}校` : names;
}

function shares(item: Item, rows: { values: ItemValues }[]): string {
  return anaValues(item, rows)
    .map((value) => ({ value, count: rows.filter((row) => row.values[item.id] === value).length }))
    .filter((part) => part.count > 0)
    .map((part) => `${part.value} ${part.count}校`)
    .join("・");
}

// 項目についての答え。値がある項目は条件としてすべて満たす学校を、値がない項目は、その学校の中での値ごとの学校数を答える
function answerItems(list: ItemRead[], scope: Scope): ChatAnswer {
  const { pref, cities } = scope;
  const all = matchingSchools(cityFilter(cities), "", pref);
  if (!all.length) return answerCities(cities);
  const conds = list.filter((entry) => entry.values.length);
  const open = list.filter((entry) => !entry.values.length).map((entry) => entry.item);
  const filters: Filters = { ...cityFilter(cities), ...Object.fromEntries(conds.map((entry) => [entry.item.id, entry.values])) };
  const base = conds.reduce((rows, { item }) => countable(item, rows), all);
  const rows = matchingSchools(filters, "", pref);
  const lines: string[] = [];
  if (conds.length) {
    const text = conds.map(({ item, values }) => `「${item.label}」が${values.map((value) => `「${value}」`).join("か")}`).join("で、");
    if (!base.length) lines.push(...conds.filter(({ item }) => item.data).map(({ item }) => `${placeName(scope)}の「${item.label}」は、まだ集めていません。`));
    else lines.push(rows.length
      ? `${text}の学校は、${scopeText(scope, base)}のうち${rows.length}校です（${schoolList(rows)}）。`
      : `${text}の学校は、${scopeText(scope, base)}の中にはありません。`);
  }
  const shown = rows.length ? open.slice(0, 4) : [];
  shown.forEach((item) => {
    const own = countable(item, rows);
    if (!own.length) lines.push(`${conds.length ? `その${rows.length}校` : placeName(scope)}の「${item.label}」は、まだ集めていません。`);
    else if (item.data && !own.some((row) => isKnown(row.values[item.id]))) lines.push(`${conds.length ? `その${own.length}校` : scopeText(scope, own)}の「${item.label}」は、元の資料に値がありません。`);
    else lines.push(`「${item.label}」は、${conds.length ? `その${own.length}校` : scopeText(scope, own)}のうち、${shares(item, own)}です。`);
  });
  if (rows.length && open.length > shown.length) lines.push(`ほかに「${open.slice(4).map((item) => item.label).join("」「")}」も見つかりました。分けて聞くと、分布を答えます。`);
  const hasData = open.some((item) => item.data && countable(item, rows).some((row) => isKnown(row.values[item.id])));
  if (!conds.length && open.length === 1 && (hasData || isRule(open[0]))) lines.push(open[0].data ? eduHint(open[0].data, all) : open[0].hint);
  if (hasData) lines.push("数値の大きい順の一覧や順位は出していません。分布の画面で、1校ずつの位置を見られます。");
  if (lines.some((line) => line.includes("書いていない"))) {
    lines.push("「書いていない」は、自由という意味ではありません。文書に書かれていない、という値です。");
  }
  const standard = !conds.length && open.length === 1 && (scopePref(scope) === ANA_CHIBA || !HAS_DRAFT) ? open[0].standard : undefined;
  if (standard) lines.push(`外の基準：${standard.text}（${standard.source}）`);
  return {
    lines,
    links: [
      (conds.length || cities.length) && rows.length ? { label: "この条件で探す", href: `#/${findPath(filters, { pref })}` } : null,
      ...list.slice(0, 4).map(({ item }) => ({ label: `「${item.label}」の分布を見る`, href: itemPath(item, scopePref(scope)) }))
    ].filter((link) => link !== null)
  };
}

// 県を2つ以上聞かれたとき：県ごとに答える（混ぜて数えない）
const PREF_MAX = 3;
function answerItemsByPref(list: ItemRead[], prefs: number[]): ChatAnswer {
  const answers = prefs.slice(0, PREF_MAX).map((pref) => ({ pref, ...answerItems(list, { pref, cities: [] }) }));
  const lines = [...new Set(answers.flatMap((one) => one.lines))];
  if (prefs.length > PREF_MAX) lines.push(`${prefs.slice(PREF_MAX).map(prefName).join("・")}は、分けて聞いてください。`);
  return { lines, links: answers.flatMap((one) => one.links.map((link) => ({ ...link, label: `${prefName(one.pref)}：${link.label}` }))) };
}

// 市区町村だけを聞かれたとき：その市区町村の学校を挙げる
const CITY_LIST_MAX = 20;
function answerCities(cities: string[]): ChatAnswer {
  const lines = cities.map((code) => {
    const rows = matchingSchools(cityFilter([code]));
    return rows.length
      ? `${cityLabel(code)}の学校は、このデータに${rows.length}校あります（${rows.length > CITY_LIST_MAX ? schoolList(rows) : rows.map(shortName).join("、")}）。`
      : `${cityLabel(code)}には、このデータに入っている学校はありません。`;
  });
  const known = cities.filter(cityName);
  return {
    lines,
    links: [known.length
      ? { label: "この市区町村の学校を見る", href: `#/${findPath(cityFilter(known))}` }
      : { label: "条件で探す", href: "#/find" }]
  };
}

// 校則のある県だけを聞かれたとき（「千葉の学校」）
function answerPrefOnly(prefs: number[]): ChatAnswer {
  const lines = prefs.map((pref) => `このデータに入っている${prefName(pref)}の学校は、${schoolsIn(pref).length}校です。`);
  lines.push("項目名や市区町村名といっしょに聞くと、当てはまる学校を答えます（例：「船橋市の学校」「スマホが禁止の学校」）。");
  return {
    lines,
    links: prefs.slice(0, 4).map((pref) => ({ label: `${prefName(pref)}の学校を探す`, href: `#/${findPath({}, { pref })}` })).concat({ label: "項目の一覧を見る", href: "#/items" })
  };
}

// 校則がまだ無い都道府県：ほかの県の数で答えない。学校のデータだけある県は、その項目の学校数を答える
function answerNoRules(prefs: number[], list: ItemRead[]): ChatAnswer {
  const items = list.map((entry) => entry.item).slice(0, 4);
  const lines: string[] = [];
  const dataPrefs = new Set<number>();
  prefs.forEach((pref) => {
    const peers = dataPeers(pref);
    if (!items.length) lines.push(`${prefName(pref)}の校則は、まだ集めていません。`);
    items.forEach((item) => {
      if (isRule(item) || !peers.length) lines.push(`${prefName(pref)}の「${item.label}」は、まだ集めていません。`);
      else if (!peers.some((row) => isKnown(row.values[item.id]))) lines.push(`${prefName(pref)}の「${item.label}」は、元の資料に値がありません。`);
      else {
        dataPrefs.add(pref);
        lines.push(`「${item.label}」は、${prefName(pref)}の${peers.length}校のうち、${shares(item, peers)}です。県によって時点と数え方が違います。`);
      }
    });
  });
  if (!items.length || items.some(isRule)) lines.push(`校則の値があるのは、${coveredText(SCHOOLS)}${SCHOOLS.length}校だけです。`);
  lines.push(`全国の台帳にある高校の数は、${prefs.map((pref) => `${prefName(pref)}が${anaLedgerRows(pref).length.toLocaleString("ja-JP")}校`).join("、")}です（国立・公立・私立の合計）。`);
  return {
    lines,
    links: prefs.slice(0, 4).map((pref) => ({
      label: `${prefName(pref)}を分析の地図で見る`,
      href: `#/${anaPath({ pref, area: "", city: "", schoolId: "", fam: dataPrefs.has(pref) ? "data" : "ledger", group: "", on: null })}`
    })).concat(items.length ? { label: `全国の「${items[0].label}」の分布を見る`, href: itemPath(items[0], 0) } : [])
  };
}

// 同じ名前の学校が複数ある：1校に決めず、県名を付けて選んでもらう
function answerSameName(rows: School[]): ChatAnswer {
  const name = callName(rows[0]);
  const narrow = new Set(rows.map((row) => row.pref)).size > 1
    ? `都道府県の名前を付けて聞くと、しぼれます（例：「${prefName(rows[0].pref)}の${name}」）。` : "下から選んでください。";
  return {
    lines: [`「${name}」は${rows.length}校あります。${narrow}`],
    links: rows.slice(0, 10).map((row) => ({ label: `${prefName(row.pref)}　${row.name}`, href: `#/school/${row.id}` }))
  };
}

function answerSchoolData(row: School, item: Item, edu: EduItem): ChatAnswer {
  const marks = eduMarks(edu, row);
  const lines = eduHas(edu, row)
    ? [`${row.name}の「${item.label}」は${eduText(edu, row)}${marks.length ? `（${marks.join("・")}）` : ""}です。`, `出典：${eduSource(edu, [row])}`]
    : [`${row.name}の「${item.label}」は、${eduOtherCourse(edu, row) ? "公表値が定時制のものだけなので、出していません" : hasEdu(row) ? "県の資料に値がありません" : "まだ集めていません"}。`];
  return {
    lines,
    links: [
      { label: "学校を開く", href: `#/school/${row.id}` },
      { label: `「${item.label}」の分布を見る`, href: itemPath(item, row.pref, row.values[item.id]) }
    ]
  };
}

async function whereLine(row: School, item: Item): Promise<string> {
  if (row.values[item.id] === "書いていない") return "文書の中に、この項目にあたる箇所はありません。";
  try {
    const where = (await loadSchoolDetail(row.schoolId)).evidence[item.id];
    return where ? `根拠の場所：${row.docTitle} ${where}` : "根拠の場所は記録されていません。";
  } catch (error) {
    console.error(error);
    return "根拠の場所は読み込めませんでした。時間をおいて、もう一度聞いてください。";
  }
}

async function answerSchoolItem(row: School, item: Item): Promise<ChatAnswer> {
  if (item.data) return answerSchoolData(row, item, item.data);
  const value = row.values[item.id];
  const lines = [`${row.name}の「${item.label}」は「${value}」です。`];
  if (!isKnown(value)) lines.push("校則の文書が見つからないか、一部しか読めず、読めた範囲にありませんでした。決まりがないという意味ではありません。");
  else lines.push(await whereLine(row, item));
  return {
    lines,
    links: [
      { label: "学校を開く", href: `#/school/${row.id}` },
      { label: `「${item.label}」の分布を見る`, href: itemPath(item, row.pref, value) }
    ]
  };
}

function answerSchool(row: School): ChatAnswer {
  const revised = /^\d/.test(row.docRevised || "") ? `（${row.docRevised} 改定）` : "（改定日は書いていない）";
  if (row.docTitle === NO_DOC) {
    return {
      lines: [`${row.name}は、校則の文書が見つかりませんでした${row.checkedOn ? `（確認日 ${row.checkedOn}）` : ""}。`],
      links: [{ label: "学校を開く", href: `#/school/${row.id}` }]
    };
  }
  return {
    lines: [
      `${row.name}の文書は「${row.docTitle}」${revised}です。`,
      `校則${RULE_ITEMS.length}項目${hasEdu(row) ? `と、学校のデータ${DATA_ITEMS.length}項目` : ""}を同じ形で見られます。項目名といっしょに聞くと、その値を答えます（例：「${shortName(row)}のスマホ」「${shortName(row)}の${hasEdu(row) ? "倍率" : "アルバイト"}」）。`
    ],
    links: [{ label: "学校を開く", href: `#/school/${row.id}` }]
  };
}

// 学校が2校以上、または項目が2つ以上：学校ごとに1行で答える
const SCHOOL_MAX = 6;
function answerSchools(rows: School[], items: Item[]): ChatAnswer {
  const shown = rows.slice(0, SCHOOL_MAX);
  const shownItems = items.slice(0, 6);
  const text = (row: School, item: Item) => (!item.data ? row.values[item.id] : hasEdu(row) ? eduText(item.data, row) : "まだ集めていない");
  const lines = shown.map((row) => (shownItems.length
    ? `${row.name}：${shownItems.map((item) => `${item.label}は「${text(row, item)}」`).join("、")}`
    : `${row.name}：文書は「${row.docTitle}」、${prefName(row.pref)}${cityName(row.city)}`));
  if (rows.length > shown.length) lines.push(`ほかに${rows.slice(SCHOOL_MAX).map(shortName).join("、")}も見つかりました。分けて聞いてください。`);
  if (items.length > shownItems.length) lines.push(`ほかに「${items.slice(6).map((item) => item.label).join("」「")}」も見つかりました。分けて聞いてください。`);
  if (shownItems.some((item) => shown.some((row) => row.values[item.id] === "書いていない"))) {
    lines.push("「書いていない」は、自由という意味ではありません。文書に書かれていない、という値です。");
  }
  if (shownItems.length) lines.push("根拠の場所や出典は、学校の画面と分布の画面で見られます。");
  const trio = shown.slice(0, 3);
  return {
    lines,
    links: (trio.length > 1 ? [{ label: rows.length > 3 ? `はじめの3校（${trio.map(shortName).join("・")}）を並べて見る` : `${trio.length}校を並べて見る`, href: `#/${comparePath(trio.map((row) => row.id))}` }] : [])
      .concat(shown.map((row) => ({ label: `${row.name}を開く`, href: `#/school/${row.id}` })))
  };
}

const RANKING = /おすすめ|オススメ|いい学校|良い学校|一番|ランキング|順位|ゆるい|厳しい|きびしい|どこがいい|偏差値|入りやすい|難しい|上位|トップ(?!ページ|画面|に戻|へ戻)/;
const TOPICS: { test: RegExp; answer: () => ChatAnswer }[] = [
  {
    test: RANKING,
    answer: () => ({
      lines: [
        "学校の順位やおすすめは出していません。校則の良し悪しも決めません。偏差値も扱っていません。",
        "トップの画面で気になる項目から学校を絞るか、「並べる」で最大3校を同じ項目で並べて、自分で見比べてください。"
      ],
      links: [{ label: "条件で探す", href: "#/find" }]
    })
  },
  {
    test: /書いていない|書いてない|あいまい|曖昧|確かめられない|データなし/,
    answer: () => ({
      lines: [
        "「書いていない」は、その項目にあたる決まりが文書に書かれていない、という値です。自由という意味ではありません。書かれていなくても、実際には指導していることがあります。",
        "「あいまい」は、「高校生らしい」など、具体的でない書き方の値です。",
        "「確かめられない」は、文書が見つからないか、一部しか読めず、読めた範囲になかった、という値です。",
        "学校のデータの「データなし」は、県の資料にその学校の値がない、という意味です。"
      ],
      links: [{ label: "項目の一覧を見る", href: "#/items" }]
    })
  },
  {
    test: /並べ|比べ|比較/,
    answer: () => ({
      lines: [
        "学校の画面やトップの学校一覧で「並べる」を押すと、最大3校まで入ります。",
        "ヘッダーの「並べる」から一覧を開き、2校以上で「並べて見る」を押すと、学校を列、項目を行にした表が出ます。画面のアドレスを送ると、同じ比較を開けます。校則は、はじめは値が違う項目だけを出します。その下に、生徒数や倍率、進路などの学校のデータも並びます。"
      ],
      links: [{ label: "並べる学校を探す", href: "#/find" }]
    })
  },
  {
    test: /探|条件|絞|トップ/,
    answer: () => ({
      lines: [
        "トップの画面で項目と値を選ぶと、選んだ項目をすべて満たす学校が出ます。同じ項目で値を複数選ぶと、どれかに当てはまる学校が出ます。都道府県と市区町村でも絞れます。",
        "選んだ条件は画面のアドレスに残るので、そのまま人に送れます。"
      ],
      links: [{ label: "トップを開く", href: "#/find" }]
    })
  },
  {
    test: /反応|このままでいい|見直したい|投票|押す/,
    answer: () => ({
      lines: [
        "「地毛証明＝求める」のような、項目と値の組み合わせに「このままでいい」「見直したい」を押せます。「書いていない」にも押せます。",
        "人数と割合は、見本の数に、押された反応を足したものです。押した反応は、その学校ではなく、同じ項目と値の決まり全体へのものです。押したあと、その項目の分布の画面で、ほかの人の割合が見られます。",
        "サーバーに送るのは、どの決まりにどちらを押したかと、同じブラウザからの分を二重に数えないためのランダムな番号だけです。名前などは送りません。自分がどれを押したかは、このブラウザに残ります。"
      ],
      links: [{ label: "項目の一覧を見る", href: "#/items" }]
    })
  },
  {
    test: /実在|本物|本当|データ|出典|どこから|見本|ダミー/,
    answer: () => ({
      lines: [
        `${coveredText(SCHOOLS)}${SCHOOLS.length}校の、公開されている校則をもとにしたデータです（千葉県は校則データ ${RULE_DATA_VERSION}・確認日 ${CHECKED_ON}）。`,
        `${HAS_DRAFT ? "千葉県の" : ""}値は、AI の下書きを公開文書と照らし合わせたもので、人がすべてを読み直してはいません。${HAS_DRAFT ? "ほかの県の値は、人が確認する前の AI の下書きです。" : ""}正しくは各校の文書で確かめてください。校則の本文は載せず、掲載先へリンクします。`,
        "生徒数・入試・進路などの学校のデータは、県の教育委員会の公表値（千葉県は、教育便覧、志願者確定数、地域協議会の基礎資料など）を整理したものです。項目ごとの出典と時点は、分布の画面に書いています。",
        "「このままでいい」「見直したい」の人数と割合は、見本の数に、押された反応を足したものです。",
        "誤りを見つけたら、画面の下の「誤りを見つけたら」から知らせてください。"
      ],
      links: [{ label: "千葉県の校則一覧", href: LIST_URL, external: true }]
    })
  },
  {
    test: /項目|ジャンル|何を|一覧/,
    answer: () => {
      const groups = [...new Set(ITEMS.map((item) => item.group))];
      return {
        lines: [
          `校則${RULE_ITEMS.length}項目と学校のデータ${DATA_ITEMS.length}項目が、${groups.length}つのジャンルに分かれています。`,
          groups.map((g) => `${g}：${ITEMS.filter((item) => item.group === g).map((item) => item.label).join("、")}`).join("\n")
        ],
        links: [{ label: "項目の一覧を見る", href: "#/items" }]
      };
    }
  },
  {
    test: /何ができ|使い方|どう使|はじめ|初め|このサイト|ヘルプ|help/,
    answer: () => ({
      lines: [
        `${coveredText(SCHOOLS)}の校則を、同じ項目・同じ言葉にそろえて見比べるサイトです。`,
        "「項目」で1つ選ぶと、値ごとの学校数が見えます。生徒数・倍率・進路などの学校のデータも、同じように見られます。トップの画面で条件に合う学校を出し、「並べる」で最大3校を横に並べられます。",
        "ここでは、項目名や学校名を入れると、分布や値をお答えします。"
      ],
      links: [{ label: "項目の一覧を見る", href: "#/items" }]
    })
  },
  {
    test: /^(こんにちは|こんばんは|おはよう)/,
    answer: () => ({ lines: ["こんにちは。項目名（地毛証明、スマホ、アルバイトなど）か、学校名を入れてください。"], links: [] })
  },
  {
    test: /^(ありがとう|どうも)/,
    answer: () => ({ lines: ["どういたしまして。項目名（地毛証明、スマホ、アルバイトなど）か、学校名を入れてください。"], links: [] })
  }
];

const EXAMPLES = [...schoolsIn(ANA_CHIBA), ...SCHOOLS].slice(0, 3);
function fallback(): ChatAnswer {
  const examples = ["地毛証明", "スマホ", "アルバイト", "下着の色"];
  return {
    lines: [
      "すみません、この質問にはお答えできませんでした。ここでは、この画面にあるデータから、項目の分布や学校の値を答えます。",
      `項目名（${examples.join("、")}など）や、学校名（${schoolList(EXAMPLES)}など）を入れてみてください。`,
      "入力した質問は、どこにも送っていません。"
    ],
    links: [{ label: "項目の一覧を見る", href: "#/items" }]
  };
}

// 正式名の「千葉県立」「県立」は、学校名が続くときだけ先に外す（「千葉県立柏高等学校」の「千葉県」を場所として読まない）。
// 直前が漢字のときは外さない（「神奈川県立柏高校」を柏高校と取り違えない）
const FORMAL = new RegExp(`(^|[^一-龠])(?:千葉)?県立(?=(?:${schoolsIn(ANA_CHIBA).map(nameOf).sort((a, b) => b.length - a.length).join("|")})(?:高校|高等学校))`, "g");

export async function answer(text: string): Promise<ChatAnswer> {
  const formal = takeFormal(norm(text));
  const q = formal.rest.replace(FORMAL, "$1");
  const { prefs, cities, rest } = findPlaces(q);
  const near = [...new Set([...prefs, ...cities.map((code) => Number(code.slice(0, 2)))])];
  const hits = [...formal.hits, ...findSchools(q, rest, near)].sort((a, b) => a.at - b.at);
  const same = hits.find((hit) => hit.rows.length > 1);
  if (same) return answerSameName(same.rows);
  const schools = [...new Set(hits.map((hit) => hit.rows[0]))];
  const list = readItems(findItems(rest), rest);
  const items = list.map((entry) => entry.item);
  const ruled = prefs.filter((pref) => RULE_PREFS.includes(pref));
  const others = prefs.filter((pref) => !RULE_PREFS.includes(pref));
  const comparing = /並べ|比べ|比較/.test(q);
  const topic = TOPICS.find((t) => t.test.test(text.normalize("NFKC")));
  let result: ChatAnswer;
  if (schools.length > 1 || (schools.length && items.length > 1)) result = answerSchools(schools, items);
  else if (schools.length) result = items.length ? await answerSchoolItem(schools[0], items[0]) : answerSchool(schools[0]);
  else if (!items.length && RANKING.test(q)) result = (topic || TOPICS[0]).answer();
  else if (others.length && !ruled.length && !cities.length) return answerNoRules(others, list);
  else if (items.length && cities.length) result = answerItems(list, { pref: 0, cities });
  else if (items.length && ruled.length > 1) result = answerItemsByPref(list, ruled);
  else if (items.length && !comparing) result = answerItems(list, { pref: ruled[0] || 0, cities: [] });
  else if (cities.length) result = answerCities(cities);
  else if (topic) result = topic.answer();
  else result = ruled.length ? answerPrefOnly(ruled) : fallback();
  const lines = result.lines.slice();
  if (/私立|国立(?!市|高校|高等学校)/.test(q) && (schools.length || cities.length || items.length)) {
    lines.unshift("このデータに、私立・国立の高校は入っていません。公立高校について答えます。");
  }
  if (others.length) lines.push(`${others.map(prefName).join("・")}の校則は、まだ集めていません。`);
  return { ...result, lines };
}
