/* 決まりへの反応の API（テーブル rule_reactions・rule_reaction_counts と関数2つ）。増やした件数は、必ず元に戻す */
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { RULE_ITEMS } from "../../src/lib/model.ts";
import { reactable, valueId } from "../../src/lib/reactions.ts";
import { HEADERS, local, open } from "./helpers.js";

const headers = HEADERS;
const rpc = (request, name, data) => request.post(`${local.endpoint}/rest/rpc/${name}`, { headers, data });
const get = async (request, item) => {
  const response = await rpc(request, "get_rule_reactions", item ? { p_item_id: item } : {});
  expect(response.status()).toBe(200);
  return response.json();
};
const one = async (request, id) => (await get(request, id.split(".")[0])).find((row) => row.value_id === id);
const react = async (request, voter, id, reaction) => {
  const response = await rpc(request, "set_rule_reaction", { p_voter: voter, p_value_id: id, p_reaction: reaction });
  expect(response.status()).toBe(200);
  const rows = await response.json();
  expect(rows).toHaveLength(1);
  return rows[0];
};
const counts = (row) => [row.keep_count, row.revisit_count];

test("R01 画面で反応できる66の決まりと、行がちょうど同じ", async ({ request }) => {
  const want = RULE_ITEMS.flatMap((item) => item.values.filter(reactable).map((value) => [valueId(item.id, value), item.id, value]));
  const got = (await get(request)).map((row) => [row.value_id, row.item_id, row.value_label]);
  expect(got).toHaveLength(66);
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
  expect((await get(request, "uniform_choice")).map((row) => row.value_label).sort()).toEqual(["選べない", "選べる", "書いていない"].sort());
  expect(await get(request, "no_such_item")).toEqual([]);
});

test("R04 押す → 選び直す → 取り消すで、1件ずつ動き、元に戻る", async ({ request }) => {
  const id = "uniform_choice.not_choosable";
  const me = randomUUID();
  const [keep, revisit] = counts(await one(request, id));
  expect(counts(await react(request, me, id, "keep"))).toEqual([keep + 1, revisit]);
  expect(counts(await react(request, me, id, "revisit"))).toEqual([keep, revisit + 1]);
  expect(counts(await react(request, me, id, null))).toEqual([keep, revisit]);
  expect(counts(await one(request, id))).toEqual([keep, revisit]);
});

test("R05 30のブラウザから同時に送っても、数えもれない", async ({ request }) => {
  const id = "motorbike.notify";
  const [keep, revisit] = counts(await one(request, id));
  const voters = Array.from({ length: 30 }, () => randomUUID());
  await Promise.all(voters.map((voter) => react(request, voter, id, "revisit")));
  expect(counts(await one(request, id))).toEqual([keep, revisit + 30]);
  await Promise.all(voters.map((voter) => react(request, voter, id, null)));
  expect(counts(await one(request, id))).toEqual([keep, revisit]);
});

test("R06 不正な入力はエラーになり、件数が変わらない", async ({ request }) => {
  const id = "makeup.ban";
  const before = await one(request, id);
  const me = randomUUID();
  for (const [voter, value, reaction] of [
    [me, "makeup.unknown", "keep"], [me, "no.such", "keep"], [me, null, "keep"], [me, id, "like"], [me, id, ""], [null, id, "keep"], ["me", id, "keep"]
  ]) {
    const response = await rpc(request, "set_rule_reaction", { p_voter: voter, p_value_id: value, p_reaction: reaction });
    expect(response.status(), JSON.stringify([voter, value, reaction])).toBe(400);
  }
  expect(await one(request, id)).toEqual(before);
});

test("R07 テーブルには直接書き込めず、だれの反応かの記録は読むこともできない", async ({ request }) => {
  const where = "?value_id=eq.NOT_A_VALUE"; // 権限が誤って付いていても、データを変えない条件
  for (const [table, change] of [["rule_reaction_counts", { keep_count: 1 }], ["rule_reactions", { reaction: "keep" }]]) {
    const url = `${local.endpoint}/rest/${table}`;
    expect((await request.post(url, { headers, data: { value_id: "NOT_A_VALUE" } })).status(), table).toBe(401);
    expect((await request.patch(url + where, { headers, data: change })).status(), table).toBe(401);
    expect((await request.delete(url + where, { headers })).status(), table).toBe(401);
  }
  expect((await request.get(`${local.endpoint}/rest/rule_reactions?limit=1`, { headers })).status()).toBe(401);
});

test("R17 同じブラウザから何度送っても1件。同時に送っても1件", async ({ request }) => {
  const id = "cold_wear.yes";
  const me = randomUUID();
  const [keep, revisit] = counts(await one(request, id));
  try {
    await Promise.all(Array.from({ length: 20 }, () => react(request, me, id, "keep")));
    expect(counts(await react(request, me, id, "keep"))).toEqual([keep + 1, revisit]);
  } finally { await react(request, me, id, null); }
  expect(counts(await react(request, me, id, null)), "取り消しを2回送っても、減りすぎない").toEqual([keep, revisit]);
});

test("R18 ほかのブラウザの反応は、取り消せない。前の関数は使えない", async ({ request }) => {
  const id = "cold_wear.no";
  const [me, other] = [randomUUID(), randomUUID()];
  const [keep, revisit] = counts(await one(request, id));
  try {
    await react(request, me, id, "keep");
    expect(counts(await react(request, other, id, null))).toEqual([keep + 1, revisit]);
    expect((await rpc(request, "react_to_rule", { p_value_id: id, p_from: "keep", p_to: null })).status()).toBe(404);
    expect(counts(await one(request, id))).toEqual([keep + 1, revisit]);
  } finally { await react(request, me, id, null); }
  expect(counts(await one(request, id))).toEqual([keep, revisit]);
});

/* ここから画面。決まりはテストごとに分け、同時に動いても数が混ざらないようにする */
const LIST = "**/rest/rpc/get_rule_reactions*";
const SAVE = "**/rest/rpc/set_rule_reaction*";
const KEY = "kosoku-my-reactions";
const VOTER = "00000000-0000-4000-8000-000000000001"; // 押した記録を前もって置くときの番号（DB には送らない）
const mine = (kinds) => JSON.stringify({ voter: VOTER, kinds });
const fail = (status, body) => (route) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });
const block = (page, label) => page.locator(".react-card .react").filter({ has: page.locator(".react-q", { hasText: new RegExp(`${label}$`) }) });
const button = (scope, name) => scope.getByRole("button", { name });
const KEEP = "このままでいい";
const REVISIT = "見直したい";
const shown = (row) => `${KEEP} ${row.keep_pct}%${REVISIT} ${row.revisit_pct}%${row.total}人`;
// 途中で失敗しても、ON のまま残った分を取り消す
const undo = async (page, request, id) => {
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
  if (saved) await react(request, saved.voter, id, null);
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
  expect((await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)).kinds).toEqual({});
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
    await page.addInitScript(([key, saved]) => {
      localStorage.setItem("kosoku-compare", '["nD112210000011","nD112210000020"]');
      localStorage.setItem(key, saved); // 押した記録があっても、割合を出さない
    }, [KEY, mine({ "hair_dye.ban": "keep" })]);
    for (const [path, normal] of [["dist/hair_dye", ".react-card .react"], ["school/nD112210000011", ".rule-table"], ["compare", ".agg-card"]]) {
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
  await page.addInitScript(([key, saved]) => {
    localStorage.setItem("kosoku-compare", '["nD112210000011","nD112210000020"]');
    localStorage.setItem(key, saved);
  }, [KEY, mine({ "makeup.ban": "keep" })]);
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
  await page.addInitScript(() => ["kosoku-reactions", "kosoku-reactions-db"].forEach((key) => localStorage.setItem(key, '{"motorbike.ban":"keep"}')));
  await open(page, "dist/motorbike");
  const rule = block(page, "禁止");
  await expect(button(rule, KEEP)).toBeEnabled();
  await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "false");
  expect(await one(request, id)).toEqual(start);
});

test("R15 学校の画面で押すと DB に数えられ、並べる画面の人数も1人増える", async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem("kosoku-compare", '["nD112210000011","nD112210000020"]'));
  const total = async () => {
    await page.goto("about:blank");
    await open(page, "compare");
    return Number((await page.locator(".agg-row").first().getAttribute("aria-label")).match(/・(\d+)人）/)[1]);
  };
  // ほかのテストの増減が混ざらないよう、並べる画面では、押した決まり以外を始めの件数に固定する
  const base = await get(request);
  await open(page, "school/nD112210000011");
  const group = page.locator(".react-btns[aria-label$='という決まりを']").first(); // 「書いていない」は、並べる画面の人数に入れない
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
  await open(page, "school/nD112210000011");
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
  await page.addInitScript(([key, saved]) => localStorage.setItem(key, saved), [KEY, mine({ "makeup.ban": "keep" })]);
  await open(page, "dist/makeup");
  const count = block(page, "禁止").locator(".react-n");
  await expect(count).toHaveText("100人");
  total = 200; // 開いている間に、ほかの人が押した
  await page.evaluate(() => { location.hash = "#/find"; });
  await expect(page.locator(".find-total")).toBeVisible();
  await page.evaluate(() => { location.hash = "#/dist/makeup"; });
  await expect(count).toHaveText("200人");
});

test("R19 保存できたのに応答が届かず、押し直しても、1件しか数えない", async ({ page, request }) => {
  const id = "part_time_job.permit";
  const start = await one(request, id);
  await page.route(SAVE, async (route) => { await route.fetch(); await route.abort(); }); // DB には届き、応答だけが届かない
  await open(page, "dist/part_time_job");
  const rule = block(page, "許可制");
  try {
    await button(rule, KEEP).click();
    await expect(rule.getByRole("alert")).toHaveText("反応を保存できませんでした");
    expect((await one(request, id)).keep_count).toBe(start.keep_count + 1);
    await page.unroute(SAVE);
    await button(rule, KEEP).click();
    await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "true");
    expect((await one(request, id)).keep_count).toBe(start.keep_count + 1);
  } finally { await undo(page, request, id); }
  expect(await one(request, id)).toEqual(start);
});

test("R20 送るのは、ランダムな番号・決まりの ID・反応だけ。番号は押すまで作らない", async ({ page, request }) => {
  const id = "part_time_job.free";
  await open(page, "dist/part_time_job");
  const rule = block(page, "自由");
  await expect(button(rule, KEEP)).toBeEnabled();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
  try {
    const sent = page.waitForRequest(SAVE);
    await button(rule, KEEP).click();
    const body = (await sent).postDataJSON();
    expect(body).toEqual({ p_voter: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/), p_value_id: id, p_reaction: "keep" });
    await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "true");
  } finally { await undo(page, request, id); }
});

test("R21 学校・反応を開いて押しても、取得したデータを Console に出さない", async ({ page, request }) => {
  const id = "black_dye.no";
  const logs = [];
  page.on("console", (message) => { if (["log", "info", "table", "dir"].includes(message.type())) logs.push(message.text()); });
  await open(page, "school/nD112210000011");
  await expect(page.locator(".rule-table:not(.edu-table)").first()).toBeVisible();
  await open(page, "dist/black_dye");
  const rule = block(page, "なし");
  try {
    await button(rule, KEEP).click();
    await expect(button(rule, KEEP)).toHaveAttribute("aria-pressed", "true");
  } finally { await undo(page, request, id); }
  expect(logs.filter((text) => !text.includes("React DevTools")), "開発モードの React の案内は除く").toEqual([]);
});

test("R22 「書いていない」にも反応でき、少ないうちは割合を出さない。「確かめられない」には押せない", async ({ page, request }) => {
  const id = "revision_procedure.unwritten";
  const start = await one(request, id);
  await open(page, "dist/revision_procedure");
  await expect(block(page, "確かめられない")).toHaveCount(0);
  const rule = block(page, "書いていない");
  try {
    await button(rule, REVISIT).click();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "true");
    const row = await one(request, id);
    expect(counts(row)).toEqual([start.keep_count, start.revisit_count + 1]);
    if (row.total < 10) await expect(rule.locator(".react-result")).toHaveText(`まだ少ない（${row.total}人）`);
    await page.reload();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "true");
    await button(rule, REVISIT).click();
    await expect(button(rule, REVISIT)).toHaveAttribute("aria-pressed", "false");
  } finally { await undo(page, request, id); }
  expect(await one(request, id)).toEqual(start);
});
