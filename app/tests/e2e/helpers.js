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

export const SCHOOLS = edu.map((row) => {
  const rule = rules.find((r) => r.school_code === row.A05 && r.course === row.E01);
  const e = enrollment.find((r) => r["学校名"] === row.A06);
  const a = admission.filter((r) => r["学校名"] === row.A06);
  const sum = (key) => a.reduce((n, r) => n + Number(r[key]), 0);
  const has = row.A08.includes("全日制"); // 全日制の無い3校は、数値をすべて「データなし」にする決まり
  const v = (text) => has ? text : NO_DATA;
  const month = row.D01 && `${row.D01.slice(0, 4)}年${Number(row.D01.slice(5))}月卒`;
  const no = rule.school_no;
  return {
    code: row.A05, fullName: row.A06, name: row.A07 + "高校", no, course: rule.course, rule,
    id: no.replace(/^定/, "teiji-").replace(/^通/, "tsushin-"),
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
    rules: RULE_IDS.map((id) => ({ "": "確かめられない", "抽象的な表現のみ": "あいまい" })[rule[id]] ?? rule[id])
  };
});
export const schoolOf = (name) => SCHOOLS.find((s) => s.name === name);

export const REST = "**/rest/schools*";
export const DETAIL = "**/rest/school_rules*";
export const local = JSON.parse(readFileSync(new URL("../../amplify.local.json", import.meta.url), "utf8")).local;

// API を直接呼ぶときの公開キー。値は書かず、動いている画面が使っているものを読む（画面と同じ権限で試すことになる）
async function readKey() {
  const code = await (await fetch((process.env.E2E_BASE_URL || "http://localhost:5173") + "/src/api/client.js")).text();
  const found = code.match(/hpk_[\w.-]+/);
  if (!found) throw new Error("画面のサーバーに公開キーがありません（aws amplifygen3 local run で起動してください）");
  return found[0];
}
export const HEADERS = { apikey: await readKey(), "Content-Type": "application/json" };

export async function open(page, path = "find") {
  await page.goto("/#/" + path);
  await page.locator("#root h1").first().waitFor({ state: "attached", timeout: 15_000 });
}

// 学校の画面の表を、項目名 → 値 で読む
export async function readSchool(page) {
  await page.locator(".rule-table:not(.edu-table)").first().waitFor({ timeout: 15_000 }); // 校則は、開いたあとに DB から届く
  return page.evaluate(() => ({
    title: document.querySelector("#root h1").textContent,
    items: Object.fromEntries([...document.querySelectorAll(".edu-table tbody tr:not(.edu-ghead)")].map((tr) => [
      tr.querySelector("th").textContent.trim(), tr.querySelector(".r-val > .edu-val, .r-val > .val-none").textContent])),
    marks: [...document.querySelectorAll(".edu-table .edu-mark")].map((el) => el.textContent),
    rules: [...document.querySelectorAll(".rule-table:not(.edu-table) tbody .r-val")].map((td) => td.textContent),
    info: Object.fromEntries([...document.querySelectorAll(".info > div")].map((d) => [d.querySelector("dt").textContent, d.querySelector("dd").textContent])),
    links: [...document.querySelectorAll(".info a")].map((el) => el.getAttribute("href"))
  }));
}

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
