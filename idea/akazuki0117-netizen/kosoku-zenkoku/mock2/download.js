/* 全国版：校則データの CSV をダウンロードする（すべて・地方ごと・都道府県ごと・いまの絞り込み・1校）。
 * CSV はブラウザの中で作る（サーバーは要らない）。Excel で開けるよう、UTF-8 の BOM を付ける。
 * 校則の本文は入れない。値と、元の文書の URL・確認日だけ。 */

const CSV_REGIONS = [
  { name: "北海道", prefs: [1] },
  { name: "東北", prefs: [2, 3, 4, 5, 6, 7] },
  { name: "関東", prefs: [8, 9, 10, 11, 12, 13, 14] },
  { name: "中部", prefs: [15, 16, 17, 18, 19, 20, 21, 22, 23] },
  { name: "近畿", prefs: [24, 25, 26, 27, 28, 29, 30] },
  { name: "中国", prefs: [31, 32, 33, 34, 35] },
  { name: "四国", prefs: [36, 37, 38, 39] },
  { name: "九州・沖縄", prefs: [40, 41, 42, 43, 44, 45, 46, 47] }
];

function csvPrefs() {
  return [...new Set(SCHOOLS.map((row) => row.pref))].sort((a, b) => a - b).map((pref) => ({
    pref,
    name: SCHOOLS.find((row) => row.pref === pref).prefName,
    count: SCHOOLS.filter((row) => row.pref === pref).length
  }));
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvText(rows) {
  const head = ["都道府県", "学校コード", "学校名", "課程", "所在地", "文書の種類", "改訂日", "確認日", "読めた範囲", "人の確認", "公開の可否", "校則の文書", "掲載先"]
    .concat(RULE_ITEMS.map((item) => item.label))
    .concat(DATA_ITEMS.map((item) => item.label));
  const lines = rows.map((row) => [
    row.prefName, row.code || "", row.fullName, row.course, row.edu.A10 || row.edu.A04 || row.cityName || "",
    row.docTitle, revisedText(row), row.checkedOn, row.coverage, row.coverage === "非掲載" ? "" : row.draft ? "まだ（AI の下書き）" : "文書と照らし合わせ済み", row.permission,
    (row.docUrls || []).join(" "), row.listUrl
  ].concat(RULE_ITEMS.map((item) => row.values[item.id]))
    .concat(DATA_ITEMS.map((item) => eduText(item.data, row))));
  return "\ufeff" + [head].concat(lines).map((line) => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function csvSave(rows, name) {
  const blob = new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kosoku_${name}_${CHECKED_ON}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce(`${rows.length}校の CSV をダウンロードしました`);
}

// トップの一覧の上に置く枠。地方を選ぶとその地方の都道府県、都道府県を選ぶとその学校が出て、選んだものだけを落とせる
let csvRegion = "";
let csvRegionPicked = new Set();
let csvPref = 0;
let csvSchoolPicked = new Set();
let csvSchoolQ = "";

// 都道府県から選択の、学校名の検索。当てはまる学校だけを出す（選んだ学校は、出ていなくても残る）
function csvSchoolHit(row) {
  const words = csvSchoolQ.toLowerCase().split(/[\s　]+/).filter(Boolean);
  // 「大阪府立」のような頭の県名は、どの学校にも当てはまるので探す対象にしない
  const strip = (part) => (part.startsWith(row.prefName) ? part.slice(row.prefName.length).replace(/^立/, "") : part);
  const text = [row.no, row.short || "", row.name].map(strip).join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
}

function csvCheck(attr, value, label, checked) {
  return `<label class="csv-check"><input type="checkbox" ${attr}="${esc(value)}"${checked ? " checked" : ""}><span>${label}</span></label>`;
}

function csvRegionBlock() {
  const regions = CSV_REGIONS.map((region) => ({ ...region, count: SCHOOLS.filter((row) => region.prefs.includes(row.pref)).length }))
    .filter((region) => region.count);
  const region = CSV_REGIONS.find((row) => row.name === csvRegion);
  const prefs = region ? csvPrefs().filter((row) => region.prefs.includes(row.pref)) : [];
  const n = SCHOOLS.filter((row) => csvRegionPicked.has(row.pref)).length;
  return `
    <div class="csv-step">
      <label class="csv-label" for="csv-region">地方から選択</label>
      <select id="csv-region" class="input select csv-select" data-csv-region="1">
        <option value="">地方を選ぶ</option>
        ${regions.map((row) => `<option value="${esc(row.name)}"${row.name === csvRegion ? " selected" : ""}>${esc(row.name)}（${row.count}校）</option>`).join("")}
      </select>
      ${region ? `
        <div class="csv-checks" role="group" aria-label="${esc(region.name)}の都道府県">
          ${prefs.map((row) => csvCheck("data-csv-pick-pref", row.pref, `${esc(row.name)}<small>${row.count}校</small>`, csvRegionPicked.has(row.pref))).join("")}
        </div>
        <div class="csv-row">
          <button type="button" class="btn btn-small" data-csv="region"${n ? "" : " disabled"}>選んだ都道府県をダウンロード（${n}校）</button>
          <button type="button" class="find-clear" data-csv-all="pref">${prefs.every((row) => csvRegionPicked.has(row.pref)) ? "すべて外す" : "すべて選ぶ"}</button>
        </div>` : ""}
    </div>`;
}

function csvPrefBlock() {
  const prefs = csvPrefs();
  const schools = csvPref ? SCHOOLS.filter((row) => row.pref === csvPref) : [];
  const n = schools.filter((row) => csvSchoolPicked.has(row.id)).length;
  return `
    <div class="csv-step">
      <label class="csv-label" for="csv-pref">都道府県から選択</label>
      <select id="csv-pref" class="input select csv-select" data-csv-pref="1">
        <option value="0">都道府県を選ぶ</option>
        ${prefs.map((row) => `<option value="${row.pref}"${row.pref === csvPref ? " selected" : ""}>${esc(row.name)}（${row.count}校）</option>`).join("")}
      </select>
      ${csvPref ? `
        <input type="search" class="input csv-school-q" data-csv-school-q="1" value="${esc(csvSchoolQ)}" placeholder="学校名で探す（例：北野）" aria-label="${esc(schools[0].prefName)}の学校を学校名で探す" autocomplete="off">
        <div class="csv-checks is-schools" role="group" aria-label="${esc(schools[0].prefName)}の学校">
          ${schools.map((row) => csvCheck("data-csv-pick-school", row.id, esc(row.name), csvSchoolPicked.has(row.id))).join("")}
          <p class="csv-none" hidden>当てはまる学校はありません</p>
        </div>
        <div class="csv-row">
          <button type="button" class="btn btn-small" data-csv="schools"${n ? "" : " disabled"}>選んだ学校をダウンロード（${n}校）</button>
          <button type="button" class="find-clear" data-csv-all="school">${csvAllLabel(schools)}</button>
        </div>` : ""}
    </div>`;
}

// 「すべて選ぶ」は、いま出ている学校（検索で当てはまる学校）が対象
function csvShownSchools() {
  return SCHOOLS.filter((row) => row.pref === csvPref && csvSchoolHit(row));
}

function csvAllLabel() {
  const shown = csvShownSchools();
  const word = csvSchoolQ ? "出ている学校を" : "";
  return shown.length && shown.every((row) => csvSchoolPicked.has(row.id)) ? `${word}すべて外す` : `${word}すべて選ぶ`;
}

function csvApplySchoolQ() {
  let shown = 0;
  document.querySelectorAll("[data-csv-pick-school]").forEach((box) => {
    const hit = csvSchoolHit(schoolById(box.dataset.csvPickSchool));
    box.closest(".csv-check").hidden = !hit;
    if (hit) shown += 1;
  });
  const none = document.querySelector(".csv-none");
  if (none) none.hidden = shown > 0;
  const all = document.querySelector('[data-csv-all="school"]');
  if (all) all.textContent = csvAllLabel();
}

function csvPanelInner() {
  return `
    <h2 id="csv-h" class="csv-h">データセットダウンロード（CSV）</h2>
    <div class="csv-row">
      <button type="button" class="btn btn-small" data-csv="all">すべて（${SCHOOLS.length.toLocaleString("ja-JP")}校）</button>
    </div>
    <div class="csv-steps">${csvRegionBlock()}${csvPrefBlock()}</div>
    <p class="csv-note">公立高校だけです（私立・国立は入っていません）。値と元の文書の URL だけで、校則の本文は入っていません。千葉以外は AI の下書き（人の確認前）です。</p>`;
}

function csvPanel(rows) {
  return `<section class="card csv-panel" aria-labelledby="csv-h">${csvPanelInner()}</section>`;
}

// 選んだものが変わったら、枠の中だけを描き直す（一覧はそのまま）
function csvRedraw(focusSelector) {
  const panel = document.querySelector(".csv-panel");
  if (!panel) return;
  panel.innerHTML = csvPanelInner();
  csvApplySchoolQ();
  const next = focusSelector && panel.querySelector(focusSelector);
  if (next) next.focus();
}

const CSV_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16.5v3h15v-3"/></svg>`;

function csvRowButton(row) {
  return `<button type="button" class="btn sub csv-one" data-csv-school="${esc(row.id)}" aria-label="${esc(row.name)}をダウンロード（CSV）" title="ダウンロード（CSV）">${CSV_ICON}</button>`;
}

document.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches("[data-csv-region]")) {
    csvRegion = target.value;
    const region = CSV_REGIONS.find((row) => row.name === csvRegion);
    // 地方を選んだら、その地方の都道府県をはじめから全部選んでおく
    csvRegionPicked = new Set(region ? csvPrefs().filter((row) => region.prefs.includes(row.pref)).map((row) => row.pref) : []);
    csvRedraw("#csv-region");
  } else if (target.matches("[data-csv-pref]")) {
    csvPref = Number(target.value);
    // 学校は、はじめは何も選ばない（必要な学校だけを選ぶ）
    csvSchoolPicked = new Set();
    csvSchoolQ = "";
    csvRedraw("#csv-pref");
  } else if (target.matches("[data-csv-pick-pref]")) {
    const pref = Number(target.dataset.csvPickPref);
    if (target.checked) csvRegionPicked.add(pref);
    else csvRegionPicked.delete(pref);
    csvRedraw(`[data-csv-pick-pref="${pref}"]`);
  } else if (target.matches("[data-csv-pick-school]")) {
    const id = target.dataset.csvPickSchool;
    if (target.checked) csvSchoolPicked.add(id);
    else csvSchoolPicked.delete(id);
    // 学校の一覧はスクロールしていることがあるので、描き直さずにボタンだけ直す
    const schools = SCHOOLS.filter((row) => row.pref === csvPref);
    const n = schools.filter((row) => csvSchoolPicked.has(row.id)).length;
    const button = document.querySelector('[data-csv="schools"]');
    button.textContent = `選んだ学校をダウンロード（${n}校）`;
    button.disabled = !n;
    document.querySelector('[data-csv-all="school"]').textContent = csvAllLabel();
  }
});

document.addEventListener("click", (event) => {
  const one = event.target.closest("[data-csv-school]");
  if (one) {
    const row = schoolById(one.dataset.csvSchool);
    csvSave([row], row.fullName);
    return;
  }
  const all = event.target.closest("[data-csv-all]");
  if (all) {
    if (all.dataset.csvAll === "pref") {
      const region = CSV_REGIONS.find((row) => row.name === csvRegion);
      const prefs = csvPrefs().filter((row) => region.prefs.includes(row.pref)).map((row) => row.pref);
      csvRegionPicked = prefs.every((pref) => csvRegionPicked.has(pref)) ? new Set() : new Set(prefs);
    } else {
      const ids = csvShownSchools().map((row) => row.id);
      const off = ids.every((id) => csvSchoolPicked.has(id));
      ids.forEach((id) => { if (off) csvSchoolPicked.delete(id); else csvSchoolPicked.add(id); });
    }
    csvRedraw(`[data-csv-all="${all.dataset.csvAll}"]`);
    return;
  }
  const button = event.target.closest("[data-csv]");
  if (!button) return;
  const kind = button.dataset.csv;
  if (kind === "all") csvSave(SCHOOLS, "全国");
  if (kind === "compare") {
    const rows = compareIds.map(schoolById).filter(Boolean);
    csvSave(rows, `並べた${rows.length}校`);
  }
  if (kind === "region") {
    const rows = SCHOOLS.filter((row) => csvRegionPicked.has(row.pref));
    const names = [...new Set(rows.map((row) => row.prefName))];
    csvSave(rows, names.length === 1 ? names[0] : csvRegion);
  }
  if (kind === "schools") {
    const rows = SCHOOLS.filter((row) => row.pref === csvPref && csvSchoolPicked.has(row.id));
    csvSave(rows, rows.length === 1 ? rows[0].fullName : `${rows[0].prefName}_${rows.length}校`);
  }
});


/* トップの一覧：並べ替えと、チェックした学校の操作（CSV・並べる）。
 * 並べ替えは都道府県の中で行う（都道府県の順は変えない）。値の大きさの順位は作らないので、並べ替えるのは番号・学校名・改訂日だけ */
let findSort = "no";
const findPicked = new Set();

// 改訂日を並べ替え用の数にする（2025-04 → 202504、2026年度 → 202604、日付の無いものは null）
function revisedKey(row) {
  const raw = row.docRevised || "";
  const m = raw.match(/^(\d{4})(?:[-/年](\d{1,2}))?/);
  if (!m) return null;
  return Number(m[1]) * 100 + (m[2] ? Number(m[2]) : 4);
}

function findSorted(rows) {
  if (findSort === "no") return rows;
  if (findSort === "name") return rows.slice().sort((a, b) => a.name.localeCompare(b.name, "ja"));
  const dir = findSort === "new" ? -1 : 1;
  return rows.slice().sort((a, b) => {
    const ka = revisedKey(a);
    const kb = revisedKey(b);
    if (ka === null && kb === null) return a.no.localeCompare(b.no, "ja");
    if (ka === null) return 1;
    if (kb === null) return -1;
    return (ka - kb) * dir || a.no.localeCompare(b.no, "ja");
  });
}

// 並べ替えの見出し。押すたびに切り替わる（改訂日は 新しい順 → 古い順）
function sortHead(kind, label, cls) {
  const on = kind === "revised" ? findSort === "new" || findSort === "old" : findSort === kind;
  const sort = !on ? "none" : findSort === "old" || kind !== "revised" ? "ascending" : "descending";
  const note = kind === "revised" ? (findSort === "new" ? "（新しい順）" : findSort === "old" ? "（古い順）" : "") : "";
  return `<th scope="col"${cls ? ` class="${cls}"` : ""} aria-sort="${sort}"><button type="button" class="sort-btn${on ? " is-on" : ""}" data-sort="${kind}">${esc(label)}${note}<span aria-hidden="true">${on ? (sort === "descending" ? " ↓" : " ↑") : " ↕"}</span></button></th>`;
}

function pickBox(attr, value, label, checked, mixed) {
  return `<input type="checkbox" class="pick-box" ${attr}="${esc(value)}" aria-label="${esc(label)}"${checked ? " checked" : ""}${mixed ? " data-mixed" : ""}>`;
}

// 選んだ学校の操作。質問するボタンの上に出る
function pickBarInner() {
  const n = findPicked.size;
  if (!n) return "";
  return `
    <p class="pick-n"><b>${n}</b>校を選択中</p>
    <div class="pick-act">
      <button type="button" class="btn btn-small" data-pick-do="csv">ダウンロード（CSV）</button>
      <button type="button" class="btn btn-small sub" data-pick-do="compare"${n >= 2 && n <= 3 ? "" : " disabled"}>並べて比較（2〜3校）</button>
      <button type="button" class="find-clear" data-pick-do="clear">選択解除</button>
    </div>`;
}

function pickBar() {
  return `<div class="pick-bar" role="region" aria-label="選んだ学校"${findPicked.size ? "" : " hidden"}>${pickBarInner()}</div>`;
}

// チェックを変えたら、表は描き直さず、チェックの状態と操作の帯だけを直す
function pickRefresh() {
  document.querySelectorAll("[data-pick]").forEach((box) => {
    box.checked = findPicked.has(box.dataset.pick);
    box.closest("tr").classList.toggle("is-picked", box.checked);
  });
  const group = (boxes, head) => {
    const on = boxes.filter((box) => box.checked).length;
    head.checked = boxes.length > 0 && on === boxes.length;
    head.indeterminate = on > 0 && on < boxes.length;
  };
  document.querySelectorAll("[data-pick-pref]").forEach((head) => {
    group([...head.closest("tbody").querySelectorAll("[data-pick]")], head);
  });
  const all = document.querySelector("[data-pick-all]");
  if (all) group([...document.querySelectorAll("[data-pick]")], all);
  const bar = document.querySelector(".pick-bar");
  if (bar) {
    bar.innerHTML = pickBarInner();
    bar.hidden = !findPicked.size;
  }
}

document.addEventListener("change", (event) => {
  const box = event.target;
  if (box.matches("[data-pick]")) {
    if (box.checked) findPicked.add(box.dataset.pick);
    else findPicked.delete(box.dataset.pick);
  } else if (box.matches("[data-pick-pref], [data-pick-all]")) {
    const scope = box.matches("[data-pick-all]") ? document : box.closest("tbody");
    scope.querySelectorAll("[data-pick]").forEach((one) => {
      if (box.checked) findPicked.add(one.dataset.pick);
      else findPicked.delete(one.dataset.pick);
    });
  } else {
    return;
  }
  pickRefresh();
  announce(`${findPicked.size}校を選択中`);
});

document.addEventListener("click", (event) => {
  const sort = event.target.closest("[data-sort]");
  if (sort) {
    const kind = sort.dataset.sort;
    findSort = kind === "revised" ? (findSort === "new" ? "old" : "new") : kind;
    render();
    const again = document.querySelector(`[data-sort="${kind}"]`);
    if (again) again.focus({ preventScroll: true });
    return;
  }
  const action = event.target.closest("[data-pick-do]");
  if (!action) return;
  const rows = SCHOOLS.filter((row) => findPicked.has(row.id));
  const kind = action.dataset.pickDo;
  if (kind === "csv") csvSave(rows, rows.length === 1 ? rows[0].fullName : `選んだ${rows.length}校`);
  if (kind === "clear") {
    findPicked.clear();
    pickRefresh();
    announce("選択を外しました");
  }
  if (kind === "compare" && rows.length >= 2 && rows.length <= 3) {
    // 選んだ学校で、並べる学校を入れ替える
    compareIds = rows.map((row) => row.id);
    saveCompare(compareIds);
    go("compare");
  }
});

// トップの地方・都道府県の欄
document.addEventListener("change", (event) => {
  const select = event.target.closest("[data-place]");
  if (!select) return;
  const state = parseHash();
  const next = { ...state.filters };
  const key = select.dataset.place;
  if (select.value) next[key] = [select.value];
  else delete next[key];
  // 地方を変えたら、その地方に無い都道府県は外す
  if (key === "region" && next.pref) {
    const region = CSV_REGIONS.find((row) => row.name === select.value);
    const code = SCHOOLS.find((row) => row.prefName === next.pref[0]).pref;
    if (region && !region.prefs.includes(code)) delete next.pref;
  }
  // 都道府県を選んだら、地方もそろえる
  if (key === "pref" && select.value) {
    const code = SCHOOLS.find((row) => row.prefName === select.value).pref;
    next.region = [CSV_REGIONS.find((row) => row.prefs.includes(code)).name];
  }
  go(findPath(next, state.q), { replace: true });
});

// トップの一覧：都道府県ごとに畳む・開く（はじめは畳んでおく）
const findOpenPrefs = new Set();
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pref-toggle]");
  if (!button) return;
  const pref = Number(button.dataset.prefToggle);
  const open = !findOpenPrefs.has(pref);
  if (open) findOpenPrefs.add(pref);
  else findOpenPrefs.delete(pref);
  button.setAttribute("aria-expanded", open ? "true" : "false");
  button.closest("tbody").classList.toggle("is-closed", !open);
});

document.addEventListener("input", (event) => {
  if (!event.target.matches("[data-csv-school-q]")) return;
  csvSchoolQ = event.target.value.trim();
  csvApplySchoolQ();
});

// 「質問する」の上の、学校検索（ほかの画面ではページの先頭）に戻るボタン。少し下まで読んだときだけ出す
const toTop = document.createElement("button");
toTop.type = "button";
toTop.className = "to-top";
toTop.hidden = true;
toTop.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6 5 15h14Z" fill="currentColor"/><path d="M5 19h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
document.body.appendChild(toTop);

function toTopTarget() {
  return parseHash().view === "find" ? document.querySelector(".find-setup") : null;
}

function toTopRefresh() {
  const target = toTopTarget();
  const label = target ? "学校検索に戻る" : "ページの先頭に戻る";
  toTop.setAttribute("aria-label", label);
  toTop.title = label;
  const limit = target ? target.getBoundingClientRect().bottom + window.scrollY : 400;
  toTop.hidden = window.scrollY < Math.max(limit, 400);
}

toTop.addEventListener("click", () => {
  const target = toTopTarget();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (target) {
    const y = target.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar-h")) || 60) - 12;
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
    const field = target.querySelector("input[type=search], input");
    if (field) setTimeout(() => field.focus({ preventScroll: true }), reduce ? 0 : 400);
  } else {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }
});
window.addEventListener("scroll", toTopRefresh, { passive: true });
window.addEventListener("hashchange", () => setTimeout(toTopRefresh, 0));
