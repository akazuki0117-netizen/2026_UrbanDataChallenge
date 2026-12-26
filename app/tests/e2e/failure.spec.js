/* データを取れないとき：エラーの画面だけを出し、手元のデータ（src/data/ のモック）を出さない */
import { expect, test } from "@playwright/test";
import { DETAIL, NO_DATA, REST, expectOnlyError, hasRules, open, readSchool, rewrite } from "./helpers.js";

const json = (status, body) => (route) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });

const CASES = {
  "E01 通信できない": (route) => route.abort(),
  "E02 サーバーのエラー（500）": json(500, '{"message":"error"}'),
  "E03 権限がない（401）": json(401, '{"code":"42501","message":"permission denied"}'),
  "E04 応答が空（0件）": json(200, "[]"),
  "E05 応答が壊れている（JSON でない）": json(200, "<html>error</html>")
};
for (const [name, handler] of Object.entries(CASES)) {
  test(name, async ({ page }) => {
    await page.route(REST, handler);
    await page.goto("/#/find");
    await expectOnlyError(page, 15_000);
  });
}

test("E06 応答が返ってこない：10秒で打ち切る", async ({ page }) => {
  await page.route(REST, () => {});
  const start = Date.now();
  await page.goto("/#/find");
  await expectOnlyError(page, 15_000);
  expect(Date.now() - start).toBeGreaterThan(9_000);
});

test("E07 バックエンドの URL が無い（npm run dev だけ・設定もれ）", async ({ page }) => {
  await page.goto("http://localhost:5199/#/find");
  await expectOnlyError(page);
});

test("E08 1校だけ欠けている：その学校をモックで補わない", async ({ page }) => {
  await rewrite(page, (rows) => rows.filter((row) => row.short_name !== "千葉"));
  await page.goto("/#/find");
  await expectOnlyError(page);
});

test("E09 どの画面を直接開いても、エラーの画面だけ", async ({ page }) => {
  await page.route(REST, json(200, "[]"));
  await page.addInitScript(() => localStorage.setItem("kosoku-compare", '["nD112210000011","nD112210000020"]'));
  for (const path of ["", "school/nD112210000011", "school/nD112210000459", "dist/B01", "dist/hair_dye", "items", "analysis/12", "compare"]) {
    await page.goto("about:blank");
    await page.goto("/#/" + path);
    await expectOnlyError(page);
  }
});

test("E10 値だけが空（null）：「データなし」と出し、モックの値を出さない", async ({ page }) => {
  await rewrite(page, (rows) => rows.map((row) => row.short_name !== "千葉" ? row : {
    ...row, cities: null, school_district: null, school_stats: null, school_courses: row.school_courses.map((item) => ({ ...item, school_course_stats: null }))
  }));
  await open(page, "school/nD112210000011");
  const { items } = await readSchool(page);
  expect(Object.keys(items)).toHaveLength(11);
  expect(new Set(Object.values(items))).toEqual(new Set([NO_DATA]));
});

test("E11 待っている間：ヘッダー・フッターとくるくるを出し、モックを先に見せない", async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route(REST, async (route) => { await gate; await route.continue(); });
  await page.goto("/#/find");
  await page.waitForTimeout(1500);
  expect(await page.locator(".school-row, .edu-table").count()).toBe(0);
  await expect(page.locator(".bar")).toBeVisible();
  await expect(page.locator(".foot")).toBeVisible();
  await expect(page.locator(".spinner")).toBeVisible();
  await expect(page.locator("#go-compare")).toBeDisabled();
  expect(await page.locator("main").innerText()).toBe("学校のデータを読み込んでいます");
  // 待っている間に押したタブの画面が、読み込んだあとに開く
  await page.locator("#go-analysis").click();
  await expect(page.locator("#go-analysis")).toHaveAttribute("aria-current", "page");
  release();
  await expect(page.locator("#root h1").first()).toBeAttached({ timeout: 15_000 });
  await expect(page).toHaveTitle(/分析/);
  await expect(page.locator(".spinner")).toHaveCount(0);
  await expect(page.locator("#go-compare")).toBeEnabled();
  await page.locator("#go-home").click();
  await expect(page.locator(".find-total")).toHaveText(/^(\d+) \/ \1校$/);
});

test("E12 直ったあと、「もう一度読み込む」で元の画面に戻る", async ({ page }) => {
  await page.route(REST, (route) => route.abort());
  await page.goto("/#/school/nD112210000011");
  await expectOnlyError(page, 15_000);
  await page.unroute(REST);
  await page.getByRole("button", { name: "もう一度読み込む" }).click();
  await expect(page.locator("#root h1").first()).toHaveText("千葉県立千葉高等学校");
});

const NO_DETAIL = {
  "通信できない": (route) => route.abort(),
  "500": json(500, '{"message":"error"}'),
  "権限がない（401）": json(401, '{"code":"42501","message":"permission denied"}'),
  "その学校の行が無い": json(200, "[]"),
  "定義に無い値": async (route) => {
    const response = await route.fetch();
    const row = await response.json();
    await route.fulfill({ response, json: Array.isArray(row) ? row.map((r) => ({ ...r, hair_dye: "検証" })) : { ...row, hair_dye: "検証" } });
  }
};
for (const [name, handler] of Object.entries(NO_DETAIL)) {
  test(`E13 校則だけ取れない（${name}）：手元の校則を出さず、学校のデータは見せる`, async ({ page }) => {
    await page.route(DETAIL, handler);
    await open(page, "school/nD112210000011");
    await expect(page.getByRole("alert")).toContainText("校則のデータを読み込めませんでした", { timeout: 15_000 });
    await expect(page.locator(".edu-table")).toBeVisible();
    await expect(page.locator(".rule-table:not(.edu-table), .react-btn, .info a")).toHaveCount(0);
    expect(await page.locator(".school-layout").innerText()).not.toMatch(/生徒心得|届出制|確認日/);
    await page.unroute(DETAIL);
    await page.getByRole("button", { name: "もう一度読み込む" }).click();
    await expect(page.locator(".rule-table:not(.edu-table)").first()).toBeVisible();
  });
}

test("E14 根拠の場所だけ取れない：並べるとチャットは、値を出して、根拠は読み込めないと伝える", async ({ page }) => {
  await page.route(DETAIL, json(500, '{"message":"error"}'));
  await page.addInitScript(() => localStorage.setItem("kosoku-compare", '["nD112210000011","nD112210000020"]'));
  await open(page, "compare");
  await page.locator(".cmp-item").first().click();
  await expect(page.getByRole("button", { name: "根拠の場所をもう一度読み込む" })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".cmp-row.is-open")).not.toContainText(/p\.\d/);
  await page.locator(".chat-launcher").click();
  await page.fill("#chat-input", "松戸南のアルバイトは？");
  await page.locator(".chat-send").click();
  await expect(page.locator(".chat-log")).toContainText("「届出制」です。");
  await expect(page.locator(".chat-log")).toContainText("根拠の場所は読み込めませんでした", { timeout: 15_000 });
  await page.unroute(DETAIL);
  await page.getByRole("button", { name: "根拠の場所をもう一度読み込む" }).click();
  await expect(page.getByRole("button", { name: "根拠の場所をもう一度読み込む" })).toHaveCount(0);
});

for (const [name, change] of Object.entries({
  "定義に無い値": (rules) => ({ ...rules, hair_dye: "検証" }),
  "校則の列が無い": (rules) => Object.fromEntries(Object.entries(rules).filter(([key]) => key !== "hair_dye"))
})) {
  test(`E15 一覧の校則がおかしい（${name}）：手元の校則で補わず、エラーの画面だけ`, async ({ page }) => {
    await rewrite(page, (rows) => rows.map((row, i) => i !== rows.findIndex(hasRules) ? row : { ...row, school_courses: row.school_courses.map((item) => ({ ...item, school_rules: item.school_rules && change(item.school_rules) })) }));
    await page.goto("/#/find");
    await expectOnlyError(page);
  });
}
