import { expect, test } from "@playwright/test";
import { DETAIL, HEADERS, NO_DATA, REST, RULE_IDS, SCHOOLS, local, open, readSchool, rewrite, schoolOf } from "./helpers.js";

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
});
test.afterEach(() => expect(errors, "ブラウザのエラー").toEqual([]));

test("N01 トップに121校が、CSV と同じ学校名で並ぶ", async ({ page }) => {
  await open(page);
  await expect(page.locator(".find-total")).toHaveText("121 / 121校");
  expect((await page.locator(".t-name button").allInnerTexts()).sort()).toEqual(SCHOOLS.map((s) => s.name).sort());
});

const PARTS = 4;
for (let part = 0; part < PARTS; part++) {
  test(`N02-${part + 1} 学校の画面：学校名・学校のデータ11項目・校則18項目・文書の情報が CSV と一致（121校を${PARTS}つに分けた ${part + 1}）`, async ({ page }) => {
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
      check("リンク", got.links, [...s.rule.doc_url.split(";").filter(Boolean), s.rule.list_url]);
      if (s.month) check("卒業年月", got.marks.includes(s.month), true);
    }
    expect(targets.length).toBeGreaterThan(29);
    expect(bad).toEqual([]);
  });
}

test("N03 全日制の値が無い3校は、数値が「データなし」", async ({ page }) => {
  for (const name of ["松戸南高校", "千葉大宮高校", "佐倉南高校"]) {
    await open(page, "school/" + schoolOf(name).id);
    await expect(page.locator("#root h1").first()).toHaveText(schoolOf(name).fullName);
    const { items } = await readSchool(page);
    expect(Object.values(items).filter((v) => v === NO_DATA)).toHaveLength(9);
    expect(items["学区"]).toMatch(/^第\d学区$/);
  }
});

test("N04 学校名で絞り込み、学校の画面を開ける", async ({ page }) => {
  await open(page);
  await page.fill("#q", "松戸南");
  await page.getByRole("button", { name: "絞り込む" }).click();
  await expect(page.locator(".school-row")).toHaveCount(1);
  await page.locator(".t-name button").click();
  await expect(page.locator("#root h1").first()).toHaveText("千葉県立松戸南高等学校");
});

test("N05 当てはまらない学校名では、0校と出る", async ({ page }) => {
  await open(page, "find/q=" + encodeURIComponent("存在しない学校"));
  await expect(page.locator(".find-total")).toHaveText("0 / 121校");
  await expect(page.getByText("当てはまる学校はありません。")).toBeVisible();
});

test("N06 学区で絞り込んだ学校が、CSV と一致する", async ({ page }) => {
  await open(page, "find/A14=" + encodeURIComponent("第2学区"));
  const want = SCHOOLS.filter((s) => s.items["学区"] === "第2学区").map((s) => s.name).sort();
  expect((await page.locator(".t-name button").allInnerTexts()).sort()).toEqual(want);
});

test("N07 分布：全項目で、内訳の合計が121校になる", async ({ page }) => {
  await open(page);
  for (const id of [...RULE_IDS, "A14", "B01", "B04", "B08", "C02", "C04", "D03", "D05", "D06", "D08"]) {
    await page.evaluate((item) => { location.hash = "#/dist/" + item; }, id);
    await expect(page).toHaveURL(new RegExp(`dist/${id}$`));
    await expect(page.locator(".dist-total")).toHaveText("121校の内訳");
    const counts = await page.locator(".dist-key-n").allInnerTexts();
    expect(counts.reduce((n, t) => n + Number(t.match(/\d+/)[0]), 0), id).toBe(121);
  }
});

test("N08 3校を並べられ、再読み込みしても残る。4校目は足せない", async ({ page }) => {
  await open(page);
  for (const name of ["千葉高校", "生浜高校", "松戸南高校"]) {
    await page.locator(".school-row", { has: page.getByRole("button", { name, exact: true }) }).getByRole("button", { name: /並べる/ }).click();
  }
  await page.locator(".school-row").nth(4).getByRole("button", { name: /並べる/ }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kosoku-compare")))).toEqual(["001", "012", "teiji-06"]);
  await open(page, "compare");
  await page.reload();
  await expect(page.locator("#root h1").first()).toContainText("千葉高校・生浜高校・松戸南高校");
});

test("N09 分析の地図：千葉県が121校", async ({ page }) => {
  await open(page, "analysis/12");
  await expect(page.locator("#root")).toContainText(/千葉県\s*121校/);
});

test("N10 チャットが学校の値を答える", async ({ page }) => {
  await open(page);
  await page.locator(".chat-launcher").click();
  await page.fill("#chat-input", "松戸南のアルバイトは？");
  await page.locator(".chat-send").click();
  await expect(page.locator(".chat-log")).toContainText("松戸南高校の「アルバイト」は「届出制」です。");
});

test("N11 無い学校の ID は、トップを出す", async ({ page }) => {
  await open(page, "school/zzz");
  await expect(page.locator(".find-total")).toHaveText("121 / 121校");
});

test("N12 スマホの幅で、横にはみ出さない", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  for (const path of ["find", "school/001", "dist/B01", "analysis/12"]) {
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
  await open(page);
  const names = await page.locator(".t-name button").allInnerTexts();
  expect(names).toHaveLength(121);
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

const masterId = async (request, name) => {
  const response = await request.get(`${local.endpoint}/rest/schools?select=id&school_code=eq.${schoolOf(name).code}`, { headers: HEADERS });
  return (await response.json())[0].id;
};

test("N15 学校の画面の校則・根拠・文書の情報は API の値：応答を書き換えると、表示も変わる", async ({ page, request }) => {
  const asked = [];
  await page.route(DETAIL, async (route) => {
    asked.push(new URL(route.request().url()).searchParams.get("school_courses.school_id"));
    const response = await route.fetch();
    const row = await response.json();
    const change = (r) => ({ ...r, hair_dye: "自由", makeup: null, accessories: "抽象的な表現のみ", doc_title: "検証文書", doc_url: "https://example.com/a", list_url: "https://example.com/list", evidence: "hair_dye=p.99" });
    await route.fulfill({ response, json: Array.isArray(row) ? row.map(change) : change(row) });
  });
  await open(page);
  expect(asked, "一覧の画面では詳細を取らない").toEqual([]);
  await open(page, "school/001");
  const { rules, info, links } = await readSchool(page);
  expect([rules[RULE_IDS.indexOf("hair_dye")], rules[RULE_IDS.indexOf("makeup")], rules[RULE_IDS.indexOf("accessories")]]).toEqual(["自由", "確かめられない", "あいまい"]);
  expect(info["文書の種類"]).toBe("検証文書");
  expect(links).toEqual(["https://example.com/a", "https://example.com/list"]);
  await expect(page.locator(".rule-table:not(.edu-table) .r-where", { hasText: "p.99" })).toHaveCount(1);
  expect(new Set(asked), "開いた1校だけ").toEqual(new Set(["eq." + await masterId(request, "千葉高校")]));
});

test("N16 続けて別の学校を開いても、前の学校の校則が混ざらない", async ({ page, request }) => {
  const slow = `school_id=eq.${await masterId(request, "千葉高校")}&`;
  const [first, second] = [schoolOf("千葉高校"), SCHOOLS.find((s) => s.rules.join() !== schoolOf("千葉高校").rules.join())];
  await page.route(DETAIL, async (route) => {
    if (route.request().url().includes(slow)) await new Promise((r) => setTimeout(r, 1200)); // 先の学校だけ遅らせる
    await route.continue().catch(() => {});
  });
  await open(page, "school/" + first.id);
  await page.evaluate((id) => { location.hash = "#/school/" + id; }, second.id);
  await expect(page.locator("#root h1").first()).toHaveText(second.fullName);
  expect((await readSchool(page)).rules).toEqual(second.rules);
  await page.waitForTimeout(1500);
  expect((await readSchool(page)).rules).toEqual(second.rules);
});

test("N17 API が1回に返す行数に上限があっても、全校がそろう", async ({ page }) => {
  await page.route(REST, async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set("limit", "50");
    await route.continue({ url: url.href });
  });
  await open(page);
  await expect(page.locator(".find-total")).toHaveText("121 / 121校");
});

test("N18 探す：校則18項目のすべての値で、絞り込んだ校数が CSV と一致する", async ({ page }) => {
  await open(page);
  const bad = [];
  let checked = 0;
  for (const [index, id] of RULE_IDS.entries()) {
    for (const value of new Set(SCHOOLS.map((s) => s.rules[index]))) {
      const want = SCHOOLS.filter((s) => s.rules[index] === value).length;
      await page.evaluate((hash) => { location.hash = hash; }, `#/find/${id}=${encodeURIComponent(value)}`);
      await expect(page.locator(".find-total")).toHaveText(`${want} / 121校`).catch(async () => bad.push([id, value, want, await page.locator(".find-total").innerText()]));
      checked++;
    }
  }
  expect(bad).toEqual([]);
  expect(checked).toBeGreaterThan(50);
});

// 一覧の応答の、画面に出す課程の校則だけを書き換える
const withRules = (rows, change) => rows.map((row) => ({
  ...row, school_courses: row.school_courses.map((item) => item.is_main ? { ...item, school_rules: { ...item.school_rules, ...change(row) } } : item)
}));

test("N19 探す・分布・並べる・分析・チャットの校則は API の値：書き換えると、どれも変わる", async ({ page }) => {
  // 千葉だけ「自由」、ほかは「禁止」にする
  await rewrite(page, (rows) => withRules(rows, (row) => ({ hair_dye: row.short_name === "千葉" ? "自由" : "禁止", doc_title: "検証文書" })));
  await page.addInitScript(() => localStorage.setItem("kosoku-compare", '["001","002"]'));
  await open(page, "find/hair_dye=" + encodeURIComponent("自由"));
  await expect(page.locator(".find-total")).toHaveText("1 / 121校");
  await expect(page.locator(".t-name")).toContainText(["検証文書"]);
  const go = (hash) => page.evaluate((next) => { location.hash = next; }, hash);
  await go("#/dist/hair_dye");
  await expect(page.locator("main")).toContainText("120校");
  await go("#/compare");
  await expect(page.locator("#cmp-r-hair_dye td .sr-only")).toHaveText(["千葉高校：自由", "千葉女子高校：禁止"]);
  await go("#/analysis/12/12100/001");
  await expect(page.locator(".scope-doc")).toContainText("検証文書");
  await page.locator(".chat-launcher").click();
  await page.fill("#chat-input", "染髪が自由の学校");
  await page.locator(".chat-send").click();
  await expect(page.locator(".chat-log")).toContainText("121校のうち1校です（千葉高校）");
});

test("N20 DB に学校を足すと、画面のコードを変えずに出る。校則がまだ無い学校は出さない", async ({ page }) => {
  await page.route(REST, async (route) => {
    const response = await route.fetch();
    const rows = await response.json();
    const copy = (id, name, no, rules) => ({
      ...rows[0], id, school_code: "TEST" + id, school_name: `千葉県立${name}高等学校`, short_name: name,
      school_courses: rows[0].school_courses.map((item) => ({ ...item, school_no: no, school_rules: rules && item.school_rules }))
    });
    await route.fulfill({
      response, headers: { ...response.headers(), "content-range": "0-122/123" },
      json: [...rows, copy(9001, "検証新設", "901", true), copy(9002, "検証未収集", "902", null)]
    });
  });
  await open(page);
  await expect(page.locator(".find-total")).toHaveText("122 / 122校");
  await expect(page.locator(".t-name button", { hasText: "検証新設高校" })).toHaveCount(1);
  await expect(page.locator(".t-name button", { hasText: "検証未収集" })).toHaveCount(0);
  await page.evaluate(() => { location.hash = "#/school/901"; });
  await expect(page.locator("#root h1").first()).toHaveText("千葉県立検証新設高等学校");
});

test("N21 並べるとチャットの根拠の場所は API の値で、要るときに、その学校の分だけ取る", async ({ page }) => {
  const asked = new Set();
  await page.route(DETAIL, async (route) => {
    asked.add(new URL(route.request().url()).searchParams.get("school_courses.school_id"));
    const response = await route.fetch();
    const change = (row) => ({ ...row, doc_url: "https://example.com/a", evidence: "motorbike=p.77;part_time_job=p.88" });
    const data = await response.json();
    await route.fulfill({ response, json: Array.isArray(data) ? data.map(change) : change(data) });
  });
  await page.addInitScript(() => localStorage.setItem("kosoku-compare", '["001","002"]'));
  await open(page, "compare");
  await expect(page.locator(".cmp-row").first()).toBeVisible();
  expect(asked.size, "行を開くまでは取らない").toBe(0);
  const row = page.locator(".cmp-row").filter({ has: page.locator(".cmp-item", { hasText: /^(バイク|アルバイト)$/ }) });
  if (!await row.count()) await page.getByRole("button", { name: /すべて|全部/ }).first().click();
  await row.first().locator(".cmp-item").click();
  await expect(row.first()).toContainText(/根拠：p\.(77|88)/);
  expect(asked.size).toBe(2);
  await page.locator(".chat-launcher").click();
  await page.fill("#chat-input", "松戸南のアルバイトは？");
  await page.locator(".chat-send").click();
  await expect(page.locator(".chat-log")).toContainText("根拠の場所：その他 p.88");
  expect(asked.size).toBe(3);
});
