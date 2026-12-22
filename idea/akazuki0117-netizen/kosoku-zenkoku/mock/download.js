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
  const head = ["都道府県", "学校コード", "学校名", "課程", "所在地", "文書の種類", "改訂日", "確認日", "読めた範囲", "人の確認", "校則の文書", "掲載先"]
    .concat(RULE_ITEMS.map((item) => item.label))
    .concat(DATA_ITEMS.map((item) => item.label));
  const lines = rows.map((row) => [
    row.prefName, row.code || "", row.fullName, row.course, row.edu.A10 || row.edu.A04 || row.cityName || "",
    row.docTitle, revisedText(row), row.checkedOn, row.coverage, row.draft ? "まだ（AI の下書き）" : "文書と照らし合わせ済み",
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

// トップの一覧の上に置く枠
function csvPanel(rows) {
  const prefs = csvPrefs();
  const regions = CSV_REGIONS.map((region) => ({ ...region, count: SCHOOLS.filter((row) => region.prefs.includes(row.pref)).length }))
    .filter((region) => region.count);
  return `
    <section class="card csv-panel" aria-labelledby="csv-h">
      <h2 id="csv-h" class="csv-h">ダウンロード（CSV）</h2>
      <div class="csv-row">
        <button type="button" class="btn btn-small" data-csv="all">すべて（${SCHOOLS.length}校）</button>
        ${rows.length < SCHOOLS.length ? `<button type="button" class="btn btn-small sub" data-csv="now">いまの絞り込み（${rows.length}校）</button>` : ""}
        <span class="csv-pick">
          <label for="csv-region" class="sr-only">地方</label>
          <select id="csv-region" class="input select csv-select">
            ${regions.map((region) => `<option value="${esc(region.name)}">${esc(region.name)}（${region.count}校）</option>`).join("")}
          </select>
          <button type="button" class="btn btn-small sub" data-csv="region">地方ごと</button>
        </span>
        <span class="csv-pick">
          <label for="csv-pref" class="sr-only">都道府県</label>
          <select id="csv-pref" class="input select csv-select">
            ${prefs.map((row) => `<option value="${row.pref}">${esc(row.name)}（${row.count}校）</option>`).join("")}
          </select>
          <button type="button" class="btn btn-small sub" data-csv="pref">都道府県ごと</button>
        </span>
      </div>
      <p class="csv-note">値と元の文書の URL だけで、校則の本文は入っていません。千葉以外は AI の下書き（人の確認前）です。</p>
      <nav class="csv-jump" aria-label="一覧の中の都道府県へ移る">
        ${prefs.map((row) => `<button type="button" class="csv-jump-btn" data-pref-jump="${row.pref}">${esc(row.name)}</button>`).join("")}
      </nav>
    </section>`;
}

function csvRowButton(row) {
  return `<button type="button" class="btn sub csv-one" data-csv-school="${esc(row.id)}" aria-label="${esc(row.name)}の CSV をダウンロード">CSV</button>`;
}

document.addEventListener("click", (event) => {
  const one = event.target.closest("[data-csv-school]");
  if (one) {
    const row = schoolById(one.dataset.csvSchool);
    csvSave([row], row.fullName);
    return;
  }
  const jump = event.target.closest("[data-pref-jump]");
  if (jump) {
    const head = document.getElementById("pref-" + jump.dataset.prefJump);
    if (head) head.scrollIntoView({ behavior: "smooth", block: "start" });
    else announce("いまの絞り込みには、この都道府県の学校がありません");
    return;
  }
  const button = event.target.closest("[data-csv]");
  if (!button) return;
  const kind = button.dataset.csv;
  if (kind === "all") csvSave(SCHOOLS, "全国");
  if (kind === "now") {
    const state = parseHash();
    csvSave(matchingSchools(state.filters, state.q), "絞り込み");
  }
  if (kind === "region") {
    const region = CSV_REGIONS.find((row) => row.name === document.getElementById("csv-region").value);
    csvSave(SCHOOLS.filter((row) => region.prefs.includes(row.pref)), region.name);
  }
  if (kind === "pref") {
    const pref = Number(document.getElementById("csv-pref").value);
    const rows = SCHOOLS.filter((row) => row.pref === pref);
    csvSave(rows, rows[0].prefName);
  }
});
