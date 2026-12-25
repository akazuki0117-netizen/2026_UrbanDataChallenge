/* 右下のチャットの答え。質問は外へ送らず、この画面にあるデータ（ITEMS・SCHOOLS）から答える。
 * 根拠の場所だけは、その学校の分を DB から取る（送るのは学校の id だけ）。
 * 答えるのは、項目の分布、学校の値と根拠の場所、画面の使い方だけ。校則の良し悪し、順位、おすすめは答えない。
 * 学校のデータ（生徒数・倍率・進路など）も、区分ごとの学校数と、学校ごとの値で答える。数値の大きい順の一覧は出さない。 */
import { GEO_PREFS } from "../data/geo.js";
import { DATA_ITEMS, eduHas, eduHint, eduMarks, eduOtherCourse, eduSource, eduText, hasEdu } from "./edu.js";
import {
  ANA_CHIBA, CHECKED_ON, HAS_DRAFT, ITEMS, LIST_URL, RULE_ITEMS, SCHOOLS, callName, countOf, coveredText, isKnown, matchingSchools, prefName, schoolsFor, schoolsIn, shortName
} from "./model.js";
import { distPath, findPath } from "./route.js";
import { NO_DOC } from "./ruleValues.js";
import { loadSchoolDetail } from "./useSchoolDetails.js";

const RULE_DATA_VERSION = "v1.1"; // DB の school_rules の版（analysis/dataset/chiba-kousoku-data）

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
  // 学校のデータ（edu.js）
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
  return String(text).normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

function findItems(q) {
  const hits = [];
  ITEMS.forEach((item) => {
    const words = [item.label].concat(ALIASES[item.id] || []);
    let best = -1;
    words.forEach((word) => {
      const at = q.indexOf(norm(word));
      if (at >= 0 && (best < 0 || at < best)) best = at;
    });
    if (best >= 0) hits.push({ item, at: best });
  });
  // 「黒染め」は「染め」も含むので、より長く当たった項目を残すため、黒く染め直す指導を優先する
  if (hits.some((h) => h.item.id === "black_dye")) {
    const rest = hits.filter((h) => h.item.id !== "hair_dye" || /染髪|茶髪|脱色|パーマ|カラー/.test(q));
    return rest.sort((a, b) => a.at - b.at).map((h) => h.item);
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.item);
}

// 長い名前から見る（「市川東」を「市川」に、「柏の葉」を「柏」に取り違えない）。県が分かっていれば、その県の学校だけを見る。
// 1文字の学校名は「柏高校」「柏のスマホ」の形だけ拾う。千葉県以外は学校が多く、ふつうの言葉と重なりやすいので、2文字以上でも後ろの形を見る。
// 返すのは、当たった名前ごとの学校の組。2校以上の組は、同じ名前の学校が複数ある
const SCHOOL_NAMES = [...SCHOOLS.reduce((map, row) => {
  const name = norm(callName(row).replace(/高校$/, ""));
  return map.set(name, (map.get(name) || []).concat(row));
}, new Map())].sort(([a], [b]) => b.length - a.length);
function findSchools(q, pref) {
  let rest = q;
  const inPref = (row) => !pref || row.pref === pref;
  const hits = SCHOOLS.filter((row) => row.no && inPref(row) && new RegExp(`(^|\\D)${row.no}(?!\\d)`).test(q)).map((row) => [row]);
  SCHOOL_NAMES.forEach(([name, all]) => {
    const rows = all.filter(inPref);
    if (!rows.length || !rest.includes(name)) return;
    const strict = new RegExp(`${name.length > 1 ? "" : "(^|[^一-龠]|立)"}${name}(高校|高等学校|の|は|$)`).test(rest);
    const found = strict ? rows : name.length > 1 ? rows.filter((row) => row.pref === ANA_CHIBA) : [];
    if (!found.length) return;
    rest = rest.split(name).join("　");
    if (!hits.some((group) => found.includes(group[0]))) hits.push(found);
  });
  return hits;
}

// 質問の中の都道府県。「千葉県」「北海道」か、「千葉の高校」の形。「千葉のスマホ」は学校名（千葉高校）として読む
const PREF_WORDS = GEO_PREFS.map(([code, name]) => ({ code, name, base: name.replace(/[都府県]$/, "") }));
function findPref(q) {
  const full = PREF_WORDS.find((row) => q.includes(row.name));
  if (full) return { pref: full.code, rest: q.replace(full.name, "　") };
  const base = PREF_WORDS.find((row) => new RegExp(`${row.base}の(学校|高校|校則)`).test(q));
  return base ? { pref: base.code, rest: q.replace(base.base, "　") } : { pref: 0, rest: q };
}

function findValue(item, q) {
  // 長い値から見る（「一部可」と「一部」、「求めない」と「求める」を取り違えない）
  return item.values.slice().sort((a, b) => b.length - a.length).find((value) => q.includes(norm(value))) || "";
}

function itemPath(item, pref, openValue) {
  return `#/${distPath(item.id, { pref, openValue })}`;
}

function findHref(item, value, pref) {
  return `#/${findPath({ [item.id]: [value] }, "", pref)}`;
}

function schoolList(rows) {
  const names = rows.slice(0, 10).map(shortName).join("、");
  return rows.length > 10 ? `${names} ほか${rows.length - 10}校` : names;
}

function scopeText(item, pref) {
  return `${prefName(pref)}の${schoolsFor(item, pref).length}校`;
}

function sharesLine(item, pref) {
  const parts = item.values
    .map((value) => ({ value, count: countOf(item, value, pref) }))
    .filter((part) => part.count > 0)
    .map((part) => `${part.value} ${part.count}校`);
  return `${scopeText(item, pref)}のうち、${parts.join("・")}です。`;
}

function answerItem(item, q, pref) {
  if (!schoolsFor(item, pref).length) {
    return { lines: [`${prefName(pref)}の「${item.label}」は、まだ集めていません。`], links: [{ label: "全国の分布を見る", href: itemPath(item, 0) }] };
  }
  const value = findValue(item, q);
  if (value) {
    const rows = matchingSchools({ [item.id]: [value] }, "", pref);
    return {
      lines: rows.length
        ? [`「${item.label}」が「${value}」の学校は、${scopeText(item, pref)}のうち${rows.length}校です（${schoolList(rows)}）。`]
        : [`「${item.label}」が「${value}」の学校は、${scopeText(item, pref)}の中にはありません。`],
      links: [
        rows.length ? { label: "この条件で探す", href: findHref(item, value, pref) } : null,
        { label: `「${item.label}」の分布を見る`, href: itemPath(item, pref) }
      ].filter(Boolean)
    };
  }
  const lines = [`「${item.label}」は、${sharesLine(item, pref)}`, item.data ? eduHint(item.data, schoolsIn(pref)) : item.hint];
  if (item.data) lines.push("数値の大きい順の一覧や順位は出していません。分布の画面で、1校ずつの位置を見られます。");
  if (item.values.includes("書いていない")) lines.push("「書いていない」は、自由という意味ではありません。文書に書かれていない、という値です。");
  if (item.standard && (pref === ANA_CHIBA || !HAS_DRAFT)) lines.push(`外の基準：${item.standard.text}（${item.standard.source}）`);
  return { lines, links: [{ label: "分布を見る", href: itemPath(item, pref) }] };
}

function answerSchoolData(row, item) {
  const edu = item.data;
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

async function whereLine(row, item) {
  try {
    const where = (await loadSchoolDetail(row.schoolId)).evidence[item.id];
    return where ? `根拠の場所：${row.docTitle} ${where}` : "文書の中に、この項目にあたる箇所はありません。";
  } catch (error) {
    console.error(error);
    return "根拠の場所は読み込めませんでした。時間をおいて、もう一度聞いてください。";
  }
}

async function answerSchoolItem(row, item) {
  if (item.data) return answerSchoolData(row, item);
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

function answerSchool(row) {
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

const TOPICS = [
  {
    test: /おすすめ|オススメ|いい学校|良い学校|一番|ランキング|順位|ゆるい|厳しい|きびしい|どこがいい|偏差値|入りやすい|難しい|上位|トップ/,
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
        "ヘッダーの「並べる」から一覧を開き、2校以上で「並べて見る」を押すと、学校を列、項目を行にした表が出ます。校則は、はじめは値が違う項目だけを出します。その下に、生徒数や倍率、進路などの学校のデータも並びます。"
      ],
      links: [{ label: "並べる学校を探す", href: "#/find" }]
    })
  },
  {
    test: /探|条件|絞/,
    answer: () => ({
      lines: [
        "トップの画面で項目と値を選ぶと、選んだ項目をすべて満たす学校が出ます。同じ項目で値を複数選ぶと、どれかに当てはまる学校が出ます。",
        "選んだ条件は画面のアドレスに残るので、そのまま人に送れます。"
      ],
      links: [{ label: "トップを開く", href: "#/find" }]
    })
  },
  {
    test: /反応|このままでいい|見直したい|投票|押す/,
    answer: () => ({
      lines: [
        "「地毛証明＝求める」のような、項目と値の組み合わせに「このままでいい」「見直したい」を押せます。押したあと、その項目の分布の画面で、ほかの人の割合が見られます。",
        "人数と割合は、見本の数に、押された反応を足したものです。学校の校則1つずつには押せません。サーバーに送るのは、どの決まりにどちらを押したかと、同じブラウザからの分を二重に数えないためのランダムな番号だけです。名前などは送りません。自分がどれを押したかは、このブラウザに残ります。"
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
        "「このままでいい」「見直したい」の人数と割合は、見本の数に、押された反応を足したものです。"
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
    test: /^(こんにちは|こんばんは|おはよう|はじめまして|ありがとう|どうも)/,
    answer: () => ({ lines: ["どういたしまして。項目名（地毛証明、スマホ、アルバイトなど）か、学校名を入れてください。"], links: [] })
  }
];

function fallback() {
  const examples = ["地毛証明", "スマホ", "アルバイト", "下着の色"];
  return {
    lines: [
      "すみません、この質問にはお答えできませんでした。ここでは、この画面にあるデータから、項目の分布や学校の値を答えます。",
      `項目名（${examples.join("、")}など）や、学校名（${schoolList(SCHOOLS.slice(0, 3))}など）を入れてみてください。`,
      "入力した質問は、どこにも送っていません。"
    ],
    links: [{ label: "項目の一覧を見る", href: "#/items" }]
  };
}

// 同じ名前の学校が複数ある：1校に決めず、県名を付けて選んでもらう
function answerSameName(rows) {
  const shown = rows.slice(0, 10);
  return {
    lines: [`「${callName(rows[0])}」は${rows.length}校あります。都道府県の名前を付けて聞くと、1校に絞れます（例：「${prefName(rows[0].pref)}の${callName(rows[0])}」）。`],
    links: shown.map((row) => ({ label: `${prefName(row.pref)}　${row.name}`, href: `#/school/${row.id}` }))
  };
}

export async function answer(text) {
  const q = norm(text);
  const items = findItems(q);
  const { pref, rest } = findPref(q);
  const schools = findSchools(rest, pref);
  if (schools.length && schools[0].length > 1) return answerSameName(schools[0]);
  if (schools.length && items.length) return answerSchoolItem(schools[0][0], items[0]);
  if (items.length && !/並べ|比べ|比較/.test(q)) {
    const first = answerItem(items[0], q, pref);
    if (items.length > 1) first.lines.push(`ほかに「${items.slice(1, 3).map((item) => item.label).join("」「")}」も見つかりました。1つずつ聞くと、分布を答えます。`);
    return first;
  }
  if (schools.length) return answerSchool(schools[0][0]);
  const topic = TOPICS.find((t) => t.test.test(text.normalize("NFKC")));
  return topic ? topic.answer() : fallback();
}
