/* 学校のデータ：校則以外の項目（生徒数・入試・進路など）。
 * 値は CHIBA-HS-EDU-2026.csv から build_schools.py が schools.js の edu に入れる（項目コードは元のデータと同じ）。
 * 数値は区分（例：400〜600人未満）に分けて、校則と同じ「項目 × 値」で探す・分析・分布に出す。実際の数値は区分と並べて出す。
 * script.js より先に読み込む（画面を描く関数は、script.js の定義を使う）。
 *
 * show: false の項目は、比べる必要性が薄そうなもの（検討中）。どの画面にも出さない。出すときは true にするだけでよい。
 * filter: false の項目は、値の種類が多すぎるので、並べると学校の画面にだけ出す（探す・分析・分布には出さない）。
 * 数値の大きい順の並べ替え、順位、「上位◯校」は出さない。区分の名前は数値の範囲だけにする。 */

const NO_DATA = "データなし";

const EDU_SOURCES = {
  list: { name: "県立中・高等学校名簿", when: "2026年6月" },
  area: { name: "全日制普通科の通学区域", when: "2025年9月" },
  book: { name: "令和7年版教育便覧", when: "2025年5月1日時点" },
  exam: { name: "令和8年度入試の志願者確定数", when: "2026年2月" },
  mark: { name: "SSH研究指定校・進学指導重点校", when: "令和8年度" },
  area4: { name: "地域協議会の基礎資料", when: "" }
};

// scope："ft" は全日制だけの値、"all" は学校全体の値（定時制を併設する学校では、定時制の分も入る）
// year：学校によって時点が違う項目の、時点の列。bins：区分の境目（この値から次の区分）
const EDU_ITEMS = [
  { id: "A04", group: "学校", label: "所在地（市区町村）", kind: "text", source: "list", show: true, filter: false },
  { id: "A14", group: "学校", label: "学区", kind: "text", prefix: "第", unit: "学区", source: "area", show: true },
  { id: "A08", group: "学校", label: "課程", kind: "text", source: "book", show: false },
  { id: "A10", group: "学校", label: "所在地", kind: "text", source: "list", show: false, filter: false },
  { id: "C05", group: "学校", label: "SSH（スーパーサイエンスハイスクール）の指定", kind: "flag", source: "mark", show: false },
  { id: "C06", group: "学校", label: "進学指導重点校", kind: "flag", source: "mark", show: false },

  { id: "B01", group: "生徒・教員", label: "生徒数", unit: "人", digits: 0, bins: [400, 600, 800, 1000], scope: "ft", source: "book", show: true },
  { id: "B02", group: "生徒・教員", label: "男子の生徒数", unit: "人", digits: 0, bins: [200, 400, 600], scope: "ft", source: "book", show: false },
  { id: "B03", group: "生徒・教員", label: "女子の生徒数", unit: "人", digits: 0, bins: [200, 400, 600], scope: "ft", source: "book", show: false },
  { id: "B04", group: "生徒・教員", label: "女子生徒の割合", unit: "%", digits: 1, bins: [40, 50, 60], scope: "ft", source: "book", show: true },
  { id: "B08", group: "生徒・教員", label: "教員1人当たりの生徒数", unit: "人", digits: 1, bins: [10, 12, 14, 16], scope: "all", source: "book", show: true },
  { id: "B05", group: "生徒・教員", label: "教員数", unit: "人", digits: 0, bins: [40, 50, 60], scope: "all", source: "book", show: false },
  { id: "B06", group: "生徒・教員", label: "女性教員の割合", unit: "%", digits: 1, bins: [30, 40], scope: "all", source: "book", show: false },
  { id: "B07", group: "生徒・教員", label: "職員数", unit: "人", digits: 0, bins: [6, 9], scope: "all", source: "book", show: false },

  { id: "C02", group: "入試", label: "募集人員", unit: "人", digits: 0, bins: [160, 240, 320], scope: "ft", source: "exam", show: true },
  { id: "C04", group: "入試", label: "倍率", unit: "倍", digits: 2, bins: [0.8, 1.0, 1.2], binDigits: 1, scope: "ft", source: "exam", show: true,
    note: "志願者数を募集人員で割った値です。" },
  { id: "C01", group: "入試", label: "募集定員", unit: "人", digits: 0, bins: [160, 240, 320], scope: "ft", source: "exam", show: false },
  { id: "C03", group: "入試", label: "志願者数", unit: "人", digits: 0, bins: [100, 200, 300, 400], scope: "ft", source: "exam", show: false },

  { id: "D03", group: "進路・部活動", label: "大学進学の割合", unit: "%", digits: 1, bins: [20, 40, 60, 80], year: "D01", source: "area4", show: true },
  { id: "D05", group: "進路・部活動", label: "専修学校進学の割合", unit: "%", digits: 1, bins: [10, 20, 30, 40], year: "D01", source: "area4", show: true },
  { id: "D06", group: "進路・部活動", label: "就職の割合", unit: "%", digits: 1, bins: [5, 20, 40], year: "D01", source: "area4", show: true },
  { id: "D08", group: "進路・部活動", label: "部活動の加入率", unit: "%", digits: 1, bins: [50, 70, 100], year: "D07", source: "area4", show: true,
    note: "兼部も数えるので、100%を超えることがあります。" },
  { id: "D02", group: "進路・部活動", label: "卒業者数", unit: "人", digits: 0, bins: [150, 250, 350], year: "D01", source: "area4", show: false },
  { id: "D04", group: "進路・部活動", label: "4年制大学進学の割合", unit: "%", digits: 1, bins: [20, 40, 60, 80], year: "D01", source: "area4", show: false }
];

const EDU_SHOWN = EDU_ITEMS.filter((item) => item.show);

// 校則は全日制なのに、ほかの値が定時制のものしかない学校（佐倉南）。数値は出さない
function eduOtherCourse(item, row) {
  return item.kind !== "text" && !row.edu.A08.includes("全日制");
}

function eduHas(item, row) {
  return !eduOtherCourse(item, row) && row.edu[item.id] !== "";
}

function eduNum(n, digits, grouping) {
  return n.toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: grouping });
}

function eduNumber(item, n) {
  return eduNum(n, item.digits, true) + item.unit;
}

// 区分の名前。URL とボタンの値に使うので、桁区切りのカンマは入れない
function eduBinLabels(item) {
  const f = (n) => eduNum(n, item.binDigits || 0, false);
  const b = item.bins;
  return [`${f(b[0])}${item.unit}未満`]
    .concat(b.slice(1).map((to, index) => `${f(b[index])}〜${f(to)}${item.unit}未満`))
    .concat(`${f(b[b.length - 1])}${item.unit}以上`);
}

function eduText(item, row) {
  if (!eduHas(item, row)) return NO_DATA;
  const raw = row.edu[item.id];
  // 千葉の学区は番号だけなので「第1学区」にする。北海道の学区（石狩学区など）は名前のまま
  if (item.kind === "text") return /^\d+$/.test(raw) ? (item.prefix || "") + raw + (item.unit || "") : raw;
  if (item.kind === "flag") return raw === "1" ? "指定あり" : "指定なし";
  return eduNumber(item, Number(raw));
}

// 区分。数値でない項目は値そのもの
function eduBin(item, row) {
  if (!eduHas(item, row)) return NO_DATA;
  if (!item.bins) return eduText(item, row);
  const n = Number(row.edu[item.id]);
  return eduBinLabels(item)[item.bins.filter((edge) => n >= edge).length];
}

// 時点：2025-03 → 2025年3月卒、2025 → 2025年度
function eduYear(item, row) {
  if (!item.year || !eduHas(item, row)) return "";
  const [year, month] = row.edu[item.year].split("-");
  return month ? `${year}年${Number(month)}月卒` : `${year}年度`;
}

function eduYears(item) {
  return [...new Set(SCHOOL_DATA.map((row) => eduYear(item, row)).filter(Boolean))].sort();
}

// 値の下に添える注記（時点、定時制を含む）
// 入試の時点。千葉は令和8年度入試（2026年2月）、北海道は Kitapath の「前年度選抜結果」（2026年12月に取得）
function eduExamWhen(item, row) {
  if (item.source !== "exam") return "";
  const hokkaido = row.pref === 1 || String(row.id || "").startsWith("h");
  return hokkaido ? "前年度選抜の結果（2026年12月取得）" : "令和8年度入試（2026年2月）";
}

function eduMarks(item, row) {
  if (!eduHas(item, row)) return [];
  return [eduYear(item, row), eduExamWhen(item, row), item.scope === "all" && row.edu.A08.includes("定時制") ? "定時制を含む" : ""].filter(Boolean);
}

function eduSource(item) {
  const source = EDU_SOURCES[item.source];
  // 全国版：所在地は全国の学校の一覧、北海道の値は北海道教育委員会の Kitapath
  const where = item.id === "A04" || item.id === "A10" ? "。千葉以外は文部科学省の学校コード一覧"
    : item.source === "exam" ? "。北海道は北海道教育委員会「Kitapath」の前年度選抜結果（2026年12月取得）" : "。北海道は北海道教育委員会「Kitapath」";
  return `千葉県教育委員会「${source.name}」${source.when ? `（${source.when}）` : ""}${where}`;
}

// 分布の画面の説明と、探すの項目の説明
function eduHint(item) {
  const years = eduYears(item);
  const missing = SCHOOL_DATA.filter((row) => !eduHas(item, row)).length;
  return [
    `${eduSource(item)}。`,
    item.note || "",
    item.scope === "ft" ? "定時制を併設する学校も、全日制だけの値です。" : "",
    item.scope === "all" ? "定時制を併設する学校は、定時制の分も含みます。" : "",
    years.length > 1 ? `時点が学校によって違います（${years.join("・")}）。` : "",
    missing ? `${NO_DATA}は、県の資料に値がない学校です（${missing}校）。` : ""
  ].join("");
}

function eduValues(item) {
  let values;
  if (item.bins) values = eduBinLabels(item);
  else if (item.kind === "flag") values = ["指定あり", "指定なし"];
  else {
    values = [...new Set(SCHOOL_DATA.filter((row) => eduHas(item, row)).map((row) => eduText(item, row)))]
      .sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
  }
  return SCHOOL_DATA.some((row) => !eduHas(item, row)) ? values.concat(NO_DATA) : values;
}

// 探す・分析・分布に出す項目。校則の項目（RULE_ITEMS）と同じ形にする
const DATA_ITEMS = EDU_SHOWN.filter((item) => item.filter !== false).map((edu) => ({
  id: edu.id,
  group: edu.group,
  label: edu.label,
  values: eduValues(edu),
  hint: eduHint(edu),
  data: edu
}));

// 全体の中央値。時点が違う学校は混ぜない
function eduMedian(item, year) {
  const list = SCHOOLS.filter((other) => eduHas(item, other) && eduYear(item, other) === year)
    .map((other) => Number(other.edu[item.id]))
    .sort((a, b) => a - b);
  const mid = list.length >> 1;
  return { n: list.length, value: list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2 };
}

// 一覧や地図の上の短い表示：値と時点
function eduShort(item, row) {
  const marks = eduMarks(item, row);
  return `<span class="edu-val">${esc(eduText(item, row))}</span>${marks.length ? `<span class="edu-mark">${esc(marks.join("・"))}</span>` : ""}`;
}

function eduItemOf(edu) {
  return DATA_ITEMS.find((item) => item.id === edu.id);
}

// ---- 並べる：学校のデータの表 ----------------------------------------------------

function eduCell(item, row, open) {
  if (!eduHas(item, row)) {
    const why = eduOtherCourse(item, row) ? "元のデータは定時制の値だけ" : "県の資料に値がない";
    return `
      <td>
        <span class="sr-only">${esc(row.name)}：</span>
        <span class="val val-none">${NO_DATA}</span>
        ${open || eduOtherCourse(item, row) ? `<span class="cmp-more"><span>${why}</span></span>` : ""}
      </td>`;
  }
  let more = "";
  if (open && item.bins) {
    const median = eduMedian(item, eduYear(item, row));
    more = `<span class="cmp-more"><span>全体の中央値：${eduNumber(item, median.value)}（${item.year ? `${eduYear(item, row)}の` : ""}${median.n}校）</span></span>`;
  } else if (open) {
    const same = SCHOOLS.filter((other) => eduHas(item, other) && other.edu[item.id] === row.edu[item.id]).length;
    more = `<span class="cmp-more"><span>全体：${same} / ${SCHOOLS.length}校</span></span>`;
  }
  return `
    <td>
      <span class="sr-only">${esc(row.name)}：</span>
      ${eduShort(item, row)}
      ${more}
    </td>`;
}

// 数値はほぼ必ず違うので「違う項目だけ」は効かせない。大小の色分け・並べ替え・点数は付けない
function eduTable(rows) {
  const names = [...new Set(EDU_SHOWN.map((item) => item.group))];
  const bodies = names.map((name) => {
    const lines = EDU_SHOWN.filter((item) => item.group === name).map((item) => {
      const key = "edu-" + item.id;
      const open = compareOpen.has(key);
      const years = new Set(rows.filter((row) => eduHas(item, row)).map((row) => eduYear(item, row)));
      const notes = [
        years.size > 1 ? "学校によって時点が違います" : "",
        open && item.note ? item.note : "",
        open ? `出典：${eduSource(item)}` : ""
      ].filter(Boolean);
      const dist = open && eduItemOf(item)
        ? `<button type="button" class="t-link edu-note" data-item="${esc(item.id)}">${esc(item.label)}の分布を見る<span aria-hidden="true"> ›</span></button>`
        : "";
      return `
        <tr class="cmp-row${open ? " is-open" : ""}" id="cmp-r-${key}">
          <th scope="row">
            <button type="button" class="cmp-item" data-cmp-row="${key}" aria-expanded="${open ? "true" : "false"}"><span>${esc(item.label)}</span></button>
            ${notes.map((note) => `<span class="edu-note">${esc(note)}</span>`).join("")}
            ${dist}
          </th>
          ${rows.map((row) => eduCell(item, row, open)).join("")}
        </tr>`;
    }).join("");
    return `
      <tbody class="cmp-group">
        <tr class="cmp-ghead"><th scope="rowgroup" colspan="${rows.length + 1}">${esc(name)}</th></tr>
        ${lines}
      </tbody>`;
  }).join("");
  return `
    <section class="cmp-edu" aria-labelledby="sec-4">
      ${secHead("学校のデータ", "sec-4")}
      <div class="card cmp" style="--cmp-cols:${rows.length}">
        <table class="cmp-table">
          <thead><tr><th scope="col" class="cmp-corner">項目</th>${rows.map((row) => `
            <th scope="col"><button type="button" class="t-link" data-open-school="${esc(row.id)}">${esc(shortName(row))}</button></th>`).join("")}</tr></thead>
          ${bodies}
        </table>
      </div>
    </section>`;
}

// ---- 学校の画面：学校のデータのカード ---------------------------------------------

function eduSchoolCard(row) {
  const names = [...new Set(EDU_SHOWN.map((item) => item.group))];
  const body = names.map((name) => `
    <tbody>
      <tr class="edu-ghead"><th scope="rowgroup" colspan="3">${esc(name)}</th></tr>
      ${EDU_SHOWN.filter((item) => item.group === name).map((item) => {
        const listed = eduItemOf(item);
        const bin = eduBin(item, row);
        const same = SCHOOLS.filter((other) => eduBin(item, other) === bin).length;
        const label = listed
          ? `<button type="button" class="t-link" data-item="${esc(item.id)}">${esc(item.label)}</button>`
          : esc(item.label);
        return `
          <tr>
            <th scope="row" class="r-item">${label}</th>
            <td class="r-val">${eduHas(item, row) ? eduShort(item, row) : `<span class="val val-none">${NO_DATA}</span>`}</td>
            <td class="r-where">${listed && eduHas(item, row)
              ? `${item.bins ? `${esc(bin)}の区分に<br>` : ""}全体${same}校`
              : "—"}</td>
          </tr>`;
      }).join("")}
    </tbody>`).join("");
  const other = row.pref !== 12 && row.pref !== 1
    ? `<p class="edu-lead">生徒数・入試・進路などの学校のデータは、いまは千葉と北海道だけです（所在地は全国）。</p>`
    : eduOtherCourse({}, row)
    ? `<p class="edu-lead">この学校の生徒数・入試・進路の公表値は定時制のものだけなので、${NO_DATA}にしています。</p>`
    : "";
  return `
    <section class="card rules" aria-labelledby="g-edu">
      <h2 id="g-edu" class="jump-target">学校のデータ</h2>
      ${other}
      <table class="rule-table edu-table">
        <thead><tr><th scope="col" class="r-item">項目</th><th scope="col" class="r-val">この学校の値</th><th scope="col" class="r-where">全体で同じ区分</th></tr></thead>
        ${body}
      </table>
      <p class="edu-lead">千葉県教育委員会・北海道教育委員会の公表値をもとにしています（所在地は全国の学校の一覧から）。項目名を押すと、全体の分布と出典を見られます。</p>
    </section>`;
}

// ---- 分布の画面：数値の並び ---------------------------------------------------

// 1校を1つの点にして、数値の位置に並べる。点の色は区分の色。同じ位置の点は上に積む。
// 時点が違う学校は、時点ごとに段を分ける（混ぜて比べない）
function eduStrip(item, openValue) {
  const edu = item.data;
  if (!edu.bins) return "";
  const all = SCHOOLS.filter((row) => eduHas(edu, row));
  const nums = all.map((row) => Number(row.edu[edu.id]));
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const x = (n) => (hi > lo ? ((n - lo) / (hi - lo)) * 100 : 50);
  const labels = eduBinLabels(edu);
  const years = edu.year ? eduYears(edu) : [""];
  const rows = years.map((year) => {
    const list = all.filter((row) => eduYear(edu, row) === year)
      .sort((a, b) => Number(a.edu[edu.id]) - Number(b.edu[edu.id]) || a.no.localeCompare(b.no));
    const stack = {};
    let top = 0;
    const dots = list.map((row) => {
      const at = x(Number(row.edu[edu.id]));
      const cell = Math.round(at / 1.6);
      const level = (stack[cell] = (stack[cell] || 0) + 1) - 1;
      top = Math.max(top, level);
      const bin = eduBin(edu, row);
      const tone = segTone(bin, labels.indexOf(bin), item);
      const dim = openValue && openValue !== bin;
      return `<button type="button" class="strip-dot ${tone}${dim ? " is-dim" : ""}" style="left:${at.toFixed(2)}%;bottom:${level * 9}px" data-open-school="${esc(row.id)}" tabindex="-1" title="${esc(row.name)}　${esc(eduText(edu, row))}"></button>`;
    }).join("");
    const median = eduMedian(edu, year);
    return `
      <div class="strip-row">
        ${year ? `<p class="strip-year">${esc(year)}（${list.length}校）</p>` : ""}
        <div class="strip-plot" style="height:${top * 9 + 22}px">
          <span class="strip-median" style="left:${x(median.value).toFixed(2)}%"><span>中央値 ${esc(eduNumber(edu, median.value))}</span></span>
          ${dots}
        </div>
      </div>`;
  }).join("");
  const summary = years.map((year) => {
    const median = eduMedian(edu, year);
    return `${year ? `${year}の` : ""}${median.n}校の中央値は${eduNumber(edu, median.value)}`;
  }).join("、");
  return `
    <section class="card strip-card" aria-labelledby="strip-h">
      <h2 id="strip-h">数値の並び</h2>
      <p class="strip-lead">1つの点が1校です。点を押すと学校を開きます。${esc(summary)}です。</p>
      <div class="strip" aria-hidden="true">
        ${rows}
        <div class="strip-axis"><span>${esc(eduNumber(edu, lo))}</span><span>${esc(eduNumber(edu, hi))}</span></div>
      </div>
      <p class="strip-source">出典：${esc(eduSource(edu))}</p>
    </section>`;
}
