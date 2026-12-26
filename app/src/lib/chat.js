/* 右下のチャットの答え。質問は外へ送らず、この画面にあるデータ（ITEMS・SCHOOLS）から答える。
 * 答えるのは、項目の分布、学校の値と根拠の場所、画面の使い方だけ。校則の良し悪し、順位、おすすめは答えない。
 * 学校の基本情報（生徒数・倍率・進路など）も、区分ごとの学校数と、学校ごとの値で答える。数値の大きい順の一覧は出さない。 */
import { SCHOOL_DATA_VERSION } from "../data/schools.js";
import { DATA_ITEMS, eduHas, eduLocal, eduMarks, eduOtherCourse, eduSource, eduText } from "./edu.js";
import { GEO_CITIES } from "../data/cities.js";
import { GEO_PREFS, anaLedgerRows, anaPath, anaPrefName, anaValues } from "./analysis.js";
import {
  ANA_CHIBA, CHECKED_ON, CITY_FILTER, ITEMS, LIST_URL, PREF_FILTER, RULE_ITEMS, RULE_PREFS, RULE_SCOPE, SCHOOLS, cityName, eduPrefsOf, eduSchools, isKnown, matchingSchools, shortName
} from "./model.js";
import { linkNote } from "./permission.js";
import { comparePath, distPath, findPath } from "./route.js";

export const QUICK = [
  "何ができるサイト？",
  "地毛証明の分布",
  "スマホが禁止の学校",
  "倍率の分布",
  "学校を並べるには",
  "「書いていない」とは"
];

// 項目ごとの言いかえ。ラベルそのものに加えて、ここにある言葉でも項目を見つける
const ALIASES = {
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
  // 学校の基本情報（edu.js）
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

export function norm(text) {
  return String(text).normalize("NFKC").toLowerCase().replace(/\s+/g, "").replace(/ヶ/g, "ケ");
}

function findItems(q) {
  const hits = [];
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

// 質問の中の場所：都道府県と、千葉県の市区町村。見つけた言葉は rest から消し、学校名と取り違えないようにする。
// 「船橋市」「船橋の学校」「船橋でスマホ禁止の学校」は市、「船橋高校」「船橋のスマホ」は学校名として読む。千葉も同じで、「千葉の学校」は県のこと
const PREFS = GEO_PREFS.map(([code, name]) => ({ code, name, base: name.replace(/[都府県]$/, "") }));
const OTHER_CITIES = GEO_CITIES.filter(([code]) => !code.startsWith(String(ANA_CHIBA)));
const CHIBA_CITIES = GEO_CITIES.filter(([code]) => code.startsWith(String(ANA_CHIBA)))
  .map(([code, name]) => ({ code, name: norm(name), label: name, base: norm(name).slice(0, -1) }));
const LISTING = "(?=(?:の|で|に|にある|内の)[^、。]*(?:学校|高校|校則))";
// 言葉としても使うので、後ろの形を見る県名（「大分ちがう」「三重に」）
const WORDY_PREFS = [24, 44];
// 校則を載せている県。「静岡の学校」は県、「静岡高校」「静岡のスマホ」は学校名として読む（千葉と同じ）
const isRulePref = (code) => RULE_PREFS.some((pref) => pref.code === code);
// 県と同じ名前の学校があるか（千葉高校・静岡高校はある。埼玉高校は無いので「埼玉のスマホ」は県のこと）
const isSchoolName = (name) => SCHOOLS.some((row) => row.short === name);

function findPlaces(q) {
  let rest = q;
  const prefs = [];
  const cities = [];
  const take = (pattern, list, code) => {
    if (!pattern.test(rest)) return;
    rest = rest.replace(pattern, "　");
    if (!list.includes(code)) list.push(code);
  };
  // 市区町村は、県名より先に見る（「千葉市」を千葉県に、「山形市」を山形県だけに取り違えない）
  CHIBA_CITIES.forEach((city) => take(new RegExp(city.name, "g"), cities, city.code));
  // 学校名（「柏の葉」など）は、場所の言葉として読まない
  const hidden = [];
  SCHOOLS.map((row) => norm(row.short)).sort((a, b) => b.length - a.length).forEach((short) => {
    if (short.length < 3 || CHIBA_CITIES.some((city) => city.base === short) || !rest.includes(short)) return;
    hidden.push(short);
    rest = rest.split(short).join(`<${hidden.length - 1}>`);
  });
  const bases = CHIBA_CITIES.filter((city) => city.base !== "千葉" && (city.base.length > 1 || city.base === "柏" || city.base === "旭"));
  // 「船橋と市川の学校」のように並べた場所も、まとめて読む
  const run = rest.match(new RegExp(`(?:(?:${bases.map((city) => city.base).join("|")})(?:と|や|、|,|・)?)+${LISTING}`));
  if (run) bases.forEach((city) => { if (run[0].includes(city.base)) take(new RegExp(city.base, "g"), cities, city.code); });
  // 東京都は「京都」を含むので、東京を先に見る
  PREFS.slice().sort((a, b) => (b.code === 13) - (a.code === 13)).forEach((pref) => {
    take(new RegExp(pref.name, "g"), prefs, pref.code);
    // 「静岡の倍率」「京都の生徒数」は県のこと。「静岡高校」と書いたときだけ学校と読む（千葉は、県立千葉高校を先に見る）
    if (pref.code !== ANA_CHIBA && isSchoolName(pref.base)) take(new RegExp(pref.base + "(?!高校|高等学校)", "g"), prefs, pref.code);
    else if (isRulePref(pref.code) && isSchoolName(pref.base)) take(new RegExp(pref.base + LISTING, "g"), prefs, pref.code);
    else take(new RegExp(pref.base + (WORDY_PREFS.includes(pref.code) ? LISTING : ""), "g"), prefs, pref.code);
  });
  // ほかの県の市区町村（「横浜市」「新宿区」）は、その県のこととして読む。同じ名前が複数の県にあれば、最初の県。
  // 千葉県の市区町村があるときは見ない（「千葉市中央区」を東京都の中央区と取り違えない）
  if (!cities.length) OTHER_CITIES.forEach(([code, name]) => {
    if (norm(name).length > 2) take(new RegExp(norm(name), "g"), prefs, Number(code.slice(0, 2)));
  });
  // 「千葉と東京のスマホ」のように、ほかの県と並べた千葉は、千葉高校ではなく県のこと
  if (prefs.some((pref) => pref !== ANA_CHIBA)) take(/千葉(?!高校|高等学校)/g, prefs, ANA_CHIBA);
  rest = rest.replace(/<(\d+)>/g, (all, index) => hidden[Number(index)]);
  return { prefs, cities, rest };
}

// 質問の中の学校番号。「12-001」の形はそのまま読む。3桁だけのときは、千葉県の番号とみなす。
// 「加入率が100以上」「定員が120」のような数を番号と取り違えないよう、次の形だけを番号と読む：
// 0で始まる3桁（001）、「No.」「学校番号」付き、質問の先頭の番号とその並び（「100のスマホ」「026と100を比べて」）
const NO_HEAD = /^(?:no\.?)?\d{3}(?:[と、,・や](?:no\.?)?\d{3})*(?=$|の(?!学校|高校)|を)/;
function schoolNos(text) {
  const full = [...text.matchAll(/(?<!\d)(\d{2}-\d{3})(?!\d)/g)].map((m) => m[1]);
  const q = text.replace(/(?<!\d)\d{2}-\d{3}(?!\d)/g, "　");
  const head = q.match(NO_HEAD);
  const short = [
    ...[...q.matchAll(/(?:^|[^\d.])(0\d{2})(?![\d.%人校倍年月])/g)].map((m) => m[1]),
    ...[...q.matchAll(/(?:no\.?|学校番号)(\d{3})(?!\d)/g)].map((m) => m[1]),
    ...(head ? head[0].match(/\d{3}/g) : [])
  ];
  return full.concat(short.map((no) => `${ANA_CHIBA}-${no}`));
}

// 長い名前から見る（「市川東」を「市川」に、「柏の葉」を「柏」に取り違えない）。1文字の学校名は「柏高校」「柏のスマホ」の形だけ拾う。
// 質問に出てきた順に返す
function findSchools(q, places) {
  let rest = places;
  const nos = schoolNos(q);
  const hits = SCHOOLS.filter((row) => nos.includes(row.no)).map((row) => ({ row, at: q.includes(row.no) ? q.indexOf(row.no) : q.indexOf(row.no.slice(3)) }));
  // 同じ名前の学校が複数の県にあるときは、すべて返す
  const byShort = new Map();
  SCHOOLS.forEach((row) => byShort.set(norm(row.short), (byShort.get(norm(row.short)) || []).concat(row)));
  [...byShort].sort((a, b) => b[0].length - a[0].length).forEach(([short, same]) => {
    const found = short.length > 1
      ? rest.includes(short)
      : new RegExp(`(^|[^一-龠])${short}(高校|高等学校|の|は|と|、|・|$)`).test(rest);
    if (!found) return;
    const at = rest.indexOf(short);
    rest = rest.split(short).join("　".repeat(short.length));
    same.forEach((row) => { if (!hits.some((hit) => hit.row === row)) hits.push({ row, at }); });
  });
  return hits.sort((a, b) => a.at - b.at).map((hit) => hit.row);
}

const NEGATION = "(?:(?:では|じゃ|で|が|は|の|も|されて|して|に(?:なって|されて|して))?(?:い|あり)?(?:ない|なく|なかった|ません)|以外)";
function findValues(item, q) {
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
function readItems(hits, q) {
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

function itemPath(item, pref) {
  return `#/${distPath(item.id, "", 1, item.data ? pref : undefined)}`;
}

function placeFilter(cities, prefs = []) {
  if (cities.length) return { [CITY_FILTER]: cities };
  return prefs.length ? { [PREF_FILTER]: prefs.map(String) } : {};
}

// 答えの対象の言い方：「7県の県立高校410校」「静岡県の県立高校88校」「船橋市の県立高校8校」
function scopeText(cities, prefs, rows) {
  if (cities.length) return `${cities.map(cityLabel).join("・")}の県立高校${rows.length}校`;
  return prefs.length ? `${prefs.map(anaPrefName).join("・")}の県立高校${rows.length}校` : `${RULE_PREFS.length}県の県立高校${rows.length}校`;
}

function cityLabel(code) {
  return cityName(code) || CHIBA_CITIES.find((city) => city.code === code).label;
}

function schoolList(rows) {
  const names = rows.slice(0, 10).map(shortName).join("、");
  return rows.length > 10 ? `${names} ほか${rows.length - 10}校` : names;
}

function shares(item, rows) {
  return anaValues(item, rows)
    .map((value) => ({ value, count: rows.filter((row) => row.values[item.id] === value).length }))
    .filter((part) => part.count > 0)
    .map((part) => `${part.value} ${part.count}校`)
    .join("・");
}

// 項目についての答え。値がある項目は条件としてすべて満たす学校を、値がない項目は、その学校の中での値ごとの学校数を答える
function answerItems(list, cities, asked) {
  // 学校の基本情報（倍率など）は、時点と数え方が県で違うので、1つの県の中で数える。県を聞かれていないときは千葉県
  const dataItems = list.map((entry) => entry.item).filter((item) => item.data);
  const hasData = dataItems.length > 0;
  const withData = asked.filter((pref) => dataItems.every((item) => eduPrefsOf(item.id).includes(pref)));
  const prefs = hasData ? [withData.length ? withData[0] : ANA_CHIBA] : asked;
  const noData = hasData ? asked.filter((pref) => !withData.includes(pref)) : [];
  // 校則の条件が無ければ、校則を載せていない学校も数える
  if (hasData && !cities.length && dataItems.length === list.length && list.every((entry) => !entry.values.length)) return answerEdu(dataItems, prefs[0], noData, withData.slice(1), !asked.length);
  const place = placeFilter(cities, prefs);
  const base = matchingSchools(place);
  const scope = scopeText(cities, prefs, base);
  if (!base.length) return answerCities(cities);
  const conds = list.filter((entry) => entry.values.length);
  const open = list.filter((entry) => !entry.values.length).map((entry) => entry.item);
  const filters = { ...place, ...Object.fromEntries(conds.map((entry) => [entry.item.id, entry.values])) };
  const rows = matchingSchools(filters);
  const lines = [];
  if (noData.length) lines.push(`${noData.map(anaPrefName).join("・")}の「${dataItems.map((item) => item.label).join("」「")}」は、まだ集めていません。次は${anaPrefName(prefs[0])}の値です。`);
  if (withData.length > 1) lines.push(`学校の基本情報は県によって数え方が違うので、1県ずつ答えます。次は${anaPrefName(prefs[0])}の値です。`);
  if (conds.length) {
    const text = conds.map(({ item, values }) => `「${item.label}」が${values.map((value) => `「${value}」`).join("か")}`).join("で、");
    lines.push(rows.length
      ? `${text}の学校は、${scope}のうち${rows.length}校です（${schoolList(rows)}）。`
      : `${text}の学校は、${scope}の中にはありません。`);
  }
  const shown = rows.length ? open.slice(0, 4) : [];
  shown.forEach((item) => {
    lines.push(`「${item.label}」は、${conds.length ? `その${rows.length}校` : scope}のうち、${shares(item, rows)}です。`);
  });
  if (rows.length && open.length > shown.length) lines.push(`ほかに「${open.slice(4).map((item) => item.label).join("」「")}」も見つかりました。分けて聞くと、分布を答えます。`);
  if (!conds.length && open.length === 1) lines.push(open[0].hint);
  if (open.some((item) => item.data)) lines.push("数値の大きい順の一覧や順位は出していません。分布の画面で、1校ずつの位置を見られます。");
  if (lines.some((line) => line.includes("書いていない"))) {
    lines.push("「書いていない」は、自由という意味ではありません。文書に書かれていない、という値です。");
  }
  if (!conds.length && open.length === 1 && open[0].standard) lines.push(`外の基準：${open[0].standard.text}（${open[0].standard.source}）`);
  return {
    lines,
    links: [
      (conds.length || cities.length || asked.length) && rows.length ? { label: "この条件で探す", href: `#/${findPath(filters)}` } : null,
      ...list.slice(0, 4).map(({ item }) => ({ label: `「${item.label}」の分布を見る`, href: itemPath(item, prefs[0]) }))
    ].filter(Boolean)
  };
}

// 学校の基本情報の項目だけを聞かれたとき：その県の、値のある学校の中での分布を答える
function answerEdu(items, pref, noData, others, byDefault) {
  const name = anaPrefName(pref);
  const rows = eduSchools(pref);
  const shown = items.slice(0, 4);
  const lines = [];
  if (noData.length) lines.push(`${noData.map(anaPrefName).join("・")}の「${items.map((item) => item.label).join("」「")}」は、まだ集めていません。次は${name}の値です。`);
  else if (byDefault) lines.push(`時点や数え方が県で違うので、県ごとに答えます。次は${name}の値です（ほかの県は「愛知の${items[0].label}」のように聞いてください）。`);
  shown.forEach((item) => {
    lines.push(`${name}の${pref === ANA_CHIBA ? "県立" : "公立"}高校${rows.length}校の「${item.label}」は、${shares(item, rows)}です。`);
    const source = eduSource(item.data, pref);
    if (source) lines.push(`出典：${source}`);
  });
  if (others.length) lines.push(`${others.map(anaPrefName).join("・")}は、数え方が違うので分けて聞いてください。`);
  lines.push("数値の大きい順の一覧や順位は出していません。分布の画面で、1校ずつの位置を見られます。");
  return { lines, links: shown.map((item) => ({ label: `${name}の「${item.label}」の分布を見る`, href: itemPath(item, pref) })) };
}

// 市区町村だけを聞かれたとき：その市区町村の学校をすべて挙げる
function answerCities(cities) {
  const lines = cities.map((code) => {
    const rows = matchingSchools(placeFilter([code]));
    return rows.length
      ? `${cityLabel(code)}の県立高校（全日制）で、校則を載せているのは${rows.length}校です（${rows.map(shortName).join("、")}）。`
      : `${cityLabel(code)}には、このサイトに校則を載せている学校はありません。`;
  });
  const known = cities.filter(cityName);
  return {
    lines,
    links: [known.length
      ? { label: "この市区町村の学校を見る", href: `#/${findPath(placeFilter(known))}` }
      : { label: "条件で探す", href: "#/find" }]
  };
}

// 県だけを聞かれたとき（「千葉の学校」）
function answerRulePrefs(prefs) {
  const names = prefs.map((code) => `${anaPrefName(code)}が${RULE_PREFS.find((pref) => pref.code === code).count}校`).join("、");
  return {
    lines: [`校則を載せている県立高校（全日制）は、${names}です。項目名や市区町村名といっしょに聞くと、当てはまる学校を答えます（例：「船橋市の学校」「スマホが禁止の学校」）。`],
    links: prefs.map((code) => ({ label: `${anaPrefName(code)}の学校を見る`, href: `#/${findPath(placeFilter([], [code]))}` }))
      .concat({ label: "項目の一覧を見る", href: "#/items" })
  };
}

// 校則を載せていない都道府県：載せている県の数で答えない。学校の基本情報を聞かれたら、その県の学校数を答える
function answerPrefs(prefs, list) {
  const names = prefs.map(anaPrefName).join("・");
  const data = list.map((entry) => entry.item).filter((item) => item.data).slice(0, 4);
  if (data.length && data.length === list.length) {
    const withData = prefs.filter((pref) => data.every((item) => eduPrefsOf(item.id).includes(pref)));
    if (withData.length) return answerEdu(data, withData[0], prefs.filter((pref) => !withData.includes(pref)), withData.slice(1), false);
  }
  const lines = [`${names}の校則は、このサイトに載せていません。各校のサイトで確かめてください。校則を載せているのは、${RULE_SCOPE}です。`];
  prefs.forEach((pref) => data.forEach((item) => {
    lines.push(eduPrefsOf(item.id).includes(pref)
      ? `${anaPrefName(pref)}の公立高校${eduSchools(pref).length}校の「${item.label}」は、${shares(item, eduSchools(pref))}です。`
      : `${anaPrefName(pref)}の「${item.label}」は、まだ集めていません。`);
  }));
  lines.push(`高校の数は、${prefs.map((pref) => `${anaPrefName(pref)}が${anaLedgerRows(pref).length.toLocaleString("ja-JP")}校`).join("、")}です（国立・公立・私立の合計）。`);
  return {
    lines,
    links: prefs.slice(0, 4).map((pref) => ({
      label: `${anaPrefName(pref)}を分析の地図で見る`,
      href: `#/${anaPath({ pref, area: "", city: "", schoolId: "", fam: eduSchools(pref).length ? "data" : "", group: "", on: null })}`
    })).concat(list.length ? { label: `「${list[0].item.label}」の分布を見る`, href: itemPath(list[0].item) } : [])
  };
}

function answerSchoolData(row, item) {
  const edu = item.data;
  const marks = eduMarks(edu, row);
  const lines = eduHas(edu, row)
    ? [`${row.name}の「${item.label}」は${eduText(edu, row)}${marks.length ? `（${marks.join("・")}）` : ""}です。`, `出典：${eduSource(edu, row.pref)}`]
    : [`${row.name}の「${item.label}」は、${eduOtherCourse(edu, row) ? "公表値が定時制のものだけなので、出していません" : eduPrefsOf(item.id).includes(row.pref) ? "資料に値がありません" : `${anaPrefName(row.pref)}ではまだ集めていません`}。`];
  return {
    lines,
    links: [
      { label: "学校を開く", href: `#/school/${row.id}` },
      { label: `「${item.label}」の分布を見る`, href: `#/${eduPrefsOf(item.id).includes(row.pref) ? distPath(item.id, row.values[item.id], 1, row.pref) : distPath(item.id)}` }
    ]
  };
}

function answerSchoolItem(row, item) {
  if (item.data) return answerSchoolData(row, item);
  const value = row.values[item.id];
  const where = row.evidence[item.id];
  const lines = [`${row.name}の「${item.label}」は「${value}」です。`];
  if (!isKnown(value)) lines.push("校則の文書が見つからないか、一部しか読めず、読めた範囲にありませんでした。校則がないという意味ではありません。");
  else lines.push(where ? `参照先：${row.docTitle} ${where}` : "文書の中に、この項目にあたる箇所はありません。");
  return {
    lines,
    links: [
      { label: "学校を開く", href: `#/school/${row.id}` },
      { label: `「${item.label}」の分布を見る`, href: `#/dist/${item.id}/${encodeURIComponent(value)}` }
    ]
  };
}

function answerSchool(row) {
  const revised = /^\d/.test(row.docRevised || "") ? `（${row.docRevised} 改定）` : "（改定日は書いていない）";
  if (!row.docUrls.length) {
    return {
      lines: [`${row.name}は、公開されている校則の文書が見つかりませんでした（確認日 ${row.checkedOn}）。`],
      links: [{ label: "学校を開く", href: `#/school/${row.id}` }]
    };
  }
  return {
    lines: [
      `${row.name}の文書は「${row.docTitle}」${revised}です。`,
      row.pref === ANA_CHIBA
        ? `校則${RULE_ITEMS.length}項目と、学校の基本情報${DATA_ITEMS.length}項目を同じ形で見られます。項目名といっしょに聞くと、その値を答えます（例：「${shortName(row)}のスマホ」「${shortName(row)}の倍率」）。`
        : `校則${RULE_ITEMS.length}項目を同じ形で見られます。項目名といっしょに聞くと、その値を答えます（例：「${shortName(row)}のスマホ」）。`
    ],
    links: [{ label: "学校を開く", href: `#/school/${row.id}` }]
  };
}

// 学校が2校以上、または項目が2つ以上：学校ごとに1行で答える
const SCHOOL_MAX = 6;
function answerSchools(rows, items) {
  const shown = rows.slice(0, SCHOOL_MAX);
  const shownItems = items.slice(0, 6);
  const text = (row, item) => (item.data ? eduText(item.data, row) : row.values[item.id]);
  const lines = shown.map((row) => (shownItems.length
    ? `${row.name}（${anaPrefName(row.pref)}）：${shownItems.map((item) => `${item.label}は「${text(row, item)}」`).join("、")}`
    : `${row.name}（${anaPrefName(row.pref)}）：文書は「${row.docTitle}」、${cityName(row.city)}`));
  if (rows.length > shown.length) lines.push(`ほかに${rows.slice(SCHOOL_MAX).map(shortName).join("、")}も見つかりました。分けて聞いてください。`);
  if (items.length > shownItems.length) lines.push(`ほかに「${items.slice(6).map((item) => item.label).join("」「")}」も見つかりました。分けて聞いてください。`);
  if (shownItems.some((item) => shown.some((row) => row.values[item.id] === "書いていない"))) {
    lines.push("「書いていない」は、自由という意味ではありません。文書に書かれていない、という値です。");
  }
  if (shownItems.length) lines.push("参照先や出典は、学校の画面と分布の画面で見られます。");
  const trio = shown.slice(0, 3);
  return {
    lines,
    links: (trio.length > 1 ? [{ label: rows.length > 3 ? `はじめの3校（${trio.map(shortName).join("・")}）を並べて見る` : `${trio.length}校を並べて見る`, href: `#/${comparePath(trio.map((row) => row.id))}` }] : [])
      .concat(shown.map((row) => ({ label: `${row.name}を開く`, href: `#/school/${row.id}` })))
  };
}

const RANKING = /おすすめ|オススメ|いい学校|良い学校|一番|ランキング|順位|ゆるい|厳しい|きびしい|どこがいい|偏差値|入りやすい|難しい|上位|トップ(?!ページ|画面|に戻|へ戻)/;
const TOPICS = [
  {
    test: RANKING,
    answer: () => ({
      lines: [
        "学校の順位やおすすめは出していません。校則の良し悪しも決めません。偏差値も扱っていません。",
        "「学校検索」で気になる項目から学校を絞るか、「並べる」で最大3校を同じ項目で並べて、自分で見比べてください。"
      ],
      links: [{ label: "条件で探す", href: "#/find" }]
    })
  },
  {
    test: /書いていない|書いてない|あいまい|曖昧|確かめられない|データなし/,
    answer: () => ({
      lines: [
        "「書いていない」は、その項目にあたる校則が文書に書かれていない、という値です。自由という意味ではありません。書かれていなくても、実際には指導していることがあります。",
        "「あいまい」は、「高校生らしい」など、具体的でない書き方の値です。",
        "「確かめられない」は、文書が見つからないか、一部しか読めず、読めた範囲になかった、という値です。",
        "学校の基本情報の「データなし」は、県の資料にその学校の値がない、という意味です。"
      ],
      links: [{ label: "項目の一覧を見る", href: "#/items" }]
    })
  },
  {
    test: /並べ|比べ|比較/,
    answer: () => ({
      lines: [
        "学校の画面や「学校検索」の学校一覧で「並べる」を押すと、最大3校まで入ります。",
        "ヘッダーの「学校を並べる」から一覧を開き、2校以上で「並べて見る」を押すと、学校を列、項目を行にした表が出ます。画面のアドレスを送ると、同じ比較を開けます。校則は、はじめは値が違う項目だけを出します。その下に、生徒数や倍率、進路などの学校の基本情報も並びます。"
      ],
      links: [{ label: "並べる学校を探す", href: "#/find" }]
    })
  },
  {
    test: /探|条件|絞|検索/,
    answer: () => ({
      lines: [
        "「学校検索」で項目と値を選ぶと、選んだ項目をすべて満たす学校が出ます。同じ項目で値を複数選ぶと、どれかに当てはまる学校が出ます。地方・都道府県・市区町村でも絞れます。",
        "選んだ条件は画面のアドレスに残るので、そのまま人に送れます。"
      ],
      links: [{ label: "学校検索を開く", href: "#/find" }]
    })
  },
  {
    test: /反応|このままでいい|見直したい|投票|押す/,
    answer: () => ({
      lines: [
        "項目ごとの分布の画面で、「地毛証明＝求める」のような、項目と値の組み合わせに「このままでいい」「見直したい」を押せます。「書いていない」にも押せます。押すと、下に帯グラフが出ます。",
        "ほかの人の反応はまだ集めていないので、帯グラフに出るのは自分の反応だけです。押した反応は、その学校ではなく、同じ項目と値の校則全体へのものです。押した記録は、このブラウザにだけ残ります。"
      ],
      links: [{ label: "項目の一覧を見る", href: "#/items" }]
    })
  },
  {
    test: /実在|本物|本当|データ|出典|どこから|見本|ダミー/,
    answer: () => ({
      lines: [
        `${RULE_SCOPE}${SCHOOLS.length}校の、公開されている校則をもとにしたデータです（千葉県は校則データ ${SCHOOL_DATA_VERSION}。いちばん新しい確認日 ${CHECKED_ON}）。`,
        "千葉県の値は公開文書と照らし合わせていますが、人がすべてを読み直してはいません。ほかの県の値は、人の確認がまだです。正しくは各校の文書で確かめてください。校則の本文は載せていません。",
        linkNote(ANA_CHIBA) ? `千葉県の校則一覧と各校の文書へのリンクは、${linkNote(ANA_CHIBA)}です。` : "千葉県の各校の文書へは、学校の画面からリンクしています。",
        "ほかの県の文書へは、学校の画面からリンクしています。",
        "生徒数・入試・進路などの学校の基本情報は、都道府県教育委員会などの公表値を整理したものです。時点と数え方は県で違います。項目ごとの出典と時点は、分布の画面に書いています。",
        "誤りを見つけたら、画面の下の「誤りを見つけたら」から知らせてください。"
      ],
      links: linkNote(ANA_CHIBA) ? [] : [{ label: "千葉県の校則一覧", href: LIST_URL, external: true }]
    })
  },
  {
    test: /項目|ジャンル|何を|一覧/,
    answer: () => {
      const groups = [...new Set(ITEMS.map((item) => item.group))];
      return {
        lines: [
          `校則${RULE_ITEMS.length}項目と学校の基本情報${DATA_ITEMS.length}項目が、${groups.length}つのジャンルに分かれています。`,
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
        `${RULE_SCOPE}の校則を、同じ項目・同じ言葉にそろえて見比べるサイトです。`,
        "「学校データ一覧」で項目を1つ選ぶと、値ごとの学校数が見えます。生徒数・倍率・進路などの学校の基本情報も、同じように見られます。「学校検索」で条件に合う学校を出し、「並べる」で最大3校を横に並べられます。",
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

function fallback() {
  const examples = ["地毛証明", "スマホ", "アルバイト", "下着の色"];
  return {
    lines: [
      "すみません、この質問にはお答えできませんでした。ここでは、この画面にあるデータから、項目の分布や学校の値を答えます。",
      `項目名（${examples.join("、")}など）や、学校名（${schoolList(SCHOOLS.filter((row) => row.pref === ANA_CHIBA).slice(0, 3))}など）を入れてみてください。`,
      "入力した質問は、どこにも送っていません。"
    ],
    links: [{ label: "項目の一覧を見る", href: "#/items" }]
  };
}

// 正式名の「千葉県立」「県立」は、学校名が続くときだけ先に外す（「千葉県立柏高等学校」の「千葉県」を場所として読まない）。
// 直前が漢字のときは外さない（「神奈川県立柏高校」を柏高校と取り違えない）
const FORMAL = new RegExp(`(^|[^一-龠])(?:${RULE_PREFS.map((pref) => pref.name.replace("県", "")).join("|")})?県立(?=(?:${SCHOOLS.map((row) => norm(row.short)).sort((a, b) => b.length - a.length).join("|")})(?:高校|高等学校))`, "g");

export function answer(text) {
  const q = norm(text).replace(FORMAL, "$1");
  const { prefs, cities, rest } = findPlaces(q);
  const schools = findSchools(q, rest);
  const list = readItems(findItems(rest), rest);
  const items = list.map((entry) => entry.item);
  const others = prefs.filter((pref) => !isRulePref(pref));
  const asked = prefs.filter(isRulePref);
  const comparing = /並べ|比べ|比較/.test(q);
  const topic = TOPICS.find((t) => t.test.test(text.normalize("NFKC")));
  let result;
  if (schools.length > 1 || (schools.length && items.length > 1)) result = answerSchools(schools, items);
  else if (schools.length) result = items.length ? answerSchoolItem(schools[0], items[0]) : answerSchool(schools[0]);
  else if (!items.length && RANKING.test(q)) result = topic.answer();
  else if (others.length && !asked.length && !cities.length) return answerPrefs(others, list);
  else if (items.length && (!comparing || cities.length)) result = answerItems(list, cities, asked);
  else if (cities.length) result = answerCities(cities);
  else if (topic) result = topic.answer();
  else result = asked.length ? answerRulePrefs(asked) : fallback();
  const lines = result.lines.slice();
  if (/(市|私|国)立(?!市)/.test(q) && (schools.length || cities.length || items.length)) {
    lines.unshift("このデータに、市立・私立・国立の高校は入っていません。県立高校（全日制）について答えます。");
  }
  if (others.length) lines.push(`${others.map(anaPrefName).join("・")}の校則は、このサイトに載せていません。`);
  return { ...result, lines };
}
