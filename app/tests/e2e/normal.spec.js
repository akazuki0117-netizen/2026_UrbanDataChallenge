import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  ALL, DETAIL, HEADERS, HIDDEN_LEDGER, HOKKAIDO, HOKKAIDO_ROWS, LEDGER, NATIONAL, NO_DATA, PERMITTED, PUBLIC_NATIONAL, PUBLIC_PREFS, REST, RULE_IDS, RULE_PREF_COUNT, SCHOOLS,
  allNames, findTotal, hasHokkaido, hasRules, local, onlyPrefs, open, readSchool, rewrite, schoolOf
} from "./helpers.js";

const total = (page) => page.locator(".find-total");
const inPref = (list, pref) => list.filter((s) => s.pref === pref);
const ruleOf = (s, id) => s.rules[RULE_IDS.indexOf(id)];
const id = (name) => schoolOf(name).id;
const sorted = (list) => [...list].sort();

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
});
test.afterEach(() => expect(errors, "ブラウザのエラー").toEqual([]));

test("N01 検索で千葉県を選ぶと、校則のある119校が CSV と同じ学校名で並び、校則の無い学校は出ない", async ({ page }) => {
  await open(page, "find/pref=12");
  await expect(total(page)).toHaveText(findTotal(inPref(LEDGER, 12).length));
  expect(sorted(await allNames(page, { ruled: true }))).toEqual(sorted(SCHOOLS.map((s) => s.name)));
  await open(page, "find/pref=12");
  expect(await allNames(page)).toHaveLength(inPref(LEDGER, 12).length);
});

const PARTS = 4;
for (let part = 0; part < PARTS; part++) {
  test(`N02-${part + 1} 学校の画面：学校名・学校の基本情報11項目・校則18項目・文書の情報が CSV と一致（千葉県119校を${PARTS}つに分けた ${part + 1}）`, async ({ page }) => {
    await open(page);
    const bad = [];
    const targets = SCHOOLS.filter((_, i) => i % PARTS === part);
    for (const s of targets) {
      await page.evaluate((id) => { location.hash = "#/school/" + id; }, s.id);
      await expect(page.locator("#root h1").first()).toHaveText(s.fullName);
      const got = await readSchool(page);
      const check = (label, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push([s.name, label, "画面", a, "CSV", b]); };
      for (const [label, value] of Object.entries(s.items)) check(label, got.items[label], value);
      check("項目の数", Object.keys(got.items).length, 11);
      check("校則", got.rules, s.rules);
      check("確認日", got.info["確認日"], s.rule.checked_on);
      check("文書の種類", got.info["文書の種類"], s.rule.doc_title || "文書が見つからない");
      check("リンク（許諾の返事待ち）", [got.links, got.info["校則の文書"], got.info["掲載先"]], [[], "許諾申請中のため未掲載", "許諾申請中のため未掲載"]);
      if (s.month) check("卒業年月", got.marks.includes(s.month), true);
    }
    expect(targets.length).toBeGreaterThan(28);
    expect(bad).toEqual([]);
  });
}

test("N03 全日制の値が無い学校は、数値が「データなし」。全日制の校則が無い学校は出さない", async ({ page }) => {
  await open(page, "school/" + id("佐倉南高校"));
  const { items } = await readSchool(page);
  expect(Object.values(items).filter((v) => v === NO_DATA)).toHaveLength(9);
  expect(items["学区"]).toMatch(/^第\d学区$/);
  for (const name of ["千葉県立松戸南高等学校", "千葉県立千葉大宮高等学校"]) {
    await open(page, "school/n" + HIDDEN_LEDGER.find((s) => s.fullName === name).code);
    await expect(page.getByRole("alert")).toContainText("見つかりませんでした");
    await expect(page.locator(".rule-table")).toHaveCount(0);
  }
});

test("N04 学校名で絞り込み、学校の画面を開ける", async ({ page }) => {
  await open(page, "find/pref=12");
  await page.fill("#q", "佐倉南");
  await page.getByRole("button", { name: "絞り込む" }).click();
  await expect(page.locator(".school-row")).toHaveCount(1);
  await page.locator(".t-name button").click();
  await expect(page.locator("#root h1").first()).toHaveText("千葉県立佐倉南高等学校");
});

test("N05 当てはまらない学校名では、0校と出る", async ({ page }) => {
  await open(page, "find/pref=12/q=" + encodeURIComponent("存在しない学校"));
  await expect(total(page)).toHaveText(findTotal(0));
  await expect(page.getByText("当てはまる学校はありません。")).toBeVisible();
});

test("N06 学区で絞り込んだ学校が、CSV と一致する", async ({ page }) => {
  await open(page, "find/pref=12/A14=" + encodeURIComponent("第2学区"));
  const want = SCHOOLS.filter((s) => s.items["学区"] === "第2学区").map((s) => s.name).sort();
  expect((await allNames(page)).sort()).toEqual(want);
});

test("N07 分布：全項目で、内訳の合計が全校になる。校則は、値ごとの校数も CSV と一致する", async ({ page }) => {
  await open(page);
  const bad = [];
  for (const item of [...RULE_IDS, "A14", "B01", "B04", "B08", "C02", "C04", "D03", "D05", "D06", "D08"]) {
    const rule = RULE_IDS.includes(item);
    const size = rule ? ALL.length : SCHOOLS.length;
    await page.evaluate((next) => { location.hash = `#/dist/${next}`; }, item);
    await expect(page).toHaveURL(new RegExp(`dist/${item}$`));
    await expect(page.locator(".dist-total")).toHaveText(`${rule ? `${RULE_PREF_COUNT}県の県立高校` : "千葉県立高校"}${size}校の内訳`);
    const keys = await page.locator(".dist-key").evaluateAll((list) => list.map((el) => [el.textContent.trim().split(" ")[0], Number(el.querySelector(".dist-key-n").textContent.match(/\d+/)[0])]));
    expect(keys.reduce((n, [, count]) => n + count, 0), item).toBe(size);
    if (rule) keys.forEach(([value, count]) => { const want = ALL.filter((s) => ruleOf(s, item) === value).length; if (want !== count) bad.push([item, value, count, want]); });
  }
  expect(bad).toEqual([]);
});

test("N08 3校を並べられ、再読み込みしても残る。4校目は足せない", async ({ page }) => {
  const names = ["千葉高校", "生浜高校", "佐倉南高校"];
  for (const name of names) {
    await open(page, "find/pref=12/q=" + encodeURIComponent(name.replace("高校", "")));
    await page.getByRole("button", { name: name + "を並べる", exact: true }).click();
  }
  await open(page, "find/pref=12/p=2");
  await page.locator(".school-row").nth(4).getByRole("button", { name: /3校まで/ }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kosoku-compare")))).toEqual(names.map(id));
  await open(page, "compare");
  await page.reload();
  await expect(page.locator("#root h1").first()).toHaveText("千葉高校・生浜高校・佐倉南高校を並べる");
});

test("N09 分析の地図：千葉県が119校、全国は載せている全校", async ({ page }) => {
  await open(page, "analysis/12");
  await expect(page.locator(".scope-count")).toHaveText("119校");
  await open(page, "analysis");
  await expect(page.locator(".scope-count")).toHaveText(`${ALL.length}校`);
});

test("N10 チャットが学校の値を答える", async ({ page }) => {
  await open(page);
  await page.locator(".chat-launcher").click();
  await page.fill("#chat-input", "佐倉南のアルバイトは？");
  await page.locator(".chat-send").click();
  await expect(page.locator(".chat-log")).toContainText("佐倉南高校の「アルバイト」は「届出制」です。");
});

test("N11 無い学校の ID は、見つからないことを伝えてトップを出す", async ({ page }) => {
  await open(page, "school/zzz");
  await expect(page.getByRole("alert")).toHaveText("このアドレスの画面は見つかりませんでした。トップを表示しています。");
  await expect(page).toHaveTitle(/^校則を、.*KŌSOKU/);
});

test("N12 スマホの幅で、横にはみ出さない", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  for (const path of ["", "find", "school/001", "school/" + PUBLIC_NATIONAL[0].id, "dist/B01", "dist/hair_dye", "compare/001,012", "items", "data", "analysis/12"]) {
    await open(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
});

test("N13 画面の値は API の値：応答を書き換えると、表示も変わり、元の値は出ない", async ({ page }) => {
  await rewrite(page, (rows) => rows.map((row, i) => ({
    ...row, school_name: `検証用学校${i}`, short_name: `検証${i}`, cities: { name: "検証市" }, school_district: "77",
    school_stats: { ...row.school_stats, students_per_teacher: 33.3, university_pct: 44.4 },
    school_courses: row.school_courses.map((item) => ({ ...item, school_course_stats: item.school_course_stats && { ...item.school_course_stats, students: 7777, applicant_ratio: 5.55 } }))
  })));
  await open(page, "find/pref=12");
  const names = await allNames(page);
  expect(names).toHaveLength(inPref(LEDGER, 12).length);
  expect(names.filter((name) => !name.startsWith("検証"))).toEqual([]);
  await open(page, "school/001");
  const { title, items } = await readSchool(page);
  expect(title).toMatch(/^検証用学校/);
  expect(items).toMatchObject({ "所在地（市区町村）": "検証市", "学区": "第77学区", "生徒数": "7,777人", "倍率": "5.55倍", "教員1人当たりの生徒数": "33.3人", "大学進学の割合": "44.4%" });
});

const KEYS = {
  prefectures: "prefecture_code=eq.NONE", cities: "city_code=eq.NONE", schools: "id=eq.-1", school_stats: "school_id=eq.-1",
  school_courses: "id=eq.-1", school_course_stats: "course_id=eq.-1", school_rules: "course_id=eq.-1"
};
// 自動採番の id は、権限の前に別のエラーで断られるので、ほかの列で試す
const COLUMN = { schools: "short_name", school_courses: "course" };
test("N14 API から書き込めない（学校の7つのテーブル）", async ({ request }) => {
  const headers = HEADERS;
  for (const table of ["prefectures", "cities", "schools", "school_stats", "school_courses", "school_course_stats", "school_rules"]) {
    const url = `${local.endpoint}/rest/${table}`;
    const where = "?" + KEYS[table]; // 権限が誤って付いていても、データを変えない条件
    expect((await request.patch(url + where, { headers, data: { [COLUMN[table] || KEYS[table].split("=")[0]]: "x" } })).status(), table).toBe(401);
    expect((await request.delete(url + where, { headers })).status(), table).toBe(401);
    expect((await request.post(url, { headers, data: { [COLUMN[table] || KEYS[table].split("=")[0]]: "x" } })).status(), table).toBe(401);
  }
});

const changed = (data, change) => Array.isArray(data) ? data.map((row) => ({ ...row, ...change })) : { ...data, ...change };
const masterId = async (request, code) => {
  const response = await request.get(`${local.endpoint}/rest/schools?select=id&school_code=eq.${code}`, { headers: HEADERS });
  return (await response.json())[0].id;
};

test("N15 学校の画面の校則・参照先・文書の情報は API の値：応答を書き換えると、表示も変わる", async ({ page, request }) => {
  const school = PUBLIC_NATIONAL.find((s) => s.pref === 22 && !["", "書いていない"].includes(s.rule.hair_dye));
  const asked = [];
  await rewrite(page, (rows) => withRules(rows, () => ({ hair_dye: "自由", makeup: null, accessories: "抽象的な表現のみ", doc_title: "検証文書", checked_on: "2001-02-03" })));
  await page.route(DETAIL, async (route) => {
    asked.push(new URL(route.request().url()).searchParams.get("school_courses.school_id"));
    const response = await route.fetch();
    await route.fulfill({ response, json: changed(await response.json(), { doc_url: "https://example.com/a", list_url: "https://example.com/list", evidence: "hair_dye=p.99" }) });
  });
  await open(page);
  expect(asked, "一覧の画面では詳細を取らない").toEqual([]);
  await open(page, "school/" + school.id);
  const { rules, info, links, where } = await readSchool(page);
  expect(["hair_dye", "makeup", "accessories"].map((item) => rules[RULE_IDS.indexOf(item)])).toEqual(["自由", "確かめられない", "あいまい"]);
  expect([info["文書の種類"], info["確認日"]]).toEqual(["検証文書", "2001-02-03"]);
  expect(links).toEqual(["https://example.com/a", "https://example.com/list"]);
  expect(where[RULE_IDS.indexOf("hair_dye")]).toBe("p.99");
  expect(where.filter((text) => text.includes("p."))).toHaveLength(1);
  expect(new Set(asked), "開いた1校だけ").toEqual(new Set(["eq." + await masterId(request, school.code)]));
});

test("N16 続けて別の学校を開いても、前の学校の校則と参照先が混ざらない", async ({ page, request }) => {
  const [first, second] = [schoolOf("千葉高校"), SCHOOLS.find((s) => ruleOf(s, "motorbike") === "禁止" && s.rules.join() !== schoolOf("千葉高校").rules.join())];
  const slow = `school_id=eq.${await masterId(request, first.code)}&`;
  await page.route(DETAIL, async (route) => {
    const isFirst = route.request().url().includes(slow);
    const response = await route.fetch();
    const json = changed(await response.json(), { doc_url: "https://example.com/a", evidence: `motorbike=p.${isFirst ? 111 : 222}` });
    if (isFirst) await new Promise((done) => setTimeout(done, 1200)); // 先の学校だけ遅らせる
    await route.fulfill({ response, json }).catch(() => {});
  });
  await open(page, "school/" + first.id);
  await page.evaluate((next) => { location.hash = "#/school/" + next; }, second.id);
  await expect(page.locator("#root h1").first()).toHaveText(second.fullName);
  const check = async () => {
    const { rules, where } = await readSchool(page);
    expect(rules).toEqual(second.rules);
    expect(where[RULE_IDS.indexOf("motorbike")]).toBe("p.222");
  };
  await check();
  await page.waitForTimeout(1500);
  await check();
});

test("N17 API が1回に返す行数に上限があっても、全校がそろう", async ({ page }) => {
  await page.route(REST, async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set("limit", "50");
    await route.continue({ url: url.href });
  });
  await open(page, "find/pref=12");
  await expect(total(page)).toHaveText(findTotal(inPref(LEDGER, 12).length));
});

test("N18 検索：校則18項目のすべての値で、絞り込んだ校数が CSV と一致する", async ({ page }) => {
  await open(page);
  const bad = [];
  let checked = 0;
  for (const [index, id] of RULE_IDS.entries()) {
    for (const value of new Set(ALL.map((s) => s.rules[index]))) {
      const want = ALL.filter((s) => s.rules[index] === value).length;
      await page.evaluate((hash) => { location.hash = hash; }, `#/find/${id}=${encodeURIComponent(value)}`);
      await expect(total(page)).toHaveText(findTotal(want)).catch(async () => bad.push([id, value, want, await total(page).innerText()]));
      checked++;
    }
  }
  expect(bad).toEqual([]);
  expect(checked).toBeGreaterThan(50);
});

// 一覧の応答の、画面に出す課程の校則だけを書き換える
const withRules = (rows, change) => rows.map((row) => !hasRules(row) ? row : ({
  ...row, school_courses: row.school_courses.map((item) => item.is_main ? { ...item, school_rules: { ...item.school_rules, ...change(row) } } : item)
}));

test("N19 検索・分布・並べる・分析・チャットの校則は API の値：書き換えると、どれも変わる", async ({ page }) => {
  // 千葉高校だけ「自由」、ほかは「禁止」にする
  await rewrite(page, (rows) => withRules(rows, (row) => ({ hair_dye: row.school_code === schoolOf("千葉高校").code ? "自由" : "禁止", doc_title: "検証文書" })));
  await open(page, "find/hair_dye=" + encodeURIComponent("自由"));
  await expect(total(page)).toHaveText(findTotal(1));
  await expect(page.locator(".school-row .t-name")).toContainText(["検証文書"]);
  const go = (hash) => page.evaluate((next) => { location.hash = next; }, hash);
  await go("#/dist/hair_dye");
  await expect(page.locator(".dist-key", { hasText: "禁止" }).locator(".dist-key-n")).toHaveText(`（${ALL.length - 1}校）`);
  await go(`#/compare/001,${id("千葉女子高校")}`);
  await expect(page.locator("#cmp-r-hair_dye td .sr-only")).toHaveText(["千葉高校：自由", "千葉女子高校：禁止"]);
  await go("#/analysis/12/12100/001");
  await expect(page.locator(".scope-doc").first()).toContainText("検証文書");
  await page.locator(".chat-launcher").click();
  await ask(page, "千葉県の染髪が自由の学校");
  await expect(page.locator(".chat-log")).toContainText("千葉県の県立高校119校のうち1校です（千葉高校）");
});

test("N20 DB に学校を足すと、画面のコードを変えずに出る。校則がまだ無い学校は、校則の数に入れない", async ({ page }) => {
  await page.route(REST, async (route) => {
    const response = await onlyPrefs(route, ["12"]);
    const rows = await response.json();
    const base = rows.find(hasRules);
    const copy = (row, name, rules) => ({
      ...base, id: row, school_code: "TEST" + row, school_name: `千葉県立${name}高等学校`, short_name: name,
      school_courses: base.school_courses.map((item) => ({ ...item, school_no: rules ? "T" + row : null, school_rules: rules && item.school_rules }))
    });
    await route.fulfill({
      response, headers: { ...response.headers(), "content-range": `0-${rows.length + 1}/${rows.length + 2}` },
      json: [...rows, copy(9001, "検証新設", true), copy(9002, "検証未収集", null)]
    });
  });
  const all = inPref(LEDGER, 12).length + 2;
  await open(page, "find/q=" + encodeURIComponent("検証"));
  await expect(total(page)).toHaveText(findTotal(2, all));
  expect(await allNames(page, { ruled: true })).toEqual(["検証新設高校"]);
  await expect(page.locator(".school-row", { hasText: "検証未収集" })).toContainText("校則は掲載なし");
  await page.evaluate(() => { location.hash = "#/dist/hair_dye"; });
  await expect(page.locator(".dist-total")).toContainText("120校の内訳");
  await page.evaluate(() => { location.hash = "#/school/nTEST9001"; });
  await expect(page.locator("#root h1").first()).toHaveText("千葉県立検証新設高等学校");
});

test("N21 並べるとチャットの参照先は API の値で、要るときに、その学校の分だけ取る", async ({ page }) => {
  const asked = new Set();
  await page.route(DETAIL, async (route) => {
    asked.add(new URL(route.request().url()).searchParams.get("school_courses.school_id"));
    const response = await route.fetch();
    await route.fulfill({ response, json: changed(await response.json(), { doc_url: "https://example.com/a", evidence: "motorbike=p.77;part_time_job=p.88" }) });
  });
  const rows = SCHOOLS.filter((s) => ruleOf(s, "motorbike") === "禁止").slice(0, 2);
  await open(page, "compare/" + rows.map((s) => s.id).join());
  await expect(page.locator(".cmp-row").first()).toBeVisible();
  expect(asked.size, "行を開くまでは取らない").toBe(0);
  await page.locator("#cmp-diff").uncheck();
  await page.locator("#cmp-r-motorbike .cmp-item").click();
  await expect(page.locator("#cmp-r-motorbike td")).toContainText(["参照先：p.77", "参照先：p.77"]);
  expect(asked.size).toBe(2);
  await page.locator(".chat-launcher").click();
  await ask(page, "佐倉南のアルバイトは？");
  await expect(page.locator(".chat-log")).toContainText(`参照先：${schoolOf("佐倉南高校").rule.doc_title} p.88`);
  expect(asked.size).toBe(3);
});

for (let part = 0; part < PARTS; part++) test(`N22-${part + 1} 北海道：学校の基本情報11項目と所在地が CSV と一致（198校を${PARTS}つに分けた ${part + 1}）`, async ({ page }) => {
  test.skip(!hasHokkaido, "北海道が非公開");
  await open(page);
  const bad = [];
  for (const s of HOKKAIDO.filter((_, i) => i % PARTS === part)) {
    await page.evaluate((id) => { location.hash = "#/school/" + id; }, "n" + s.code);
    await expect(page.locator("#root h1").first()).toHaveText(s.fullName);
    const got = await page.evaluate(() => ({
      items: Object.fromEntries([...document.querySelectorAll(".edu-table tbody tr:not(.edu-ghead)")].map((tr) => [
        tr.querySelector("th").textContent.trim(), tr.querySelector(".r-val > .edu-val, .r-val > .val-none").textContent])),
      info: document.querySelector(".info").textContent
    }));
    if (JSON.stringify(Object.entries(got.items).sort()) !== JSON.stringify(Object.entries(s.items).sort())) bad.push([s.fullName, got.items, s.items]);
    if (!got.info.includes(s.address)) bad.push([s.fullName, "所在地", got.info]);
  }
  expect(HOKKAIDO).toHaveLength(198);
  expect(bad).toEqual([]);
});

test("N23 分析：公開の県だけを、県ごとに数える", async ({ page }) => {
  await open(page, "analysis/f=data");
  await expect(page.locator(".scope .eyebrow")).toHaveText(new RegExp(`\\s${hasHokkaido ? 2 : 1} / 47都道府県`));
  await expect(page.locator(".scope-count")).toHaveText(`${SCHOOLS.length + (hasHokkaido ? HOKKAIDO.length : 0)}校`);
  await open(page, "analysis/1/f=data");
  await expect(page.locator(".scope-count")).toHaveText(hasHokkaido ? `${HOKKAIDO.length}校` : "このサイトに載せていません");
  await open(page, "analysis");
  await expect(page.locator(".scope .eyebrow")).toHaveText(new RegExp(`\\s${RULE_PREF_COUNT} / 47都道府県`));
});

test("N24 北海道の値は API の値：応答を書き換えると表示も変わり、行が無ければ学校の画面も出さない", async ({ page }) => {
  const { code, fullName } = HOKKAIDO[0];
  await page.route(REST, async (route) => {
    const response = await onlyPrefs(route, ["12"]);
    const rows = HOKKAIDO_ROWS.map((row) => row.school_code !== code ? row : { ...row, school_stats: { ...row.school_stats, students: 7777 } });
    const json = [...await response.json(), ...rows];
    await route.fulfill({ response, headers: { ...response.headers(), "content-range": `0-${json.length - 1}/${json.length}` }, json });
  });
  await open(page, "school/h" + code); // 以前のリンク（h + 学校コード）
  await expect(page.locator("#root h1").first()).toHaveText(fullName);
  await expect(page.locator(".edu-table")).toContainText("7,777人");
  await page.unroute(REST);
  await page.route(REST, async (route) => {
    await route.fulfill({ response: await onlyPrefs(route, ["12"]) });
  });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("見つかりませんでした");
  await expect(page.locator("body")).not.toContainText(fullName);
});

test("N25 API で、都道府県コードをキーに学校を取れる", async ({ request }) => {
  for (const [code, want] of [["01", hasHokkaido ? HOKKAIDO : []], ["12", SCHOOLS], ["22", inPref(PUBLIC_NATIONAL, 22)]]) {
    const response = await request.get(`${local.endpoint}/rest/schools?select=school_code&prefecture_code=eq.${code}`, { headers: HEADERS });
    const codes = (await response.json()).map((row) => row.school_code);
    expect(want.filter((s) => !codes.includes(s.code))).toEqual([]);
    expect(codes.filter((item) => item.slice(2, 4) !== code)).toEqual([]);
  }
});

// 他県の校則を足した応答。千葉高校の校則を写し、染髪だけ「自由」にする
//   北海道：学校のデータがある学校に校則を足す。東京都：学校の基本情報は無い。千葉県の「柏」と同じ名前の学校
const withOthers = async (page) => {
  const code = HOKKAIDO[0].code;
  await page.route(REST, async (route) => {
    // 北海道は CSV から作る（DB で公開かどうかに左右されない）
    const response = await onlyPrefs(route, ["12"]);
    const chiba = await response.json();
    const base = chiba.find(hasRules);
    const rows = [...chiba, ...HOKKAIDO_ROWS];
    const rules = { ...base.school_courses.find((item) => item.is_main).school_rules, hair_dye: "自由", checked_on: null, is_draft: true };
    const json = rows.map((row) => row.school_code !== code ? row : { ...row, school_courses: row.school_courses.map((item) => item.is_main ? { ...item, school_no: "01-001", school_rules: rules } : item) });
    json.push({
      ...base, id: 9101, school_code: "TEST13", school_name: "東京都立柏高等学校", short_name: "柏", school_district: null,
      prefectures: { prefecture_code: "13", name: "東京都", stats_scope: null, stats_source: null }, cities: { city_code: "13101", name: "千代田区" },
      school_stats: null, school_courses: [{ course: "全日制", school_no: "13-001", is_main: true, is_offered: true, school_course_stats: null, school_rules: rules }]
    });
    await route.fulfill({ response, headers: { ...response.headers(), "content-range": `0-${json.length - 1}/${json.length}` }, json });
  });
  // 詳細：DB に校則の行が無い、足した2校の分だけ、千葉高校の行から作る（掲載先と確認日は空）
  const detail = async (route) => {
    const response = await route.fetch();
    const own = await response.json();
    if (response.ok() && (Array.isArray(own) ? own.length : own)) return route.fulfill({ response, json: own });
    const url = new URL(route.request().url());
    url.searchParams.set("school_courses.school_id", "eq." + await masterId(page.request, schoolOf("千葉高校").code));
    const copy = await route.fetch({ url: url.href });
    const change = (row) => ({ ...row, hair_dye: "自由", list_url: null, checked_on: null });
    const data = await copy.json();
    return route.fulfill({ response: copy, json: Array.isArray(data) ? data.map(change) : change(data) });
  };
  await page.route(DETAIL, (route) => detail(route).catch(() => route.abort().catch(() => {}))); // 途中で画面を移ると、応答を受け取れない
};
const ask = async (page, text) => {
  await page.fill("#chat-input", text);
  await page.locator(".chat-send").click();
  await expect(page.locator(".chat-msg.is-user").last()).toContainText(text);
  await expect(page.locator(".chat-send")).toBeEnabled();
  await expect(page.locator(".chat-msg").last()).toHaveClass(/is-bot/);
};

test("N26 他県の校則を足すと、検索は選んだ県だけを、分布は全校を数える", async ({ page }) => {
  await withOthers(page);
  const all = inPref(LEDGER, 12).length + HOKKAIDO.length + 1;
  await open(page, "find");
  await expect(total(page)).toHaveText(findTotal(all, all));
  await page.selectOption("#find-pref", "12");
  await expect(page).toHaveURL(/\/pref=12$/);
  await expect(total(page)).toHaveText(findTotal(inPref(LEDGER, 12).length, all));
  await open(page, "find/pref=13");
  await expect(page.locator(".t-name button")).toHaveText(["柏高校"]);
  const go = (hash) => page.evaluate((next) => { location.hash = next; }, hash);
  const free = SCHOOLS.filter((s) => ruleOf(s, "hair_dye") === "自由").length;
  await go("#/dist/hair_dye");
  await expect(page.locator(".dist-total")).toHaveText("3県の県立高校121校の内訳");
  await expect(page.locator(".dist-key", { hasText: "自由" }).locator(".dist-key-n")).toHaveText(`（${free + 2}校）`);
  // 学校の基本情報の項目は、データを集めていない東京都を分母に入れない
  await go("#/dist/B01");
  await expect(page.locator(".dist-total")).toHaveText("千葉県立高校119校の内訳");
  // 開いた値は、学校の画面から戻っても残る
  await go("#/dist/hair_dye/" + encodeURIComponent("自由"));
  await page.locator(".school-row").first().getByRole("button", { name: /を開く/ }).click();
  await page.locator(".back button").click();
  await expect(page.locator("#dist-list-h")).toContainText("自由の学校");
});

test("N27 他県の校則を足しても、並べるは県名を付けて全校で数え、学校の基本情報は集めた県だけで数える", async ({ page }) => {
  await withOthers(page);
  await open(page, `compare/001,n${HOKKAIDO[0].code},TEST13`);
  await expect(page.locator(".cmp-main .cmp-head-sub .t-sub")).toHaveText(["千葉県", "北海道", "東京都"]);
  await page.locator("#cmp-r-hair_dye .cmp-item").click();
  const value = ruleOf(SCHOOLS[0], "hair_dye");
  const count = (v) => SCHOOLS.filter((s) => ruleOf(s, "hair_dye") === v).length + (v === "自由" ? 2 : 0);
  const cells = page.locator("#cmp-r-hair_dye td");
  await expect(cells).toContainText([value, "自由", "自由"].map((v) => new RegExp(`全体：\\d+%（${count(v)} / 121校）`)));
  await expect(cells.filter({ hasText: "読み込んでいます" })).toHaveCount(0);
  await page.locator("#cmp-r-edu-B01 .cmp-item").click();
  await expect(page.locator("#cmp-r-edu-B01 td")).toContainText([/千葉県の中央値：.*118校/, `${HOKKAIDO[0].items["生徒数"]}千葉県の中央値`, /データなし千葉県だけのデータ/]);
  await open(page, "school/TEST13");
  await expect(page.locator(".page-head .eyebrow")).toHaveText("東京都・13-001・全日制");
  await expect(page.locator(".rule-table:not(.edu-table)").first()).toBeVisible();
  await expect(page.getByText("この学校の基本情報は、まだ集めていません。")).toBeVisible();
});

test("N28 チャット：県名で範囲を絞り、同じ名前の学校は1校に決めない", async ({ page }) => {
  await withOthers(page);
  await open(page);
  await page.locator(".chat-launcher").click();
  const last = page.locator(".chat-msg.is-bot").last();
  await ask(page, "千葉県のスマホの分布");
  await expect(last).toContainText("千葉県の県立高校119校のうち");
  await ask(page, "染髪の分布");
  await expect(last).toContainText("3県の県立高校121校のうち");
  await ask(page, "柏高校の染髪");
  await expect(last).toContainText(`柏高校（千葉県）：染髪・脱色・パーマは「${ruleOf(schoolOf("柏高校"), "hair_dye")}」`);
  await expect(last).toContainText("柏高校（東京都）：染髪・脱色・パーマは「自由」");
  await ask(page, "千葉のアルバイトは？");
  await expect(last).toContainText("千葉高校の「アルバイト」は");
  await ask(page, "大阪府のスマホ");
  await expect(last).toContainText("大阪府の校則は、このサイトに載せていません。");
});

test("N29 全国：載せている学校と、1校ごとの校則18項目の値が、公開OKの県の CSV と一致する", async ({ page }) => {
  await open(page);
  const got = await page.evaluate(async () => (await import("/src/lib/model.js")).SCHOOLS.map((row) => ({ code: row.code, pref: row.pref, draft: row.draft, values: row.values })));
  const others = new Map(got.filter((row) => row.pref !== 12).map((row) => [row.code, row]));
  expect(PUBLIC_NATIONAL.length).toBeGreaterThan(300);
  expect(sorted(others.keys())).toEqual(sorted(PUBLIC_NATIONAL.map((s) => s.code)));
  expect(PUBLIC_NATIONAL.filter((s) => RULE_IDS.some((item, i) => others.get(s.code).values[item] !== s.rules[i])).map((s) => s.fullName)).toEqual([]);
  expect(PUBLIC_NATIONAL.filter((s) => others.get(s.code).draft !== (s.rule.value_status === "AIの値・人の確認前")).map((s) => s.fullName)).toEqual([]);
  // 都道府県の欄の校数は、校則を載せている高校
  const options = await page.locator("#find-pref option").evaluateAll((list) => list.filter((el) => el.value).map((el) => [Number(el.value), Number(el.textContent.replace(/,/g, "").match(/(\d+)校/)[1])]));
  expect(options).toEqual(PUBLIC_PREFS.map((pref) => [pref, inPref(LEDGER, pref).length]));
});

test("N30 全国：分析の地図で他県を選ぶと、その県の校則の割合が出る。どの県も画面が開く", async ({ page }) => {
  await open(page);
  for (const pref of new Set(PUBLIC_NATIONAL.map((s) => s.pref))) {
    await page.evaluate((code) => { location.hash = "#/analysis/" + code; }, pref);
    const n = inPref(PUBLIC_NATIONAL, pref).length;
    await expect(page.locator(".scope-count")).toHaveText(`${n}校`);
    await expect(page.locator(".ana-item").first()).toBeVisible();
  }
});

test("N31 全国：チャットの例と項目名だけの質問を、学校名と取り違えない", async ({ page }) => {
  await open(page);
  const bad = await page.evaluate(async () => {
    const { answer, QUICK } = await import("/src/lib/chat.js");
    const { ITEMS } = await import("/src/lib/model.js");
    const list = QUICK.concat(ITEMS.flatMap((item) => [item.label, `${item.label}の分布`, `${item.label}が${item.values[0]}の学校`]));
    const out = [];
    for (const q of list) {
      const { lines, links } = await answer(q);
      if (links.some((link) => link.href.startsWith("#/school/"))) out.push([q, lines[0]]);
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test("N32 県とページをアドレスに残せる：再読み込みしても同じ学校が並び、条件を変えると1ページ目に戻る", async ({ page }) => {
  const range = page.locator(".pages-range");
  await open(page, "find/pref=12/p=2");
  await expect(range).toHaveText(`21〜40 / ${inPref(LEDGER, 12).length}校`);
  const names = await page.locator(".t-name button").allInnerTexts();
  await page.reload();
  await expect(range).toHaveText(`21〜40 / ${inPref(LEDGER, 12).length}校`);
  expect(await page.locator(".t-name button").allInnerTexts()).toEqual(names);
  await page.locator(".t-name button").first().click();
  await page.locator(".back button").click();
  await expect(range).toContainText("21〜40");
  await page.selectOption("#find-pref", "11");
  await expect(range).toHaveText(`1〜20 / ${inPref(LEDGER, 11).length}校`);
  await expect(page).not.toHaveURL(/p=2/);
  await open(page, "dist/hair_dye/" + encodeURIComponent("禁止") + "/p=2");
  await expect(range).toContainText("21〜");
});

test("N33 市区町村は選んだ県の中だけ：県を変えると、市区町村の条件が外れる", async ({ page }) => {
  await open(page, "find/city=12204");
  await expect(page.locator("#find-pref")).toHaveValue("12"); // 県は市区町村に合わせる
  await expect(total(page)).toHaveText(findTotal(LEDGER.filter((s) => s.city === "12204").length));
  expect(sorted(await allNames(page, { ruled: true }))).toEqual(sorted(SCHOOLS.filter((s) => s.items["所在地（市区町村）"] === "船橋市").map((s) => s.name)));
  const codes = await page.locator("#find-city option").evaluateAll((list) => list.map((el) => el.value).filter(Boolean));
  expect(codes.filter((code) => !code.startsWith("12"))).toEqual([]);
  await page.selectOption("#find-pref", "11");
  await expect(page).not.toHaveURL(/city=/);
  await expect(total(page)).toHaveText(findTotal(inPref(LEDGER, 11).length));
});

test("N34 並べる学校をアドレスで開ける。自分の一覧は、入れかえるまで変わらない", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("kosoku-compare")) localStorage.setItem("kosoku-compare", '["012"]'); });
  await open(page, `compare/001,n${schoolOf("千葉女子高校").code}`); // 「n + 学校コード」でも開ける
  await expect(page.locator("#root h1").first()).toHaveText("千葉高校・千葉女子高校を並べる");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("kosoku-compare")));
  expect(await saved()).toEqual(["012"]);
  await page.getByRole("button", { name: "一覧をこの学校に入れかえる" }).click();
  expect(await saved()).toEqual(["001", id("千葉女子高校")]);
});

test("N36 チャット：市区町村・複数の条件・打ち消し・学校の基本情報が無い県を読む", async ({ page }) => {
  await open(page);
  await page.locator(".chat-launcher").click();
  const last = page.locator(".chat-msg.is-bot").last();
  const count = (test) => SCHOOLS.filter(test).length;
  const inCity = (s) => s.items["所在地（市区町村）"] === "船橋市";
  await ask(page, "船橋市でスマホ禁止の学校");
  const hit = count((s) => inCity(s) && ruleOf(s, "smartphone") === "禁止");
  await expect(last).toContainText(hit ? `船橋市の県立高校${count(inCity)}校のうち${hit}校です` : `船橋市の県立高校${count(inCity)}校の中にはありません`);
  await ask(page, "千葉県でスマホが一部可でバイトが禁止の学校");
  const both = count((s) => ruleOf(s, "smartphone") === "一部可" && ruleOf(s, "part_time_job") === "禁止");
  await expect(last).toContainText(both ? `119校のうち${both}校です` : "119校の中にはありません");
  await ask(page, "千葉県で染髪が禁止ではない学校");
  await expect(last).toContainText("千葉県の県立高校119校のうち、");
  await ask(page, "静岡県の生徒数");
  await expect(last).toContainText("静岡県の学校の基本情報（倍率・生徒数など）は、まだ集めていません。");
  await ask(page, "千葉県立柏高等学校の染髪");
  await expect(last).toContainText("柏高校の「染髪・脱色・パーマ」は");
});

test("N37 千葉県の学校は、県の校則一覧の番号でも「n + 学校コード」でも、同じ画面が開く", async ({ page }) => {
  const { code } = schoolOf("千葉高校");
  for (const path of ["school/001", "school/n" + code]) {
    await open(page, path);
    await expect(page.locator("#root h1").first()).toHaveText("千葉県立千葉高等学校");
    await expect(page.locator(".page-head .eyebrow")).toHaveText("千葉県・12-001・全日制");
    expect((await readSchool(page)).info["所在地"]).toBe("千葉県千葉市");
  }
  await open(page, "find/q=12-001");
  await expect(page.locator(".t-name button")).toHaveText(["千葉高校"]);
  await expect(page.locator(".school-row .t-no").first()).toHaveText("12-001");
});

test("N38 公開キーで読めるのは、公開の県の、校則のある学校の行だけ（学校の7つのテーブル）。フラグは変えられない", async ({ request }) => {
  const get = async (path) => {
    const response = await request.get(`${local.endpoint}/rest/${path}`, { headers: { ...HEADERS, Prefer: "count=exact" } });
    expect(response.ok(), path).toBe(true);
    return { rows: await response.json(), total: Number(response.headers()["content-range"].split("/")[1]) };
  };
  const open_ = PUBLIC_PREFS.map((code) => String(code).padStart(2, "0"));
  expect(PUBLIC_PREFS, "公開は、回答が「公開OK」の県と千葉県だけ").toEqual(PERMITTED);
  expect((await get("prefectures?select=is_public")).rows.filter((row) => row.is_public !== 1)).toEqual([]);
  // 県をたどれる形で全行を数え、公開の県に絞った数と同じこと（下の表も、県をたどれない行が残っていないこと）
  const PATHS = {
    cities: ["", ""], schools: ["", ""], school_stats: ["schools!inner(prefecture_code)", "schools."], school_courses: ["schools!inner(prefecture_code)", "schools."],
    school_course_stats: ["school_courses!inner(schools!inner(prefecture_code))", "school_courses.schools."],
    school_rules: ["school_courses!inner(schools!inner(prefecture_code))", "school_courses.schools."]
  };
  for (const [table, [join, head]] of Object.entries(PATHS)) {
    const all = await get(`${table}?limit=1`);
    expect(all.total, table).toBeGreaterThan(0);
    expect((await get(`${table}?select=${join || "prefecture_code"}&${head}prefecture_code=in.(${open_.join(",")})&limit=1`)).total, table).toBe(all.total);
  }
  const hidden = Array.from({ length: 47 }, (_, i) => String(i + 1).padStart(2, "0")).filter((code) => !open_.includes(code));
  for (const table of ["prefectures", "cities", "schools"]) {
    if (hidden.length) expect((await get(`${table}?prefecture_code=in.(${hidden.join(",")})`)).rows, table).toEqual([]);
  }
  // 学校のフラグ：条件を付けずに読んでも、全日制の校則がある学校だけ
  const shown = LEDGER.filter((s) => PUBLIC_PREFS.includes(s.pref));
  expect((await get("schools?limit=1")).total).toBe(shown.length);
  expect((await get("schools?or=(establishment.neq.公立,establishment.is.null,is_public.neq.1)&limit=1")).total).toBe(0);
  const secret = HIDDEN_LEDGER.filter((s) => PUBLIC_PREFS.includes(s.pref)).map((s) => s.code);
  expect(secret.length).toBeGreaterThan(350);
  for (let i = 0; i < secret.length; i += 100) expect((await get(`schools?school_code=in.(${secret.slice(i, i + 100).join(",")})`)).rows).toEqual([]);
  for (const path of ["prefectures?prefecture_code=eq.NONE", "schools?school_code=eq.NONE"]) { // 権限が誤って付いていても、データを変えない条件
    expect((await request.patch(`${local.endpoint}/rest/${path}`, { headers: HEADERS, data: { is_public: 1 } })).status(), path).toBe(401);
  }
});

test("N39 非公開の県：地図・学校・チャットのどこにも、学校を出さない", async ({ page }) => {
  await page.route(REST, async (route) => { await route.fulfill({ response: await onlyPrefs(route, ["12"]) }); });
  const { code, fullName } = HOKKAIDO[0];
  for (const path of ["analysis/1", "analysis/1/01100", "analysis/1/01100/n" + code, "analysis/11", "analysis/13/f=data"]) {
    await open(page, path);
    await expect(page.locator(".scope-count"), path).toHaveText("このサイトに載せていません");
    await expect(page.locator(".map-pin, .map-dot, .geo-city.is-live"), path).toHaveCount(0);
  }
  for (const path of ["school/n" + code, "school/" + inPref(NATIONAL, 11)[0].id]) {
    await open(page, path);
    await expect(page.getByRole("alert")).toContainText("見つかりませんでした");
    await expect(page.locator("body")).not.toContainText(fullName);
  }
  await page.locator(".chat-launcher").click();
  await ask(page, "北海道の生徒数");
  await expect(page.locator(".chat-msg.is-bot").last()).toContainText("北海道の校則は、このサイトに載せていません。");
});

for (let part = 0; part < PARTS; part++) test(`N40-${part + 1} 他県の学校の画面：学校名・校則18項目・文書の情報・リンクが CSV と一致（公開の6県335校を${PARTS}つに分けた ${part + 1}）`, async ({ page }) => {
  await open(page);
  const bad = [];
  const targets = PUBLIC_NATIONAL.filter((_, i) => i % PARTS === part);
  for (const s of targets) {
    await page.evaluate((next) => { location.hash = "#/school/" + next; }, s.id);
    await expect(page.locator("#root h1").first()).toHaveText(s.fullName);
    const got = await readSchool(page);
    const check = (label, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push([s.fullName, label, "画面", a, "CSV", b]); };
    check("校則", got.rules, s.rules);
    check("文書の種類", got.info["文書の種類"], s.rule.doc_title || "文書が見つからない");
    check("確認日", got.info["確認日"], s.rule.checked_on);
    const docs = s.rule.doc_url.split(";").map((url) => url.trim()).filter((url) => url.startsWith("http"));
    check("文書のリンク", got.links.slice(0, -1), docs);
    if (s.rule.list_url) check("掲載先", got.links.at(-1), s.rule.list_url);
    check("参照先のある値の数", got.where.filter((text) => text !== "—").length, s.rules.filter((v) => !["書いていない", "確かめられない"].includes(v)).length);
  }
  expect(targets.length).toBeGreaterThan(80);
  expect(bad).toEqual([]);
});

test("N41 ダウンロード：利用規約に同意すると全校の CSV になり、リンクは許諾を得た県だけに入る", async ({ page }) => {
  await open(page, "data");
  await page.getByRole("button", { name: `すべて（${ALL.length}校）` }).click();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: /同意してダウンロード/ }).click();
  const text = readFileSync(await (await wait).path(), "utf8");
  const lines = text.replace(/^\uFEFF/, "").trim().split("\r\n");
  expect(lines).toHaveLength(ALL.length + 1);
  for (const s of ALL) {
    const line = lines.find((row) => row.includes(s.code));
    expect(line).toContain(s.pref === 12 ? "文書と照合（人がすべてを読み直してはいない）" : "人の確認前");
    if (s.pref === 12) expect(line).toContain("許諾申請中のため未掲載,許諾申請中のため未掲載," + s.rules.join());
    else expect(line).toMatch(/,https?:[^,]*,/);
    expect(line).toContain(s.rules.join());
  }
});

test("N42 校則の無い公立・私立・国立の学校：クエリで除外し、検索・地図・直接のアドレスのどこにも出さない", async ({ page }) => {
  const urls = [];
  page.on("request", (request) => { if (/\/rest\/schools\?/.test(request.url())) urls.push(new URL(request.url())); });
  await open(page);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) { // 学校のフラグと県のフラグを、どちらもクエリの条件にする
    expect(url.searchParams.get("is_public")).toBe("eq.1");
    expect(url.searchParams.get("prefectures.is_public")).toBe("eq.1");
    expect(url.searchParams.get("select")).toContain("prefectures!inner(");
  }
  const shown = await page.evaluate(async () => (await import("/src/lib/model.js")).FIND_ROWS.map((row) => row.code));
  expect(sorted(shown)).toEqual(sorted(LEDGER.filter((s) => PUBLIC_PREFS.includes(s.pref)).map((s) => s.code)));
  const secret = HIDDEN_LEDGER.filter((s) => PUBLIC_PREFS.includes(s.pref));
  const samples = ["私立", "国立"].map((est) => secret.find((s) => s.establishment === est));
  for (const name of ["埼玉県立妻沼高等学校", "千葉県立松戸南高等学校"]) samples.push(secret.find((s) => s.fullName === name)); // 校則が無い公立と、定時制の校則だけの公立
  for (const { code, fullName, pref, city } of samples) {
    await open(page, "find/q=" + encodeURIComponent(fullName));
    await expect(total(page), fullName).toHaveText(findTotal(0));
    for (const path of ["school/n" + code, `analysis/${pref}/${city}/n${code}`]) {
      await open(page, path);
      await expect(page.locator("#root"), path).not.toContainText(fullName.replace("高等学校", ""));
    }
    await open(page, "school/n" + code);
    await expect(page.getByRole("alert")).toContainText("見つかりませんでした");
  }
  for (const pref of PUBLIC_PREFS) { // 「—」の行（校則の無い学校）が、どの県にも無い
    await open(page, "find/pref=" + pref);
    await expect(page.locator(".school-row").first()).toBeVisible();
    await expect(page.locator("#root")).not.toContainText(/対象外|校則は掲載なし/);
    expect((await page.locator(".school-row .t-no").allInnerTexts()).filter((s) => s.trim() === "—")).toEqual([]);
  }
});
