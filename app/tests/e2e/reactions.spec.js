/* 決まりへの反応の API（テーブル rule_reaction_counts と関数2つ）。増やした件数は、必ず元に戻す */
import { expect, test } from "@playwright/test";
import { RULE_ITEMS } from "../../src/lib/model.js";
import { reactable, valueId } from "../../src/lib/reactions.js";
import { HEADERS, local, open } from "./helpers.js";

const headers = HEADERS;
const rpc = (request, name, data) => request.post(`${local.endpoint}/rest/rpc/${name}`, { headers, data });
const get = async (request, item) => {
  const response = await rpc(request, "get_rule_reactions", item ? { p_item_id: item } : {});
  expect(response.status()).toBe(200);
  return response.json();
};
const one = async (request, id) => (await get(request, id.split(".")[0])).find((row) => row.value_id === id);
const react = async (request, id, from, to) => {
  const response = await rpc(request, "react_to_rule", { p_value_id: id, p_from: from, p_to: to });
  expect(response.status()).toBe(200);
  const rows = await response.json();
  expect(rows).toHaveLength(1);
  return rows[0];
};
const counts = (row) => [row.keep_count, row.revisit_count];

test("R01 画面で反応できる48の決まりと、行がちょうど同じ", async ({ request }) => {
  const want = RULE_ITEMS.flatMap((item) => item.values.filter(reactable).map((value) => [valueId(item.id, value), item.id, value]));
  const got = (await get(request)).map((row) => [row.value_id, row.item_id, row.value_label]);
  expect(got).toHaveLength(48);
  expect(got.sort()).toEqual(want.sort());
});

test("R02 割合は件数から計算した整数で、合計が100", async ({ request }) => {
  for (const row of await get(request)) {
    expect(row.total).toBe(row.keep_count + row.revisit_count);
    const revisit = row.total ? Math.round((row.revisit_count / row.total) * 100) : null;
    expect([row.keep_pct, row.revisit_pct], row.value_id).toEqual([row.total ? 100 - revisit : null, revisit]);
  }
});

test("R03 項目を指定すると、その項目の決まりだけを返す", async ({ request }) => {
  expect((await get(request, "uniform_choice")).map((row) => row.value_label).sort()).toEqual(["選べない", "選べる"].sort());
  expect(await get(request, "no_such_item")).toEqual([]);
});

test("R04 押す → 選び直す → 取り消すで、1件ずつ動き、元に戻る", async ({ request }) => {
  const id = "uniform_choice.not_choosable";
  const [keep, revisit] = counts(await one(request, id));
  expect(counts(await react(request, id, null, "keep"))).toEqual([keep + 1, revisit]);
  expect(counts(await react(request, id, "keep", "revisit"))).toEqual([keep, revisit + 1]);
  expect(counts(await react(request, id, "revisit", null))).toEqual([keep, revisit]);
  expect(counts(await one(request, id))).toEqual([keep, revisit]);
});

test("R05 30件を同時に送っても、数えもれない", async ({ request }) => {
  const id = "motorbike.notify";
  const [keep, revisit] = counts(await one(request, id));
  await Promise.all(Array.from({ length: 30 }, () => react(request, id, null, "revisit")));
  expect(counts(await one(request, id))).toEqual([keep, revisit + 30]);
  await Promise.all(Array.from({ length: 30 }, () => react(request, id, "revisit", null)));
  expect(counts(await one(request, id))).toEqual([keep, revisit]);
});

test("R06 不正な入力はエラーになり、件数が変わらない", async ({ request }) => {
  const id = "makeup.ban";
  const before = await one(request, id);
  for (const [value, from, to] of [
    ["makeup.unwritten", null, "keep"], ["no.such", null, "keep"], [null, null, "keep"], [id, null, "like"], [id, "like", "keep"],
    [id, "like", null], [id, "keep", "keep"], [id, null, null]
  ]) {
    const response = await rpc(request, "react_to_rule", { p_value_id: value, p_from: from, p_to: to });
    expect(response.status(), JSON.stringify([value, from, to])).toBe(400);
  }
  expect(await one(request, id)).toEqual(before);
});

test("R07 テーブルには直接書き込めない", async ({ request }) => {
  const url = `${local.endpoint}/rest/rule_reaction_counts`;
  const where = "?value_id=eq.NOT_A_VALUE"; // 権限が誤って付いていても、データを変えない条件
  expect((await request.post(url, { headers, data: { value_id: "NOT_A_VALUE" } })).status()).toBe(401);
  expect((await request.patch(url + where, { headers, data: { keep_count: 1 } })).status()).toBe(401);
  expect((await request.delete(url + where, { headers })).status()).toBe(401);
});

/* ここから画面。決まりはテストごとに分け、同時に動いても数が混ざらないようにする */
const LIST = "**/rest/rpc/get_rule_reactions*";
const SAVE = "**/rest/rpc/react_to_rule*";
const fail = (status, body) => (route) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });
const block = (page, label) => page.locator(".react-card .react").filter({ has: page.locator(".react-q", { hasText: new RegExp(`${label}$`) }) });
const button = (scope, name) => scope.getByRole("button", { name });
const KEEP = "このままでいい";
const REVISIT = "見直したい";
const shown = (row) => `${KEEP} ${row.keep_pct}%${REVISIT} ${row.revisit_pct}%${row.total}人`;
// 途中で失敗しても、ON のまま残った分を取り消す
const undo = async (page, request, id) => {
  const mine = await page.evaluate((key) => JSON.parse(localStorage.getItem("kosoku-reactions-db") || "{}")[key], id);
  if (mine) await react(request, id, mine, null);
};

test("R08 画面で OFF→ON、選び直し、ON→OFF が、DB の件数と一致する", async ({ page, request }) => {
  const id = "uniform_choice.choosable";
  const start = await one(request, id);
  const [keep, revisit] = counts(start);
  await open(page, "dist/uniform_choice");
  const rule = block(page, "選べる");
  try {
    for (const [name, want, pressed] of [[KEEP, [keep + 1, revisit], [true, false]], [REVISIT, [keep, revisit + 1], [false, true]]]) {
      await button(rule, name).click();
      await expect(button(rule, name)).toHaveAttribute("aria-pressed", "true");
      const row = await one(request, id);
      expect(counts(row)).toEqual(want);
      await expect(rule.locator(".react-legend")).toHaveText(shown(row));
      await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", String(pressed[0]));
      await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", String(pressed[1]));
    }
    await button(rule, REVISIT).click();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "false");
    await expect(rule.locator(".react-result")).toHaveCount(0);
    expect(await one(request, id)).toEqual(start);
  } finally { await undo(page, request, id); }
});

test("R09 再読み込みしても ON が残り、OFF にすると元の数に戻る", async ({ page, request }) => {
  const id = "hair_dye.ban";
  const start = await one(request, id);
  await open(page, "dist/hair_dye");
  const rule = block(page, "禁止");
  try {
    await button(rule, REVISIT).click();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "true");
    const row = await one(request, id);
    expect(row.revisit_count).toBe(start.revisit_count + 1);
    await expect(rule.locator(".react-legend")).toHaveText(shown(row));
    await button(rule, REVISIT).click();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "false");
    expect(await one(request, id)).toEqual(start);
  } finally { await undo(page, request, id); }
});

test("R10 すばやく2回押しても、1回しか数えない", async ({ page, request }) => {
  const id = "smartphone.ban";
  const start = await one(request, id);
  let sent = 0;
  await page.route(SAVE, async (route) => { sent++; await new Promise((r) => setTimeout(r, 400)); await route.continue(); });
  await open(page, "dist/smartphone");
  const rule = block(page, "禁止");
  try {
    await expect(button(rule, KEEP)).toBeEnabled();
    await rule.evaluate((el) => { const [a, b] = el.querySelectorAll(".react-btn"); a.click(); a.click(); b.click(); });
    await expect(button(rule, KEEP)).toHaveAttribute("aria-disabled", "true");
    await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "true");
    expect(sent).toBe(1);
    expect((await one(request, id)).keep_count).toBe(start.keep_count + 1);
  } finally { await undo(page, request, id); }
  expect(await one(request, id)).toEqual(start);
});

test("R11 保存に失敗したら、ボタンも件数も変わらない", async ({ page, request }) => {
  const id = "accessories.ban";
  const start = await one(request, id);
  await page.route(SAVE, fail(500, '{"message":"error"}'));
  await open(page, "dist/accessories");
  const rule = block(page, "禁止");
  await button(rule, KEEP).click();
  await expect(rule.getByRole("alert")).toHaveText("反応を保存できませんでした");
  await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "false");
  await expect(rule.locator(".react-result")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("kosoku-reactions-db"))).toBeNull();
  expect(await one(request, id)).toEqual(start);
});

const BROKEN = {
  "通信できない": (route) => route.abort(),
  "500": fail(500, '{"message":"error"}'),
  "空": fail(200, "[]"),
  "1行欠ける": async (route) => { const response = await route.fetch(); await route.fulfill({ response, json: (await response.json()).slice(1) }); },
  "件数が null": async (route) => { const response = await route.fetch(); await route.fulfill({ response, json: (await response.json()).map((row) => ({ ...row, keep_count: null })) }); }
};
for (const [name, handler] of Object.entries(BROKEN)) {
  test(`R12 件数を取れない（${name}）：人数と割合を出さず、学校と校則は見せる`, async ({ page }) => {
    await page.route(LIST, handler);
    await page.addInitScript(() => {
      localStorage.setItem("kosoku-compare", '["001","002"]');
      localStorage.setItem("kosoku-reactions-db", '{"hair_dye.ban":"keep"}'); // 押した記録があっても、割合を出さない
    });
    for (const [path, normal] of [["dist/hair_dye", ".react-card .react"], ["school/001", ".rule-table"], ["compare", ".agg-card"]]) {
      await page.goto("about:blank");
      await open(page, path);
      await expect(page.locator(".react-notice")).toContainText("反応の数を読み込めませんでした", { timeout: 15_000 });
      await expect(page.locator(normal).first()).toBeVisible();
      await expect(page.locator(".react-result, .agg-row")).toHaveCount(0);
      expect(await page.locator(".react-btn:enabled").count()).toBe(0);
    }
    await page.unroute(LIST);
    await page.getByRole("button", { name: "もう一度読み込む" }).click();
    await expect(page.locator(".agg-row")).toHaveCount(2);
    await expect(page.locator(".react-notice")).toHaveCount(0);
  });
}

test("R13 画面の数は API の値：応答を書き換えると、表示も変わる", async ({ page }) => {
  await page.route(LIST, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: (await response.json()).map((row) => ({ ...row, keep_count: 900, revisit_count: 100, total: 1000, keep_pct: 90, revisit_pct: 10 })) });
  });
  await page.addInitScript(() => {
    localStorage.setItem("kosoku-compare", '["001","002"]');
    localStorage.setItem("kosoku-reactions-db", '{"makeup.ban":"keep"}');
  });
  await open(page, "dist/makeup");
  await expect(block(page, "禁止").locator(".react-legend")).toHaveText(`${KEEP} 90%${REVISIT} 10%1000人`);
  await page.goto("about:blank");
  await open(page, "compare");
  const text = await page.locator(".agg-row").first().getAttribute("aria-label");
  const [, rules, total] = text.match(/90%・見直したい 10%（(\d+)項目・(\d+)人）/);
  expect(Number(total)).toBe(Number(rules) * 1000);
});

test("R14 以前の localStorage の記録は使わず、OFF から始まる", async ({ page, request }) => {
  const id = "motorbike.ban";
  const start = await one(request, id);
  await page.addInitScript(() => localStorage.setItem("kosoku-reactions", '{"motorbike.ban":"keep"}'));
  await open(page, "dist/motorbike");
  const rule = block(page, "禁止");
  await expect(button(rule, KEEP)).toBeEnabled();
  await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "false");
  expect(await one(request, id)).toEqual(start);
});

test("R15 学校の画面で押すと DB に数えられ、並べる画面の人数も1人増える", async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem("kosoku-compare", '["001","002"]'));
  const total = async () => {
    await page.goto("about:blank");
    await open(page, "compare");
    return Number((await page.locator(".agg-row").first().getAttribute("aria-label")).match(/・(\d+)人）/)[1]);
  };
  // ほかのテストの増減が混ざらないよう、並べる画面では、押した決まり以外を始めの件数に固定する
  const base = await get(request);
  await open(page, "school/001");
  const group = page.locator(".react-btns").first();
  const label = await group.getAttribute("aria-label");
  const item = RULE_ITEMS.find((row) => label.startsWith(row.label + "が「"));
  const id = valueId(item.id, label.match(/が「(.+)」という決まりを$/)[1]);
  await page.route(LIST, async (route) => {
    const response = await route.fetch();
    const rows = await response.json();
    await route.fulfill({ response, json: rows.map((row) => row.value_id === id ? row : base.find((other) => other.value_id === row.value_id)) });
  });
  const start = await one(request, id);
  const before = await total();
  await page.goto("about:blank");
  await open(page, "school/001");
  try {
    await button(group, KEEP).click();
    await expect(button(group, KEEP)).toHaveAttribute("aria-pressed", "true");
    expect(counts(await one(request, id))).toEqual([start.keep_count + 1, start.revisit_count]);
    expect(await total()).toBe(before + 1);
  } finally { await undo(page, request, id); }
  expect(await one(request, id)).toEqual(start);
});

test("R16 画面を開くたびに、最新の件数を取り直す", async ({ page }) => {
  let total = 100;
  await page.route(LIST, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: (await response.json()).map((row) => ({ ...row, keep_count: total, revisit_count: 0, total, keep_pct: 100, revisit_pct: 0 })) });
  });
  await page.addInitScript(() => localStorage.setItem("kosoku-reactions-db", '{"makeup.ban":"keep"}'));
  await open(page, "dist/makeup");
  const count = block(page, "禁止").locator(".react-n");
  await expect(count).toHaveText("100人");
  total = 200; // 開いている間に、ほかの人が押した
  await page.evaluate(() => { location.hash = "#/find"; });
  await expect(page.locator(".find-total")).toBeVisible();
  await page.evaluate(() => { location.hash = "#/dist/makeup"; });
  await expect(count).toHaveText("200人");
});
