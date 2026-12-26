/* 期待する値は、アプリのコードを通さず、元の CSV から直接作る */
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";

const DATASET = new URL("../../../analysis/dataset/", import.meta.url);

function parseCsv(name) {
  const text = readFileSync(new URL(name, DATASET), "utf8").replace(/^\uFEFF/, "");
  const rows = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += c; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  return rows.filter((row) => row.length > 1);
}
const objects = ([head, ...rows]) => rows.map((row) => Object.fromEntries(head.map((key, i) => [key, row[i]])));

const [codes, , ...eduRows] = parseCsv("chiba-hs-edu/CHIBA-HS-EDU-2026.csv");
const edu = eduRows.map((row) => Object.fromEntries(codes.map((code, i) => [code, row[i]])));
const rules = objects(parseCsv("chiba-kousoku-data/kousoku_items.csv"));
const enrollment = objects(parseCsv("chiba-high-schools-data/06_enrollment_by_program.csv")).filter((r) => r["課程"] === "全日制");
const admission = objects(parseCsv("chiba-high-schools-data/12_admissions_by_department.csv")).filter((r) => r["課程"] === "全日制");

export const RULE_IDS = [
  "reason_stated", "revision_procedure", "student_voice", "penalty_stated", "jige_shomei", "hair_dye", "black_dye", "hairstyle",
  "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories", "smartphone", "part_time_job", "motorbike", "club_required"
];

export const NO_DATA = "データなし";
// 小数の四捨五入は整数で行う（1.125 → 1.13）
function round(numerator, denominator, digits) {
  const scale = 10 ** digits;
  return (Math.floor((2 * numerator * scale + denominator) / (2 * denominator)) / scale).toFixed(digits);
}
const show = (raw, digits, unit) => raw === "" ? NO_DATA : Number(raw).toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + unit;

const ruleValues = (row) => RULE_IDS.map((id) => ({ "": "確かめられない", "抽象的な表現のみ": "あいまい" })[row[id]] ?? row[id]);
// 千葉県：サイトは全日制の校則として見せるので、全日制の校則がある学校だけ
export const SCHOOLS = edu.filter((row) => row.E01 === "全日制").map((row) => {
  const rule = rules.find((r) => r.school_code === row.A05 && r.course === row.E01);
  const e = enrollment.find((r) => r["学校名"] === row.A06);
  const a = admission.filter((r) => r["学校名"] === row.A06);
  const sum = (key) => a.reduce((n, r) => n + Number(r[key]), 0);
  const has = row.A08.includes("全日制"); // 全日制の値が無い学校は、数値をすべて「データなし」にする決まり
  const v = (text) => has ? text : NO_DATA;
  const month = row.D01 && `${row.D01.slice(0, 4)}年${Number(row.D01.slice(5))}月卒`;
  return {
    code: row.A05, pref: 12, fullName: row.A06, name: row.A07 + "高校", course: rule.course, rule,
    id: rule.school_no, // アドレスは県の校則一覧の番号
    items: {
      "所在地（市区町村）": row.A04,
      "学区": `第${row.A14}学区`,
      "生徒数": v(e ? show(e["生徒数"], 0, "人") : NO_DATA),
      "女子生徒の割合": v(e ? show(round(Number(e["女子数"]) * 100, Number(e["生徒数"]), 2), 1, "%") : NO_DATA),
      "教員1人当たりの生徒数": v(show(row.B08, 1, "人")),
      "募集人員": v(a.length ? show(String(sum("募集人員")), 0, "人") : NO_DATA),
      "倍率": v(a.length ? round(sum("志願者確定数"), sum("募集人員"), 2) + "倍" : NO_DATA),
      "大学進学の割合": v(show(row.D03, 1, "%")),
      "専修学校進学の割合": v(show(row.D05, 1, "%")),
      "就職の割合": v(show(row.D06, 1, "%")),
      "部活動の加入率": v(show(row.D08, 1, "%"))
    },
    month: has && row.D03 ? month : "",
    rules: ruleValues(rule)
  };
});
// 北海道：校則はまだ無く、学校のデータだけ。画面に出すのは全日制のある学校
const [hkCodes, , ...hkRows] = parseCsv("hokkaido-hs-edu/HOKKAIDO-HS-EDU-2026.csv");
const hkAll = hkRows.map((row) => Object.fromEntries(hkCodes.map((code, i) => [code, row[i]])));
// 定時制・通信制だけの学校。校則があるときだけ、数値を「データなし」にして数に入れる（千葉県の3校と同じ）
export const HOKKAIDO_PART_TIME = hkAll.filter((row) => !row.A08.includes("全日制")).map((row) => row.A05);
export const HOKKAIDO = hkAll.filter((row) => row.A08.includes("全日制")).map((row) => ({
  code: row.A05, fullName: row.A06, address: row.A10,
  items: {
    "所在地（市区町村）": row.A04, "学区": row.A14,
    "生徒数": show(row.B01, 0, "人"), "女子生徒の割合": NO_DATA, "教員1人当たりの生徒数": NO_DATA,
    "募集人員": show(row.C02, 0, "人"), "倍率": NO_DATA,
    "大学進学の割合": show(row.D03, 1, "%"), "専修学校進学の割合": show(row.D05, 1, "%"), "就職の割合": show(row.D06, 1, "%"), "部活動の加入率": NO_DATA
  }
}));
// 北海道の学校の、一覧の応答と同じ形の行（校則は無し）。北海道が非公開の DB でも、2つ以上の県があるときの画面を確かめるために使う
const number = (raw) => raw === "" ? null : Number(raw);
export const HOKKAIDO_ROWS = hkAll.filter((row) => row.A08.includes("全日制")).map((row, i) => ({
  id: 8001 + i, school_code: row.A05, school_name: row.A06, short_name: null, address: row.A10, school_district: row.A14 || null,
  latitude: number(row.A11), longitude: number(row.A12), cities: { city_code: row.A03 || "01100", name: row.A04 },
  prefectures: { prefecture_code: "01", name: "北海道", stats_scope: "学校全体", stats_source: "北海道教育委員会 Kitapath の値（たたき台）" },
  school_stats: {
    students: number(row.B01), admission_openings: number(row.C02), graduation_month: row.D01 || null,
    university_pct: number(row.D03), vocational_school_pct: number(row.D05), employment_pct: number(row.D06)
  },
  establishment: "公立", branch: "本校",
  school_courses: row.A08.split("・").map((course) => ({ course, school_no: null, is_main: course === "全日制", is_offered: true, school_course_stats: null, school_rules: null }))
}));
// 他県の校則：公開OKの県の、読めた範囲が書いてある行。定時制・通信制の文書から値を付けた10校は、載せない
const NOT_FULL_TIME = [
  "D121220100090", "D121220200053", "D122210000288", "D122210000607", "D124210050169", "D124210050294", "D124210050436", "D130210000288", "D130210000340", "D130210000377"
];
export const NATIONAL = objects(parseCsv("national-kousoku-data/kousoku_items.csv"))
  .filter((row) => row.permission === "公開OK" && row.prefecture_code !== "12" && ["", "全日制"].includes(row.course) && ["全部", "一部"].includes(row.coverage_status) && !NOT_FULL_TIME.includes(row.school_code))
  .map((row) => ({ code: row.school_code, id: row.school_code, pref: Number(row.prefecture_code), fullName: row.school_name, rules: ruleValues(row), rule: row }));
// 公開してよい県：回答が「公開OK」の県と、千葉県
export const PERMITTED = [...objects(parseCsv("national-kousoku-data/prefecture_permission.csv")).filter((row) => row.permission === "公開OK").map((row) => Number(row.prefecture_code)), 12].sort((a, b) => a - b);
// 全国の台帳（国立・公立・私立のすべての高校）。画面に出すのは、全日制の校則がある学校だけ（LEDGER）で、ほかは公開フラグが 0（HIDDEN_LEDGER）
const ledgerAll = objects(parseCsv("national-school-master/school_master.csv"))
  .map((row) => ({ code: row.school_code, pref: Number(row.prefecture_code), fullName: row.school_name, establishment: row.establishment_type, city: row.municipality_code }));
const ruledCodes = new Set([...SCHOOLS, ...NATIONAL].map((s) => s.code));
export const LEDGER = ledgerAll.filter((s) => ruledCodes.has(s.code));
export const HIDDEN_LEDGER = ledgerAll.filter((s) => !ruledCodes.has(s.code));
export const schoolOf = (name) => SCHOOLS.find((s) => s.name === name);

export const REST = "**/rest/schools*";
export const DETAIL = "**/rest/school_rules*";
export const local = JSON.parse(readFileSync(new URL("../../amplify.local.json", import.meta.url), "utf8")).local;

// API を直接呼ぶときの公開キー。値は書かず、動いている画面が使っているものを読む（画面と同じ権限で試すことになる）
async function readKey() {
  const code = await (await fetch((process.env.E2E_BASE_URL || "http://localhost:5173") + "/src/api/client.ts")).text();
  const found = code.match(/hpk_[\w.-]+/);
  if (!found) throw new Error("画面のサーバーに公開キーがありません（aws amplifygen3 local run で起動してください）");
  return found[0];
}
export const HEADERS = { apikey: await readKey(), "Content-Type": "application/json" };

export async function open(page, path = "find") { // 「#/」だけのときは、トップ（サイトの紹介）
  await page.goto("/#/" + path);
  await page.locator("#root h1").first().waitFor({ state: "attached", timeout: 15_000 });
}

// 検索結果の校数。全体は、公開の県の、校則を載せている高校
export const findTotal = (n, all = LEDGER.filter((s) => PUBLIC_PREFS.includes(s.pref)).length) => `検索結果 ${n.toLocaleString("ja-JP")} / ${all.toLocaleString("ja-JP")}校`;

// 学校の一覧の学校名を、最後のページまで読む（1ページに20校）。ruled なら、校則のある学校（選ぶ欄がある行）だけ
export async function allNames(page, { ruled = false } = {}) {
  await page.locator(".t-name button").first().waitFor();
  const names = [];
  for (;;) {
    names.push(...await page.locator(`.school-row${ruled ? ":has(.pick-box)" : ""} .t-name button`).allInnerTexts());
    const next = page.getByRole("button", { name: "次へ" });
    if (!await next.count() || await next.isDisabled()) return names;
    const first = await page.locator(".t-name button").first().innerText();
    await next.click();
    await expect(page.locator(".t-name button").first()).not.toHaveText(first);
  }
}

// 学校の画面の表を、項目名 → 値 で読む
export async function readSchool(page) {
  await page.locator(".rule-table:not(.edu-table)").first().waitFor({ timeout: 15_000 });
  await expect(page.locator(".r-where").filter({ hasText: "読み込んでいます" })).toHaveCount(0, { timeout: 15_000 }); // 参照先とリンクは、開いたあとに DB から届く
  return page.evaluate(() => ({
    title: document.querySelector("#root h1").textContent,
    items: Object.fromEntries([...document.querySelectorAll(".edu-table tbody tr:not(.edu-ghead)")].map((tr) => [
      tr.querySelector("th").textContent.trim(), tr.querySelector(".r-val > .edu-val, .r-val > .val-none").textContent])),
    marks: [...document.querySelectorAll(".edu-table .edu-mark")].map((el) => el.textContent),
    rules: [...document.querySelectorAll(".rule-table:not(.edu-table) tbody .r-val")].map((td) => td.textContent),
    where: [...document.querySelectorAll(".rule-table:not(.edu-table) tbody .r-where")].map((td) => td.textContent),
    info: Object.fromEntries([...document.querySelectorAll(".info > div")].map((d) => [d.querySelector("dt").textContent, d.querySelector("dd").textContent])),
    links: [...document.querySelectorAll(".info a")].map((el) => el.getAttribute("href"))
  }));
}

// 公開の県のコード（公開フラグ is_public が 1 の県だけが、公開キーで読める）
export const PUBLIC_PREFS = (await (await fetch(`${local.endpoint}/rest/prefectures?select=prefecture_code&order=prefecture_code`, { headers: HEADERS })).json()).map((row) => Number(row.prefecture_code));
export const hasHokkaido = PUBLIC_PREFS.includes(1);
// 他県の校則のうち、公開の県のもの
export const PUBLIC_NATIONAL = NATIONAL.filter((s) => PUBLIC_PREFS.includes(s.pref));
export const ALL = [...SCHOOLS, ...PUBLIC_NATIONAL]; // 画面に校則を出す全校
export const RULE_PREF_COUNT = new Set(ALL.map((s) => s.pref)).size;

// 一覧の応答を、いくつかの県だけにする（1回の応答に収まり、書き換えたときに総数を合わせやすい）
export function onlyPrefs(route, codes) {
  const url = new URL(route.request().url());
  url.searchParams.set("prefecture_code", `in.(${codes.join(",")})`);
  return route.fetch({ url: url.href });
}

// 一覧の応答の行が、校則のある学校か
export const hasRules = (row) => row.school_courses.some((item) => item.is_main && item.school_rules);

// API の応答を書き換えて返す
export async function rewrite(page, change) {
  await page.route(REST, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: change(await response.json()) });
  });
}

// エラーの画面だけが出ていて、学校のデータが1つも無いこと
export async function expectOnlyError(page, timeout = 8_000) {
  await expect(page.getByRole("alert")).toBeVisible({ timeout });
  const text = (await page.locator("body").innerText()).replace(/\s+/g, "");
  expect(text).toBe("学校のデータを読み込めませんでした時間をおいて、もう一度読み込んでください。もう一度読み込む");
  expect(await page.locator(".school-row, .edu-table, .rule-table, .dist-chart, .data-table, svg, .chat").count()).toBe(0);
}
