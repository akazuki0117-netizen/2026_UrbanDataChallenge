const LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html";
const STORAGE_KEY = "kosoku-compare";

const STANDARD_HAIR = {
  source: "千葉県議会での県教委の答弁（2025年11月）",
  text: "2024年度の黒染め指導は54校で、校則に書いてあるのは12校です。地毛証明は53校・1,461人で、校則に書いてあるのは14校です。"
};

const ITEMS = [
  {
    id: "reason_stated",
    group: "見直しの手続き",
    label: "決まりの理由・背景",
    values: ["あり", "一部", "なし"],
    hint: "ありは、ほとんどの決まりに理由が書いてある場合です。"
  },
  {
    id: "revision_procedure",
    group: "見直しの手続き",
    label: "見直す手続き",
    values: ["あり", "なし"],
    hint: "校則を見直す手続きが文書に書いてあるかです。"
  },
  {
    id: "student_voice",
    group: "見直しの手続き",
    label: "見直しに生徒が関わる仕組み",
    values: ["あり", "なし"],
    hint: "生徒会の提案など、生徒が関わる仕組みが書いてあるかです。"
  },
  {
    id: "penalty_stated",
    group: "見直しの手続き",
    label: "違反したときの指導・措置",
    values: ["あり", "なし"],
    hint: "違反したときの指導や措置が書いてあるかです。"
  },
  {
    id: "jige_shomei",
    group: "頭髪",
    label: "地毛証明",
    values: ["求める", "求めない", "書いていない"],
    hint: "地毛であることの届け出を求めるかです。",
    standard: STANDARD_HAIR
  },
  {
    id: "hair_dye",
    group: "頭髪",
    label: "染髪・脱色・パーマ",
    values: ["禁止", "一部可", "自由", "あいまい", "書いていない"],
    hint: "あいまいは、「高校生らしい」など具体的でない書き方です。",
    standard: STANDARD_HAIR,
    survey: "日本財団18歳意識調査（2024年3月）では、「パーマ・巻き髪の禁止」を見直すべきと答えた割合は71.2%です。"
  },
  {
    id: "black_dye",
    group: "頭髪",
    label: "黒く染め直す指導",
    values: ["あり", "書いていない"],
    hint: "染めた髪を元に戻す指導が書いてあるかです。",
    standard: STANDARD_HAIR,
    survey: "日本財団18歳意識調査（2024年3月）では、「頭髪の色は黒と指定する」を見直すべきと答えた割合は76.1%です。"
  },
  {
    id: "hairstyle",
    group: "頭髪",
    label: "髪型の制限",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "ツーブロック、刈り上げ、結び方、長さなどの制限です。",
    survey: "日本財団18歳意識調査（2024年3月）では、「特定の髪型を指定・禁止する」を見直すべきと答えた割合は80.2%です。"
  },
  {
    id: "underwear_color",
    group: "服装・身だしなみ",
    label: "下着の色・形",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "色や形の指定が書いてあるかです。"
  },
  {
    id: "socks_shoes",
    group: "服装・身だしなみ",
    label: "靴下・靴の色・形",
    values: ["あり", "なし", "あいまい", "書いていない"],
    hint: "靴下や靴の色・形の指定が書いてあるかです。",
    survey: "日本財団18歳意識調査（2024年3月）では、「靴下の色・長さを指定する」を見直すべきと答えた割合は76.8%です。"
  },
  {
    id: "cold_wear",
    group: "服装・身だしなみ",
    label: "防寒着の制限",
    values: ["あり", "なし", "書いていない"],
    hint: "コート、セーター、タイツ、マフラーなどの制限です。"
  },
  {
    id: "uniform_choice",
    group: "服装・身だしなみ",
    label: "制服を性別によらず選べるか",
    values: ["選べる", "選べない", "書いていない"],
    hint: "スラックスとスカートなどを、性別と別の選び方で書いてあるかです。",
    survey: "日本財団18歳意識調査（2024年3月）では、「性別ごとの制服を毎日着る」を見直すべきと答えた割合は72.9%です。"
  },
  {
    id: "makeup",
    group: "服装・身だしなみ",
    label: "化粧",
    values: ["禁止", "一部可", "自由", "あいまい", "書いていない"],
    hint: "眉を整えることや、色つきリップを含みます。"
  },
  {
    id: "accessories",
    group: "服装・身だしなみ",
    label: "ピアス・アクセサリー",
    values: ["禁止", "一部可", "自由", "あいまい", "書いていない"],
    hint: "着用の禁止、一部の許可、自由のどれが書いてあるかです。"
  },
  {
    id: "smartphone",
    group: "生活",
    label: "スマホの校内での使用",
    values: ["禁止", "一部可", "自由", "書いていない"],
    hint: "一部可は、放課後だけなど場面が限られている場合です。",
    survey: "日本財団18歳意識調査（2024年3月）では、「携帯電話の持ち込みを禁止する」を見直すべきと答えた割合は73.6%です。"
  },
  {
    id: "part_time_job",
    group: "生活",
    label: "アルバイト",
    values: ["禁止", "許可制", "自由", "書いていない"],
    hint: "許可制は、届け出や許可が書いてある場合です。"
  },
  {
    id: "motorbike",
    group: "生活",
    label: "バイク",
    values: ["禁止", "許可制", "自由", "書いていない"],
    hint: "免許の取得、乗ること、通学についての決まりです。"
  },
  {
    id: "club_required",
    group: "生活",
    label: "部活動の全員加入",
    values: ["あり", "なし", "書いていない"],
    hint: "いずれかの部活動に入ることが書いてあるかです。",
    survey: "日本財団18歳意識調査（2024年3月）では、「全員がいずれかの部活に入る」を見直すべきと答えた割合は77.1%です。"
  }
];

const SCHOOLS = [
  school("m01", "見本01", "見本高校 あおば", "生徒指導規程", "2025-04", {
    reason_stated: ["あり", "第1条"],
    revision_procedure: ["あり", "第2条"],
    student_voice: ["あり", "第2条"],
    penalty_stated: ["あり", "第20条"],
    jige_shomei: ["求めない", "第5条"],
    hair_dye: ["自由", "第5条"],
    black_dye: ["書いていない", ""],
    hairstyle: ["なし", "第5条"],
    underwear_color: ["なし", "第6条"],
    socks_shoes: ["なし", "第6条"],
    cold_wear: ["なし", "第7条"],
    uniform_choice: ["選べる", "第6条"],
    makeup: ["自由", "第8条"],
    accessories: ["一部可", "第8条"],
    smartphone: ["一部可", "第10条"],
    part_time_job: ["許可制", "第12条"],
    motorbike: ["許可制", "第13条"],
    club_required: ["なし", "第15条"]
  }),
  school("m02", "見本02", "見本高校 みどり", "生徒心得", "2024-04", {
    reason_stated: ["一部", "p.1"],
    revision_procedure: ["なし", "p.12"],
    student_voice: ["なし", "p.12"],
    penalty_stated: ["あり", "p.11"],
    jige_shomei: ["求める", "p.3"],
    hair_dye: ["禁止", "p.3"],
    black_dye: ["あり", "p.3"],
    hairstyle: ["あり", "p.3"],
    underwear_color: ["あり", "p.4"],
    socks_shoes: ["あり", "p.4"],
    cold_wear: ["あり", "p.5"],
    uniform_choice: ["選べない", "p.4"],
    makeup: ["禁止", "p.5"],
    accessories: ["禁止", "p.5"],
    smartphone: ["禁止", "p.7"],
    part_time_job: ["禁止", "p.8"],
    motorbike: ["禁止", "p.8"],
    club_required: ["あり", "p.9"]
  }),
  school("m03", "見本03", "見本高校 うみ", "校則", "書いていない", {
    reason_stated: ["なし", ""],
    revision_procedure: ["あり", "第18条"],
    student_voice: ["なし", ""],
    penalty_stated: ["なし", ""],
    jige_shomei: ["書いていない", ""],
    hair_dye: ["あいまい", "第4条"],
    black_dye: ["書いていない", ""],
    hairstyle: ["あいまい", "第4条"],
    underwear_color: ["あいまい", "第5条"],
    socks_shoes: ["あいまい", "第5条"],
    cold_wear: ["書いていない", ""],
    uniform_choice: ["書いていない", ""],
    makeup: ["あいまい", "第6条"],
    accessories: ["あいまい", "第6条"],
    smartphone: ["書いていない", ""],
    part_time_job: ["書いていない", ""],
    motorbike: ["書いていない", ""],
    club_required: ["書いていない", ""]
  }),
  school("m04", "見本04", "見本高校 はやま", "生徒指導規程", "2025-01", {
    reason_stated: ["一部", "前文"],
    revision_procedure: ["あり", "第16条"],
    student_voice: ["あり", "第16条"],
    penalty_stated: ["あり", "第17条"],
    jige_shomei: ["求める", "第4条"],
    hair_dye: ["禁止", "第4条"],
    black_dye: ["書いていない", ""],
    hairstyle: ["あり", "第4条"],
    underwear_color: ["書いていない", ""],
    socks_shoes: ["あり", "第5条"],
    cold_wear: ["あり", "第6条"],
    uniform_choice: ["選べる", "第5条"],
    makeup: ["一部可", "第7条"],
    accessories: ["禁止", "第7条"],
    smartphone: ["一部可", "第9条"],
    part_time_job: ["許可制", "第11条"],
    motorbike: ["禁止", "第12条"],
    club_required: ["なし", "第14条"]
  }),
  school("m05", "見本05", "見本高校 かわべ", "生徒手帳", "2023-04", {
    reason_stated: ["あり", "p.2"],
    revision_procedure: ["なし", ""],
    student_voice: ["なし", ""],
    penalty_stated: ["あり", "p.20"],
    jige_shomei: ["書いていない", ""],
    hair_dye: ["一部可", "p.6"],
    black_dye: ["書いていない", ""],
    hairstyle: ["なし", "p.6"],
    underwear_color: ["なし", "p.7"],
    socks_shoes: ["書いていない", ""],
    cold_wear: ["なし", "p.8"],
    uniform_choice: ["選べる", "p.7"],
    makeup: ["禁止", "p.8"],
    accessories: ["一部可", "p.8"],
    smartphone: ["自由", "p.10"],
    part_time_job: ["自由", "p.12"],
    motorbike: ["許可制", "p.13"],
    club_required: ["なし", "p.15"]
  }),
  school("m06", "見本06", "見本高校 まつば", "生徒心得", "2022-04", {
    reason_stated: ["なし", ""],
    revision_procedure: ["なし", ""],
    student_voice: ["なし", ""],
    penalty_stated: ["なし", ""],
    jige_shomei: ["求める", "p.2"],
    hair_dye: ["禁止", "p.2"],
    black_dye: ["あり", "p.2"],
    hairstyle: ["あり", "p.2"],
    underwear_color: ["あり", "p.3"],
    socks_shoes: ["あり", "p.3"],
    cold_wear: ["あり", "p.4"],
    uniform_choice: ["選べない", "p.3"],
    makeup: ["禁止", "p.4"],
    accessories: ["禁止", "p.4"],
    smartphone: ["禁止", "p.6"],
    part_time_job: ["許可制", "p.7"],
    motorbike: ["禁止", "p.7"],
    club_required: ["あり", "p.8"]
  }),
  school("m07", "見本07", "見本高校 そら", "生徒指導規程", "2025-07", {
    reason_stated: ["あり", "第1条"],
    revision_procedure: ["あり", "第19条"],
    student_voice: ["あり", "第19条"],
    penalty_stated: ["なし", ""],
    jige_shomei: ["求めない", "第3条"],
    hair_dye: ["自由", "第3条"],
    black_dye: ["書いていない", ""],
    hairstyle: ["書いていない", ""],
    underwear_color: ["書いていない", ""],
    socks_shoes: ["なし", "第4条"],
    cold_wear: ["書いていない", ""],
    uniform_choice: ["選べる", "第4条"],
    makeup: ["自由", "第5条"],
    accessories: ["自由", "第5条"],
    smartphone: ["一部可", "第8条"],
    part_time_job: ["許可制", "第9条"],
    motorbike: ["自由", "第10条"],
    club_required: ["なし", "第11条"]
  }),
  school("m08", "見本08", "見本高校 ひかり", "校則", "2024-11", {
    reason_stated: ["一部", "第1条"],
    revision_procedure: ["あり", "第15条"],
    student_voice: ["なし", ""],
    penalty_stated: ["あり", "第16条"],
    jige_shomei: ["書いていない", ""],
    hair_dye: ["あいまい", "第3条"],
    black_dye: ["書いていない", ""],
    hairstyle: ["あいまい", "第3条"],
    underwear_color: ["あいまい", "第4条"],
    socks_shoes: ["あり", "第4条"],
    cold_wear: ["なし", "第5条"],
    uniform_choice: ["書いていない", ""],
    makeup: ["一部可", "第6条"],
    accessories: ["禁止", "第6条"],
    smartphone: ["一部可", "第8条"],
    part_time_job: ["禁止", "第9条"],
    motorbike: ["許可制", "第10条"],
    club_required: ["書いていない", ""]
  })
];

function school(id, no, name, docTitle, docRevised, rows) {
  const values = {};
  const evidence = {};
  Object.keys(rows).forEach((key) => {
    values[key] = rows[key][0];
    evidence[key] = rows[key][1];
  });
  return {
    id,
    no,
    name,
    course: "全日制",
    docTitle,
    docRevised,
    checkedOn: "2026-12-01",
    values,
    evidence
  };
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function itemById(id) {
  return ITEMS.find((item) => item.id === id);
}

function schoolById(id) {
  return SCHOOLS.find((row) => row.id === id);
}

function loadCompare() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((id) => schoolById(id)).slice(0, 3);
  } catch (error) {
    return [];
  }
}

function saveCompare(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, 3)));
  } catch (error) {
    /* ブラウザが保存を拒んでも、画面の操作は続ける */
  }
}

const ENTRY_KEY = "kosoku-school-entry";
function loadEntry() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(ENTRY_KEY) || "null");
    return raw && typeof raw.id === "string" ? raw : null;
  } catch (error) {
    return null;
  }
}

function saveEntry(entry) {
  try {
    sessionStorage.setItem(ENTRY_KEY, JSON.stringify(entry));
  } catch (error) {
    /* 保存できなくても、画面の操作は続ける */
  }
}

let compareIds = loadCompare();
let schoolEntry = loadEntry();
let menuOpen = false;
let findRoute = "find";
let findFilters = {};
let findQuery = "";
let findFocusId = "";
let lastKey = "";
let statusText = "";

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const head = parts[0] || "home";
  if (head === "items") return { view: "items", group: parts[1] || "" };
  if (head === "dist" && itemById(parts[1])) {
    return { view: "dist", itemId: parts[1], openValue: parts[2] || "" };
  }
  if (head === "find") return { view: "find", filters: parseFilters(parts.slice(1)), q: parseQuery(parts.slice(1)) };
  if (head === "school" && schoolById(parts[1])) return { view: "school", schoolId: parts[1] };
  if (head === "compare") return { view: "compare" };
  return { view: "home" };
}

function parseFilters(parts) {
  const filters = {};
  parts.forEach((part) => {
    const eq = part.indexOf("=");
    if (eq < 1) return;
    const item = itemById(part.slice(0, eq));
    if (!item) return;
    const picked = part.slice(eq + 1).split(",");
    const values = item.values.filter((value) => picked.includes(value));
    if (values.length) filters[item.id] = values;
  });
  return filters;
}

function parseQuery(parts) {
  const found = parts.find((part) => part.startsWith("q="));
  return found ? found.slice(2).trim() : "";
}

function findPath(filters, q = findQuery) {
  const parts = ITEMS.map((item) => {
    const values = filters[item.id];
    if (!values || !values.length) return "";
    return item.id + "=" + values.map((value) => encodeURIComponent(value)).join(",");
  }).filter(Boolean);
  if (q) parts.unshift("q=" + encodeURIComponent(q));
  return parts.length ? "find/" + parts.join("/") : "find";
}

function keywordHit(row, q) {
  if (!q) return true;
  const words = q.toLowerCase().split(/[\s　]+/).filter(Boolean);
  const text = `${row.no} ${row.name} ${row.docTitle}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

function matchingSchools(filters, q = "") {
  const ids = Object.keys(filters);
  return SCHOOLS.filter((row) => keywordHit(row, q) && ids.every((id) => filters[id].includes(row.values[id])))
    .slice()
    .sort((a, b) => a.no.localeCompare(b.no, "ja"));
}

function go(path, options) {
  const next = "#/" + path;
  if (location.hash === next) {
    render();
    return;
  }
  if (options && options.replace) {
    history.replaceState(null, "", next);
    render();
    return;
  }
  location.hash = next;
}

function pageHead(eyebrow, title, lead) {
  return `
    <header class="page-head">
      ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ""}
      <h1>${esc(title)}</h1>
      ${lead ? `<p class="lead">${lead}</p>` : ""}
    </header>
  `;
}

const CHECKED_ON = SCHOOLS.reduce((last, row) => (row.checkedOn > last ? row.checkedOn : last), "");

function schoolNameButton(row) {
  return `<button type="button" class="t-link" data-open-school="${esc(row.id)}">${esc(row.name)}</button>`;
}

function pct(count, total) {
  return total ? Math.round((count / total) * 100) : 0;
}

function valChip(value) {
  return `<span class="val">${esc(value)}</span>`;
}

function valueShares(item) {
  return item.values.map((value) => ({
    value,
    count: SCHOOLS.filter((row) => row.values[item.id] === value).length
  })).filter((part) => part.count > 0);
}

function toneClass(part, index, mine) {
  return part.value === mine ? "is-mine" : `tone-${index % 3}`;
}

function shareBar(item, mine) {
  const parts = valueShares(item);
  const total = SCHOOLS.length;
  const label = `見本${total}校の内訳：` + parts.map((part) => `${part.value} ${pct(part.count, total)}%（${part.count}校）`).join("、");
  const bar = parts.map((part, index) => `
    <span class="share-seg ${toneClass(part, index, mine)}" style="flex:${part.count} ${part.count} 0">${part.value === mine ? `<span class="share-seg-name">${esc(part.value)}</span>` : ""}</span>
  `).join("");
  const legend = parts.map((part, index) => `
    <span class="${toneClass(part, index, mine)}"><i class="swatch" aria-hidden="true"></i>${esc(part.value)} <b class="pct">${pct(part.count, total)}%</b>（${part.count}校）</span>
  `).join("");
  return `
    <div class="share" role="img" aria-label="${esc(label)}">
      <div class="share-bar" aria-hidden="true">${bar}</div>
      <p class="share-legend" aria-hidden="true">${legend}</p>
    </div>
  `;
}

function standardBlock(item) {
  if (!item.standard) return "";
  return `
    <details class="standard">
      <summary>${esc(item.standard.source)}</summary>
      <p>${esc(item.standard.text)}</p>
    </details>
  `;
}

function countOf(itemId, value) {
  return SCHOOLS.filter((row) => row.values[itemId] === value).length;
}

function compareButton(row, extraClass) {
  const selected = compareIds.includes(row.id);
  const full = compareIds.length >= 3 && !selected;
  const text = selected ? "外す" : full ? "3校まで" : "並べる";
  const label = selected ? `${row.name}を並べる対象から外す` : full ? "並べるのは3校まで。並べる一覧を開く" : `${row.name}を並べる`;
  const attr = full ? `data-open-menu="1"` : `data-toggle-compare="${esc(row.id)}"`;
  return `<button type="button" class="btn sub${extraClass || ""}${full ? " is-full" : ""}" ${attr} aria-label="${esc(label)}">${text}</button>`;
}

function schoolRowButtons(row) {
  return `
    <span class="row">
      <button type="button" class="btn sub" data-open-school="${esc(row.id)}" aria-label="${esc(row.name)}を開く">開く</button>
      ${compareButton(row)}
    </span>
  `;
}

function crumbs(items) {
  const parts = items.map((item, index) => {
    const current = index === items.length - 1;
    const label = current
      ? `<span aria-current="page">${esc(item.label)}</span>`
      : `<button type="button" data-crumb="${esc(item.path)}">${esc(item.label)}</button>`;
    const sep = index ? `<span class="crumb-sep" aria-hidden="true">/</span>` : "";
    return sep + label;
  }).join("");
  return `<nav class="crumbs" aria-label="パンくずリスト">${parts}</nav>`;
}

function trailHome() {
  return [{ label: "トップ", path: "" }];
}

function trailItems() {
  return trailHome().concat({ label: "項目", path: "items" });
}

function trailDist(state) {
  const item = itemById(state.itemId);
  const trail = trailItems().concat({ label: item.label, path: "dist/" + item.id });
  if (state.openValue) trail.push({ label: state.openValue, path: "dist/" + item.id + "/" + encodeURIComponent(state.openValue) });
  return trail;
}

function trailFind(path) {
  return trailHome().concat({ label: "探す", path: path || "find" });
}

function summaryBar(label, value, max, unit) {
  const width = max ? Math.round((value / max) * 100) : 0;
  return `
    <div class="sum-row">
      <span class="sum-name">${esc(label)}</span>
      <span class="sum-track" aria-hidden="true"><span class="sum-fill" style="width:${width}%"></span></span>
      <span class="sum-num">${value.toLocaleString("ja-JP")}${esc(unit)}</span>
    </div>
  `;
}

function donutSlice(cx, cy, outer, inner, start, sweep) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const at = (radius, deg) => [
    cx + radius * Math.cos(rad(deg)),
    cy + radius * Math.sin(rad(deg))
  ];
  const [x1, y1] = at(outer, start);
  const [x2, y2] = at(outer, start + sweep);
  const [x3, y3] = at(inner, start + sweep);
  const [x4, y4] = at(inner, start);
  const large = sweep > 180 ? 1 : 0;
  const n = (value) => value.toFixed(2);
  return `M ${n(x1)} ${n(y1)} A ${outer} ${outer} 0 ${large} 1 ${n(x2)} ${n(y2)} L ${n(x3)} ${n(y3)} A ${inner} ${inner} 0 ${large} 0 ${n(x4)} ${n(y4)} Z`;
}

function donutLines(name) {
  if (name.length <= 4) return [name];
  const dot = name.indexOf("・");
  if (dot > 0) return [name.slice(0, dot + 1), name.slice(dot + 1)];
  const mid = Math.ceil(name.length / 2);
  return [name.slice(0, mid), name.slice(mid)];
}

function donutLabel(name, pct, x, y, fontSize) {
  const lines = donutLines(name).concat(pct.toLocaleString("ja-JP") + "%");
  const lineH = fontSize * 1.2;
  const tspans = lines.map((line, index) => {
    const dy = index === 0 ? -((lines.length - 1) * lineH) / 2 : lineH;
    const fig = index === lines.length - 1 ? ` class="pie-fig"` : "";
    return `<tspan x="${x.toFixed(2)}" dy="${dy.toFixed(2)}"${fig}>${esc(line)}</tspan>`;
  }).join("");
  return `<text class="pie-label" text-anchor="middle" dominant-baseline="central" x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${fontSize}">${tspans}</text>`;
}

function radialLines(name) {
  const max = 7;
  if (name.length <= max) return [name];
  const dot = name.indexOf("・");
  if (dot > 0) {
    const head = name.slice(0, dot + 1);
    const tail = name.slice(dot + 1);
    if (head.length <= max && tail.length <= max) return [head, tail];
  }
  const mid = Math.ceil(name.length / 2);
  return [name.slice(0, mid), name.slice(mid)];
}

function radialLabel(name, cx, cy, radius, mid, fontSize) {
  const lines = radialLines(name);
  const rad = (mid * Math.PI) / 180;
  const flip = Math.cos(rad) < 0;
  const rot = flip ? mid + 180 : mid;
  const side = [Math.sin(rad), -Math.cos(rad)];
  const dir = flip ? 1 : -1;
  return lines.map((line, index) => {
    const offset = dir * (index - (lines.length - 1) / 2) * (fontSize + 1.2);
    const x = cx + radius * Math.cos(rad) + side[0] * offset;
    const y = cy + radius * Math.sin(rad) + side[1] * offset;
    return `<text class="pie-label pie-outer-label" text-anchor="${flip ? "end" : "start"}" dominant-baseline="central" font-size="${fontSize}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" transform="rotate(${rot.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})">${esc(line)}</text>`;
  }).join("");
}

function renderGenrePie() {
  const groups = [];
  ITEMS.forEach((item) => {
    const found = groups.find((row) => row.name === item.group);
    if (found) found.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  });
  const total = ITEMS.length;
  const cx = 170;
  const cy = 170;
  const hole = 34;
  let angle = -90;
  const inner = groups.map((group, index) => {
    const sweep = (group.items.length / total) * 360;
    const start = angle;
    angle += sweep;
    const pct = Math.round((group.items.length / total) * 1000) / 10;
    const mid = start + sweep / 2;
    const rad = (mid * Math.PI) / 180;
    return { name: group.name, index, start, sweep, pct, x: cx + 63 * Math.cos(rad), y: cy + 63 * Math.sin(rad) };
  });
  angle = -90;
  const outer = [];
  groups.forEach((group, index) => {
    group.items.forEach((item) => {
      const sweep = 360 / total;
      const start = angle;
      angle += sweep;
      outer.push({ item, index, start, sweep, mid: start + sweep / 2 });
    });
  });
  return `
    <section class="card summary pie-card">
      <svg class="pie" viewBox="0 0 340 340" role="group" aria-label="${total}項目のジャンルと項目">
        ${inner.map((row) => `
          <a class="pie-link" href="#/items/${encodeURIComponent(row.name)}">
            <g class="pie-slice-${row.index}">
              <path class="pie-slice" d="${donutSlice(cx, cy, 92, hole, row.start, row.sweep)}"></path>
              ${donutLabel(row.name, row.pct, row.x, row.y, 10.5)}
            </g>
          </a>
        `).join("")}
        ${outer.map((row) => `
          <a class="pie-link" href="#/dist/${row.item.id}">
            <g class="pie-slice-${row.index}">
              <path class="pie-slice pie-outer" d="${donutSlice(cx, cy, 169, 96, row.start, row.sweep)}"></path>
              ${radialLabel(row.item.label, cx, cy, 101, row.mid, 9.4)}
            </g>
          </a>
        `).join("")}
        <text class="pie-center pie-center-num" text-anchor="middle" x="${cx}" y="${cy}" font-size="22">${total}</text>
        <text class="pie-center" text-anchor="middle" x="${cx}" y="${cy + 15}" font-size="12">項目</text>
      </svg>
    </section>
  `;
}

const RARE_SKIP = ["書いていない", "あいまい"];
const RARE_RULES = ITEMS.flatMap((item) => item.values
  .filter((value) => !RARE_SKIP.includes(value))
  .map((value) => ({ item, value, schools: SCHOOLS.filter((row) => row.values[item.id] === value) }))
  .filter((rule) => rule.schools.length === 1));
let rareIndex = 0;

const POLITICS = {
  total: 105,
  rows: [
    { label: "禁止", value: 21 },
    { label: "届出・不明", value: 2 },
    { label: "書いていない", value: 82 }
  ],
  source: "全日制105校の校則を AI で判定した暫定値（2026-11-28）"
};

function rareCard() {
  const rule = RARE_RULES.length ? RARE_RULES[rareIndex % RARE_RULES.length] : null;
  if (!rule) return "";
  const row = rule.schools[0];
  return `
    <section class="card summary side-card tile-rare">
      <div class="sum-head">
        <h2 class="sum-label">ここにしかない校則</h2>
        <span class="sum-people">${rareIndex % RARE_RULES.length + 1} / ${RARE_RULES.length}</span>
      </div>
      <button type="button" class="rare-rule" data-item="${esc(rule.item.id)}">
        <span class="rare-item">${esc(rule.item.label)}</span>
        <span class="rare-value">${esc(rule.value)}</span>
      </button>
      <p class="rare-school">${schoolNameButton(row)}<span>${SCHOOLS.length}校のうち、この値はこの1校だけ</span></p>
      <button type="button" class="btn sub rare-next" data-rare-next="1">ほかの「1校だけ」を見る<span aria-hidden="true"> ⟳</span></button>
    </section>
  `;
}

function revisedCard() {
  const dated = SCHOOLS.filter((row) => /^\d/.test(row.docRevised))
    .sort((a, b) => b.docRevised.localeCompare(a.docRevised));
  const undated = SCHOOLS.length - dated.length;
  return `
    <section class="card summary side-card tile-rev">
      <div class="sum-head">
        <h2 class="sum-label">最近の改定</h2>
        <span class="sum-people">確認日 ${esc(CHECKED_ON)}</span>
      </div>
      <ol class="rev-list">
        ${dated.slice(0, 3).map((row) => `
          <li><span class="rev-date">${esc(row.docRevised)}</span>${schoolNameButton(row)}<span class="rev-doc">${esc(row.docTitle)}</span></li>
        `).join("")}
      </ol>
      ${summaryBar("改定日を書いていない", undated, SCHOOLS.length, "校")}
      <p class="sum-source">${SCHOOLS.length}校のうち。改定日は校則の文書に書いてある日付です。</p>
    </section>
  `;
}

function politicsCard() {
  return `
    <section class="card summary side-card tile-pol">
      <div class="sum-head">
        <h2 class="sum-label">校内での政治活動</h2>
        <span class="sum-people">${POLITICS.total}校</span>
      </div>
      <p class="sum-lead">18歳で選挙権。校内では？</p>
      ${POLITICS.rows.map((row) => summaryBar(row.label, row.value, POLITICS.total, "校")).join("")}
      <p class="sum-source">${esc(POLITICS.source)}</p>
    </section>
  `;
}

function renderHome() {
  const groupCount = findGroups().length;
  const stats = [
    { label: "学校（見本）", value: `${SCHOOLS.length}校` },
    { label: "項目", value: `${ITEMS.length}項目` },
    { label: "ジャンル", value: `${groupCount}` },
    { label: "確認日", value: CHECKED_ON }
  ];
  return `
    ${crumbs(trailHome())}
    ${pageHead("千葉県立高校・全日制", "校則の全体像", "")}
    <div class="bento">
      <form class="card home-search" id="home-search" role="search">
        <label for="home-q" class="field-label">学校名</label>
        <div class="field-row">
          <input id="home-q" type="search" class="input" placeholder="例：あおば・見本03" autocomplete="off">
          <button type="submit" class="btn">探す</button>
        </div>
      </form>
      <dl class="stats">
        ${stats.map((row, index) => `<div class="stat stat-${index + 1}"><dt>${esc(row.label)}</dt><dd>${esc(row.value)}</dd></div>`).join("")}
      </dl>
      ${renderGenrePie()}
      ${rareCard()}
      ${revisedCard()}
      ${politicsCard()}
    </div>
  `;
}

function renderItems(state) {
  const groups = [];
  ITEMS.forEach((item) => {
    if (!groups.length || groups[groups.length - 1].name !== item.group) {
      groups.push({ name: item.group, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  });
  const current = groups.some((group) => group.name === state.group) ? state.group : "";
  const blocks = groups.map((group) => `
    <section class="item-group${group.name === current ? " is-current" : ""}" data-group="${esc(group.name)}">
      <h2>${esc(group.name)} <span class="h-count">${group.items.length}</span></h2>
      <div class="item-grid">
        ${group.items.map((item) => `
          <button type="button" class="item-btn" data-item="${esc(item.id)}" data-text="${esc([item.group, item.label, item.hint].concat(item.values).join(" ").toLowerCase())}">
            <strong>${esc(item.label)}</strong>
            <small>${item.values.map(esc).join(" ／ ")}</small>
          </button>
        `).join("")}
      </div>
    </section>
  `).join("");
  const trail = trailItems();
  if (current) trail.push({ label: current, path: "" });
  return `
    ${crumbs(trail)}
    ${pageHead(`${ITEMS.length}項目・${groups.length}ジャンル`, "項目", "")}
    <div class="card item-search" role="search">
      <label for="item-q" class="field-label">校則のことば</label>
      <input id="item-q" type="search" class="input" placeholder="例：髪・スマホ・禁止" autocomplete="off">
      <p class="item-search-count" id="item-q-count" aria-live="polite"></p>
    </div>
    ${blocks}
  `;
}

function findGroups() {
  const groups = [];
  ITEMS.forEach((item) => {
    if (!groups.length || groups[groups.length - 1].name !== item.group) {
      groups.push({ name: item.group, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  });
  return groups;
}

function currentFindItem(filters) {
  const focused = itemById(findFocusId);
  if (focused) return focused;
  return ITEMS.find((item) => filters[item.id]) || ITEMS[0];
}

function renderFind(state) {
  const filters = state.filters;
  const q = state.q;
  const rows = matchingSchools(filters, q);
  const focus = currentFindItem(filters);
  const groups = findGroups();
  const active = ITEMS.filter((item) => filters[item.id]);
  const picks = active.map((item) => filters[item.id].map((value) => `
    <button type="button" class="find-pick" data-filter-item="${esc(item.id)}" data-filter-value="${esc(value)}" aria-label="${esc(item.label)}の${esc(value)}を外す">${esc(item.label)} ${esc(value)}<span aria-hidden="true"> ×</span></button>
  `).join("")).join("");
  const qPick = q
    ? `<button type="button" class="find-pick" data-drop-q="1" aria-label="学校名「${esc(q)}」を外す">学校名「${esc(q)}」<span aria-hidden="true"> ×</span></button>`
    : "";
  const clear = active.length || q
    ? `<button type="button" class="find-clear" id="clear-find">すべて外す</button>`
    : "";
  const relax = active.map((item) => {
    const rest = {};
    active.forEach((other) => { if (other.id !== item.id) rest[other.id] = filters[other.id]; });
    return { label: `${item.label}を外す`, attr: `data-drop-item="${esc(item.id)}"`, count: matchingSchools(rest, q).length };
  });
  if (q) relax.unshift({ label: `学校名「${q}」を外す`, attr: `data-drop-q="1"`, count: matchingSchools(filters, "").length });
  const relaxRows = relax.filter((row) => row.count > 0);
  const list = rows.length ? `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th class="t-no" scope="col">No</th>
            <th scope="col">学校名</th>
            ${active.map((item) => `<th scope="col">${esc(item.label)}</th>`).join("")}
            <th scope="col">改訂日</th>
            <th class="t-act" scope="col"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((row) => `
            <tr class="school-row">
              <td class="t-no">${esc(row.no)}</td>
              <td class="t-name">${schoolNameButton(row)}<span class="t-sub">${esc(row.course)}・${esc(row.docTitle)}</span></td>
              ${active.map((item) => `<td data-label="${esc(item.label)}">${valChip(row.values[item.id])}</td>`).join("")}
              <td class="t-no" data-label="改訂日">${esc(/^\d/.test(row.docRevised) ? row.docRevised : "記載なし")}</td>
              <td class="t-act">${schoolRowButtons(row)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  ` : `
    <div class="card empty">
      <p class="meta">当てはまる学校はありません。</p>
      ${relaxRows.length ? `<div class="choices">${relaxRows.map((row) => `
        <button type="button" class="choice" ${row.attr}>${esc(row.label)} → ${row.count}校</button>
      `).join("")}</div>` : ""}
    </div>
  `;
  const pick = (label, pressed, attrs) => `
    <button type="button" class="choice" ${attrs} aria-pressed="${pressed ? "true" : "false"}">${esc(label)}</button>
  `;
  return `
    ${crumbs(trailFind(findPath(filters, q)))}
    ${pageHead(`${SCHOOLS.length}校（見本）`, "探す", "")}
    <div class="card find-setup">
      <form class="find-q" id="find-q" role="search">
        <label for="q" class="field-label">学校名</label>
        <div class="field-row">
          <input id="q" type="search" class="input" value="${esc(q)}" placeholder="例：あおば・見本03" autocomplete="off">
          <button type="submit" class="btn btn-small">絞り込む</button>
        </div>
      </form>
      <div class="find-bar">
        <p class="find-total"><strong>${rows.length}</strong> / ${SCHOOLS.length}校</p>
        <div class="find-picks">${qPick}${picks}${clear}</div>
      </div>
      <div class="find-item">
        <label for="find-item" class="field-label">項目</label>
        <select id="find-item" class="input select">
          ${groups.map((row) => {
            const n = row.items.filter((item) => filters[item.id]).length;
            return `<optgroup label="${esc(row.name)}${n ? `（条件${n}つ）` : ""}">${row.items.map((item) => {
              const c = (filters[item.id] || []).length;
              return `<option value="${esc(item.id)}"${item.id === focus.id ? " selected" : ""}>${esc(item.label)}${c ? `（${c}つ選択中）` : ""}</option>`;
            }).join("")}</optgroup>`;
          }).join("")}
        </select>
        <p class="find-item-hint">${esc(focus.group)}｜${esc(focus.hint)}</p>
      </div>
      <div class="choices values" role="group" aria-label="${esc(focus.label)}の値">
        ${focus.values.map((value) => pick(value, (filters[focus.id] || []).includes(value), `data-filter-item="${esc(focus.id)}" data-filter-value="${esc(value)}"`)).join("")}
      </div>
    </div>
    ${list}
  `;
}

function renderDist(state) {
  const item = itemById(state.itemId);
  const total = SCHOOLS.length;
  const parts = item.values.map((value, index) => ({
    value,
    tone: value === "書いていない" ? "seg-none" : `seg-${index % 4}`,
    rows: SCHOOLS.filter((row) => row.values[item.id] === value)
      .slice()
      .sort((a, b) => a.no.localeCompare(b.no, "ja"))
  }));
  const openPart = parts.find((part) => part.value === state.openValue && part.rows.length);
  const segs = parts.filter((part) => part.rows.length).map((part) => {
    const n = part.rows.length;
    const on = openPart && openPart.value === part.value;
    return `
      <button type="button" class="dist-seg ${part.tone}${openPart && !on ? " is-dim" : ""}" style="flex:${n} ${n} 0" data-value="${esc(part.value)}" data-part="seg" aria-pressed="${on ? "true" : "false"}" aria-label="${esc(part.value)} ${pct(n, total)}%（${n}校）">
        ${n / total >= 0.12 ? `<span class="dist-seg-name">${esc(part.value)}</span><span class="dist-seg-pct">${pct(n, total)}%</span>` : ""}
      </button>
    `;
  }).join("");
  const keys = parts.map((part) => {
    const n = part.rows.length;
    const on = openPart && openPart.value === part.value;
    return `
      <button type="button" class="dist-key ${part.tone}" data-value="${esc(part.value)}" data-part="key" aria-pressed="${on ? "true" : "false"}"${n ? "" : " disabled"}>
        <i class="swatch" aria-hidden="true"></i>${esc(part.value)} <b>${pct(n, total)}%</b><span class="dist-key-n">（${n}校）</span>
      </button>
    `;
  }).join("");
  const list = openPart ? `
    <section class="card dist-list" aria-labelledby="dist-list-h">
      <h2 id="dist-list-h">${valChip(openPart.value)}の学校 <span class="h-count">${openPart.rows.length}</span></h2>
      <ul class="school-list">
        ${openPart.rows.map((row) => `
          <li class="school-row">
            <p><span class="no">${esc(row.no)}・${esc(row.course)}</span><br><strong>${esc(row.name)}</strong></p>
            ${schoolRowButtons(row)}
          </li>
        `).join("")}
      </ul>
    </section>
  ` : `<p class="dist-guide">帯か下の値を押すと、その値の学校を表示します。</p>`;
  const bands = `
    <div class="card dist-chart">
      <p class="dist-total">見本${total}校の内訳</p>
      <div class="dist-bar" role="group" aria-label="${esc(item.label)}の内訳">${segs}</div>
      <div class="dist-keys" role="group" aria-label="値を選ぶ">${keys}</div>
    </div>
    ${list}
  `;
  const index = ITEMS.findIndex((row) => row.id === item.id);
  const prev = ITEMS[index - 1];
  const next = ITEMS[index + 1];
  const pager = `
    <nav class="pager" aria-label="ほかの項目">
      ${prev ? `<button type="button" class="btn sub" data-item="${esc(prev.id)}"><span aria-hidden="true">‹ </span>${esc(prev.label)}</button>` : "<span></span>"}
      ${next ? `<button type="button" class="btn sub" data-item="${esc(next.id)}">${esc(next.label)}<span aria-hidden="true"> ›</span></button>` : "<span></span>"}
    </nav>
  `;
  return `
    ${crumbs(trailDist(state))}
    ${pageHead(item.group, item.label, esc(item.hint))}
    ${bands}
    ${reactionCard(item)}
    ${pager}
  `;
}

function renderSchool(state) {
  const row = schoolById(state.schoolId);
  const selected = compareIds.includes(row.id);
  const full = compareIds.length >= 3 && !selected;
  const groups = findGroups();
  const jump = `
    <nav class="jump" aria-label="グループ">
      ${groups.map((group, index) => `<button type="button" class="choice" data-jump="g-${index}"><span class="sec-no">§${index + 2}</span> ${esc(group.name)}</button>`).join("")}
    </nav>
  `;
  const body = groups.map((group, index) => `
    <h2 id="g-${index}" class="jump-target"><span class="sec-no">§${index + 2}</span> ${esc(group.name)} <span class="h-count">${group.items.length}</span></h2>
    ${group.items.map((item) => `
      <div class="item-line">
        <p class="label">${esc(item.label)} ${valChip(row.values[item.id])}</p>
        ${shareBar(item, row.values[item.id])}
        ${reactionBlock(item, row.values[item.id], true)}
        ${standardBlock(item)}
      </div>
    `).join("")}
  `).join("");
  const from = schoolEntry && schoolEntry.id === row.id ? schoolEntry : null;
  const trail = from && from.kind === "dist"
    ? trailDist({ itemId: from.itemId, openValue: from.openValue || "" })
    : from && from.kind === "find"
      ? trailFind(from.path)
      : from && from.kind === "compare"
        ? trailHome().concat({ label: "並べる", path: "compare" })
        : trailHome();
  trail.push({ label: row.name, path: "" });
  const revised = /^\d/.test(row.docRevised) ? row.docRevised : "文書に記載なし";
  const compareText = selected ? "並べる対象から外す" : full ? "並べるのは3校まで（一覧を開く）" : "この学校を並べる";
  const compareAttr = full ? `data-open-menu="1"` : `id="school-compare"`;
  const kinds = RULE_ITEMS.map((item) => ruleKind(item.id, row.values[item.id]));
  const unwritten = ITEMS.filter((item) => row.values[item.id] === "書いていない").length;
  const summary = `${esc(row.name)}の${esc(row.docTitle)}（改訂日：${esc(revised)}）を、${ITEMS.length}項目にそろえました。`
    + `見直しの手続き以外の${RULE_ITEMS.length}項目のうち、制限に当たる値は<strong>${kinds.filter((k) => k === "restrict").length}</strong>項目、`
    + `選べる値は<strong>${kinds.filter((k) => k === "choice").length}</strong>項目です。書いていない項目は<strong>${unwritten}</strong>項目です。`;
  const back = trail.length > 2 ? trail[trail.length - 2] : null;
  return `
    ${crumbs(trail)}
    ${pageHead(`${row.no}・${row.course}`, row.name, summary)}
    <div class="school-layout">
      <aside class="school-side">
        <section class="card">
          <h2 class="side-h"><span class="sec-no">§1</span> 基本情報</h2>
          <dl class="info">
            <div><dt>文書の種類</dt><dd>${esc(row.docTitle)}</dd></div>
            <div><dt>改訂日</dt><dd>${esc(revised)}</dd></div>
            <div><dt>確認日</dt><dd>${esc(row.checkedOn)}</dd></div>
            <div><dt>掲載先</dt><dd><a href="${LIST_URL}" target="_blank" rel="noopener noreferrer">千葉県の校則一覧</a></dd></div>
          </dl>
          <div class="side-actions">
            <button type="button" class="btn${selected || full ? " sub" : ""}" ${compareAttr}>${compareText}</button>
          </div>
        </section>
        ${jump}
      </aside>
      <div class="school-main">
        ${body}
        ${back ? `<p class="back"><button type="button" class="btn sub" data-crumb="${esc(back.path)}"><span aria-hidden="true">← </span>${esc(back.label)}に戻る</button></p>` : ""}
      </div>
    </div>
  `;
}

const PROCEDURE_IDS = ["reason_stated", "revision_procedure", "student_voice", "penalty_stated"];
const RULE_ITEMS = ITEMS.filter((item) => !PROCEDURE_IDS.includes(item.id));
const RESTRICT_ON_ARI = ["black_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "club_required"];
const RESTRICT_VALUES = ["禁止", "求める", "選べない"];
const CHOICE_VALUES = ["自由", "一部可", "許可制", "選べる", "求めない"];

function ruleKind(itemId, value) {
  if (RESTRICT_VALUES.includes(value)) return "restrict";
  if (CHOICE_VALUES.includes(value)) return "choice";
  if (RESTRICT_ON_ARI.includes(itemId)) {
    if (value === "あり") return "restrict";
    if (value === "なし") return "choice";
  }
  return "";
}

// 決まりへの反応：学校ではなく「項目 × 値」（value_id）につける。学校ごとには足し上げない。
const VALUE_CODES = {
  あり: "yes",
  一部: "partial",
  なし: "no",
  求める: "require",
  求めない: "not_require",
  禁止: "ban",
  一部可: "partly",
  自由: "free",
  許可制: "permit",
  選べる: "choosable",
  選べない: "not_choosable",
  あいまい: "vague",
  書いていない: "unwritten"
};
const REACTION_KEY = "kosoku-reactions";
const REACTION_KINDS = [
  { id: "keep", label: "このままでいい" },
  { id: "revisit", label: "見直したい" }
];
const REACTION_MIN = 10;

function valueId(itemId, value) {
  return `${itemId}.${VALUE_CODES[value]}`;
}

function reactable(value) {
  return value !== "書いていない";
}

function loadReactions() {
  try {
    const raw = JSON.parse(localStorage.getItem(REACTION_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const kinds = REACTION_KINDS.map((kind) => kind.id);
    return Object.fromEntries(Object.entries(raw).filter(([, kind]) => kinds.includes(kind)));
  } catch (error) {
    return {};
  }
}

function saveReactions() {
  try {
    localStorage.setItem(REACTION_KEY, JSON.stringify(myReactions));
  } catch (error) {
    // 保存できなくても、この画面の間は動く
  }
}

let myReactions = loadReactions();

function hashOf(text) {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// 見本の集計。本番では value_id ごとの件数を受け取る。
function reactionSeed(itemId, value) {
  const h = hashOf(valueId(itemId, value));
  let rate;
  if (PROCEDURE_IDS.includes(itemId)) rate = value === "なし" ? 0.66 : value === "一部" ? 0.42 : 0.2;
  else if (value === "あいまい") rate = 0.62;
  else rate = { restrict: 0.74, choice: 0.24 }[ruleKind(itemId, value)] ?? 0.5;
  rate = Math.min(0.95, Math.max(0.05, rate + ((h % 17) - 8) / 100));
  const total = h % 29 === 0 ? 2 + (h % 7) : 30 + (h % 230);
  const revisit = Math.round(total * rate);
  return { keep: total - revisit, revisit };
}

function reactionCounts(itemId, value) {
  const id = valueId(itemId, value);
  const counts = reactionSeed(itemId, value);
  const mine = myReactions[id] || "";
  if (mine) counts[mine] += 1;
  const total = counts.keep + counts.revisit;
  return {
    id,
    mine,
    keep: counts.keep,
    revisit: counts.revisit,
    total,
    enough: total >= REACTION_MIN,
    share: total ? Math.round((counts.revisit / total) * 100) : 0
  };
}

function reactionText(counts) {
  if (!counts.enough) return `まだ少ない（${counts.total}人）`;
  return `このままでいい ${100 - counts.share}%・見直したい ${counts.share}%（${counts.total}人）`;
}

function reactionResult(counts) {
  if (!counts.enough) return `<p class="react-result is-few">まだ少ない（${counts.total}人）</p>`;
  const keep = 100 - counts.share;
  return `
    <div class="react-result" role="img" aria-label="${esc(reactionText(counts))}">
      <div class="react-bar" aria-hidden="true">
        <span class="react-seg is-keep" style="flex:${keep} ${keep} 0"></span>
        <span class="react-seg is-revisit" style="flex:${counts.share} ${counts.share} 0"></span>
      </div>
      <p class="react-legend" aria-hidden="true">
        <span class="is-keep"><i class="swatch"></i>このままでいい <b class="pct">${keep}%</b></span>
        <span class="is-revisit"><i class="swatch"></i>見直したい <b class="pct">${counts.share}%</b></span>
        <span class="react-n">${counts.total}人</span>
      </p>
    </div>
  `;
}

function reactionBlock(item, value, compact) {
  if (!reactable(value)) return "";
  const counts = reactionCounts(item.id, value);
  const buttons = REACTION_KINDS.map((kind) => `
    <button type="button" class="react-btn is-${kind.id}" data-react="${esc(counts.id)}:${kind.id}" aria-pressed="${counts.mine === kind.id ? "true" : "false"}">${kind.label}</button>
  `).join("");
  return `
    <div class="react${compact ? " is-compact" : ""}">
      <div class="react-ask">
        <p class="react-q">${compact ? `「${esc(value)}」という決まりを` : valChip(value)}</p>
        <div class="react-btns" role="group" aria-label="${esc(item.label)}が「${esc(value)}」という決まりを">${buttons}</div>
      </div>
      ${counts.mine ? reactionResult(counts) : ""}
    </div>
  `;
}

function reactionCard(item) {
  const values = item.values.filter(reactable);
  return `
    <section class="card react-card" aria-labelledby="react-h">
      <h2 id="react-h">決まりへの反応</h2>
      ${values.map((value) => reactionBlock(item, value, false)).join("")}
    </section>
  `;
}

// 並べた学校ごとに、その学校に割り当てられた校則（値）への反応を足し、割合にする。
function schoolReaction(row, items) {
  const sum = { keep: 0, revisit: 0, rules: 0 };
  items.forEach((item) => {
    const value = row.values[item.id];
    if (!reactable(value)) return;
    const counts = reactionCounts(item.id, value);
    sum.keep += counts.keep;
    sum.revisit += counts.revisit;
    sum.rules += 1;
  });
  const total = sum.keep + sum.revisit;
  const revisit = total ? Math.round((sum.revisit / total) * 100) : 0;
  return { ...sum, total, revisit, keep: total ? 100 - revisit : 0, keepN: sum.keep, revisitN: sum.revisit };
}

function aggBar(row, items) {
  const agg = schoolReaction(row, items);
  const text = agg.total
    ? `${row.name}：このままでいい ${agg.keep}%・見直したい ${agg.revisit}%（${agg.rules}項目・${agg.total}人）`
    : `${row.name}：反応の対象になる決まりなし`;
  const seg = (kind, pctValue, label) => pctValue ? `
    <span class="agg-seg is-${kind}" style="flex:${pctValue} ${pctValue} 0" title="${esc(text)}">${pctValue >= 10 ? `<span>${pctValue >= 32 ? `<span class="agg-word">${label} </span>` : ""}${pctValue}%</span>` : ""}</span>
  ` : "";
  const bar = agg.total
    ? `<div class="agg-bar" aria-hidden="true">${seg("keep", agg.keep, "このままでいい")}${seg("revisit", agg.revisit, "見直したい")}</div>`
    : `<div class="agg-bar is-empty" aria-hidden="true"><span>対象なし</span></div>`;
  return `
    <div class="agg-row" role="img" aria-label="${esc(text)}">
      <span class="agg-name" aria-hidden="true">${esc(row.name.replace(/^見本高校\s*/, ""))}</span>
      ${bar}
      <span class="agg-n" aria-hidden="true">${agg.rules}項目・${agg.total.toLocaleString("ja-JP")}人</span>
    </div>
  `;
}

function shortName(row) {
  return row.name.replace(/^見本高校\s*/, "");
}

function differItems(rows) {
  return ITEMS.filter((item) => new Set(rows.map((row) => row.values[item.id])).size > 1);
}

function secHead(no, title, id) {
  return `<h2 class="sec-h" id="${id}"><span class="sec-no">§${no}</span> ${esc(title)}</h2>`;
}

// 見どころ：並べた学校の違いから、見出しを3つまで作る。押すと§3の表の行へ移る。
function compareFacts(rows) {
  const differ = differItems(rows);
  const groups = findGroups().map((group, index) => ({ ...group, index, n: group.items.filter((item) => differ.includes(item)).length }));
  const most = Math.max(...groups.map((group) => group.n));
  const tops = groups.filter((group) => group.n === most);
  const topText = tops.length === groups.length
    ? `${groups.length}つのジャンルに${most}項目ずつ`
    : tops.length > 1
      ? `多いのは${tops.map((group) => esc(group.name)).join("と")}（${most}項目ずつ）`
      : `いちばん多いのは${esc(tops[0].name)}（${most}項目）`;
  let gap = null;
  differ.forEach((item) => {
    const list = rows.map((row) => {
      const value = row.values[item.id];
      return reactable(value) ? { row, value, counts: reactionCounts(item.id, value) } : null;
    });
    if (list.some((entry) => !entry || !entry.counts.enough)) return;
    const shares = list.map((entry) => entry.counts.share);
    const d = Math.max(...shares) - Math.min(...shares);
    if (!gap || d > gap.d) gap = { item, list, d };
  });
  const unwritten = rows
    .map((row) => ({ row, items: differ.filter((item) => row.values[item.id] === "書いていない") }))
    .reduce((best, entry) => (entry.items.length > (best ? best.items.length : 0) ? entry : best), null);
  const facts = [];
  facts.push(differ.length ? {
    head: "決まりが違う項目",
    big: `${differ.length}<small> / ${ITEMS.length}項目</small>`,
    sub: topText,
    attr: `data-jump="cmp-g-${tops[0].index}"`
  } : {
    head: "決まりが違う項目",
    big: `0<small> / ${ITEMS.length}項目</small>`,
    sub: "すべての項目で同じ値です",
    attr: `data-jump="sec-3"`
  });
  if (gap) {
    facts.push({
      head: "反応の差がいちばん大きい決まり",
      big: esc(gap.item.label),
      sub: gap.list.map((entry) => `${esc(shortName(entry.row))} ${esc(entry.value)}：見直したい <b>${entry.counts.share}%</b>`).join("<br>"),
      attr: `data-fact-row="${esc(gap.item.id)}"`
    });
  }
  if (unwritten) {
    facts.push({
      head: rows.length > 2 ? "ほかの学校は書いている決まり" : "片方だけが書いている決まり",
      big: `${esc(shortName(unwritten.row))}は${unwritten.items.length}<small>項目を書いていない</small>`,
      sub: unwritten.items.slice(0, 3).map((item) => esc(item.label)).join("、") + (unwritten.items.length > 3 ? " ほか" : ""),
      attr: `data-fact-row="${esc(unwritten.items[0].id)}"`
    });
  }
  return `
    <section aria-labelledby="sec-1">
      ${secHead(1, "見どころ", "sec-1")}
      <div class="facts">
        ${facts.map((fact) => `
          <button type="button" class="fact" ${fact.attr}>
            <span class="fact-head">${fact.head}</span>
            <span class="fact-big">${fact.big}</span>
            <span class="fact-sub">${fact.sub}</span>
            <span class="fact-go" aria-hidden="true">比べる ↓</span>
          </button>
        `).join("")}
      </div>
    </section>
  `;
}

function reactionCompare(rows) {
  return `
    <section aria-labelledby="sec-2">
      ${secHead(2, "反応の全体", "sec-2")}
      <div class="card agg-card">
        <div class="agg-head">
          <p class="agg-lead">学校ごとに、書いてある決まりへの反応を足した割合</p>
          <p class="react-legend agg-legend">
            <span class="is-keep"><i class="swatch" aria-hidden="true"></i>このままでいい</span>
            <span class="is-revisit"><i class="swatch" aria-hidden="true"></i>見直したい</span>
          </p>
        </div>
        <div class="agg-block is-main">
          ${rows.map((row) => aggBar(row, ITEMS)).join("")}
        </div>
      </div>
    </section>
  `;
}

function compareGo() {
  return `
    <div class="row">
      <button type="button" class="btn sub" data-go="items">項目から選ぶ</button>
      <button type="button" class="btn sub" data-go="${esc(findRoute)}">条件で探す</button>
    </div>
  `;
}

let compareAll = false;
const compareOpen = new Set();

function miniReaction(counts, title) {
  if (!counts) return `<span class="mini is-none" aria-hidden="true">—</span>`;
  if (!counts.enough) return `<span class="mini is-few">まだ少ない</span>`;
  const keep = 100 - counts.share;
  return `
    <span class="mini" title="${esc(title || reactionText(counts))}">
      <span class="mini-bar" aria-hidden="true"><i class="is-keep" style="flex:${keep} ${keep} 0"></i><i class="is-revisit" style="flex:${counts.share} ${counts.share} 0"></i></span>
      <b>${counts.share}%</b>
    </span>
  `;
}

function compareTable(rows) {
  const groups = findGroups();
  const differ = (item) => new Set(rows.map((row) => row.values[item.id])).size > 1;
  const differCount = ITEMS.filter(differ).length;
  const cols = `style="--cmp-cols:${rows.length}"`;
  const headCells = rows.map((row) => `
    <th scope="col"><button type="button" class="t-link" data-open-school="${esc(row.id)}">${esc(row.name.replace(/^見本高校\s*/, ""))}</button></th>
  `).join("");
  const cell = (item, row, open) => {
    const value = row.values[item.id];
    const counts = reactable(value) ? reactionCounts(item.id, value) : null;
    const count = countOf(item.id, value);
    const place = value === "書いていない" ? "校則に書いていない" : (row.evidence[item.id] || "場所の記録なし");
    const detail = open ? `
      <span class="cmp-more">
        <span>根拠：${esc(place)}</span>
        <span>県内：${pct(count, SCHOOLS.length)}%（${count} / ${SCHOOLS.length}校）</span>
        ${counts ? `<span>反応：${esc(reactionText(counts))}</span>` : ""}
      </span>
    ` : "";
    const label = counts ? `、${reactionText(counts)}` : "";
    return `
      <td>
        <span class="sr-only">${esc(row.name)}：${esc(value)}${esc(label)}</span>
        <span aria-hidden="true" class="cmp-cell">
          <span class="val${value === "書いていない" ? " val-none" : ""}">${esc(value)}</span>
          ${miniReaction(counts)}
        </span>
        ${detail}
      </td>
    `;
  };
  const bodies = groups.map((group, index) => {
    const items = group.items.filter((item) => compareAll || differ(item));
    const lines = items.map((item) => {
      const open = compareOpen.has(item.id);
      const same = !differ(item);
      const more = open ? `
        <tr class="cmp-detail">
          <td colspan="${rows.length + 1}">
            ${standardBlock(item)}
            <button type="button" class="btn sub btn-small" data-item="${esc(item.id)}">${esc(item.label)}の分布を見る<span aria-hidden="true"> ›</span></button>
          </td>
        </tr>
      ` : "";
      return `
        <tr class="cmp-row${same ? " is-same" : ""}${open ? " is-open" : ""}" id="cmp-r-${esc(item.id)}">
          <th scope="row">
            <button type="button" class="cmp-item" data-cmp-row="${esc(item.id)}" aria-expanded="${open ? "true" : "false"}"><span>${esc(item.label)}</span>${same ? `<span></span><span class="cmp-same">同じ</span>` : ""}</button>
          </th>
          ${rows.map((row) => cell(item, row, open)).join("")}
        </tr>
        ${more}
      `;
    }).join("");
    return `
      <tbody class="cmp-group">
        <tr class="cmp-ghead">
          <th scope="rowgroup" colspan="${rows.length + 1}" id="cmp-g-${index}" class="jump-target">${esc(group.name)}<span class="cmp-gnote">${group.items.length}項目のうち、違うのは${group.items.filter(differ).length}項目</span></th>
        </tr>
        ${lines || `<tr class="cmp-row is-empty"><td colspan="${rows.length + 1}">値が同じ項目だけです</td></tr>`}
      </tbody>
    `;
  }).join("");
  return `
    <section aria-labelledby="sec-3">
    ${secHead(3, "項目ごとの比較", "sec-3")}
    <div class="card cmp" ${cols}>
      <div class="cmp-tools">
        <nav class="cmp-jump" aria-label="ジャンル">
          ${groups.map((group, index) => `<button type="button" class="choice" data-jump="cmp-g-${index}">${esc(group.name)} <b>${group.items.filter(differ).length}</b></button>`).join("")}
        </nav>
        <label class="cmp-toggle${differCount === ITEMS.length ? " is-off" : ""}"><input type="checkbox" id="cmp-diff"${compareAll ? "" : " checked"}${differCount === ITEMS.length ? " disabled" : ""}> 違う項目だけ（${differCount} / ${ITEMS.length}）</label>
        <p class="react-legend cmp-legend">
          <span class="is-keep"><i class="swatch" aria-hidden="true"></i>このままでいい</span>
          <span class="is-revisit"><i class="swatch" aria-hidden="true"></i>見直したい（数字）</span>
        </p>
      </div>
      <table class="cmp-table">
        <thead><tr><th scope="col" class="cmp-corner">項目</th>${headCells}</tr></thead>
        ${bodies}
      </table>
    </div>
    </section>
  `;
}

function renderCompare() {
  const rows = compareIds.map(schoolById);
  const title = rows.length >= 2 ? `${rows.map(shortName).join("・")}を並べる` : "並べる";
  const head = crumbs(trailHome().concat({ label: "並べる", path: "compare" }))
    + pageHead(`${rows.length} / 3校`, title, "");
  if (rows.length < 2) {
    return `
      ${head}
      <div class="card">
        <p class="meta"><strong>${rows.length}</strong> / 3</p>
        ${compareGo()}
      </div>
    `;
  }
  return `
    ${head}
    ${compareFacts(rows)}
    ${reactionCompare(rows)}
    ${compareTable(rows)}
  `;
}

function markCurrent(id, on) {
  const el = document.getElementById(id);
  if (on) el.setAttribute("aria-current", "page");
  else el.removeAttribute("aria-current");
}

function renderCompareMenu() {
  const rows = compareIds.map(schoolById);
  const items = rows.map((row) => `
    <li class="menu-row">
      <button type="button" class="menu-name" data-open-school="${esc(row.id)}">${esc(row.name)}</button>
      <button type="button" class="menu-remove" data-toggle-compare="${esc(row.id)}" aria-label="${esc(row.name)}を外す">外す</button>
    </li>
  `).join("");
  const view = rows.length >= 2
    ? `<button type="button" class="btn" data-go="compare">並べて見る</button>`
    : "";
  const add = rows.length < 3
    ? `<div class="row">
        <button type="button" class="btn sub" data-go="items">項目から選ぶ</button>
        <button type="button" class="btn sub" data-go="${esc(findRoute)}">条件で探す</button>
      </div>`
    : "";
  document.getElementById("compare-menu").innerHTML = `
    <p class="menu-head"><span>並べる</span><span>${rows.length} / 3</span></p>
    ${rows.length ? `<ul class="menu-list">${items}</ul>` : `<p class="menu-empty">0校</p>`}
    <div class="menu-foot">${view}${add}</div>
  `;
  applyMenu();
}

function applyMenu() {
  const menu = document.getElementById("compare-menu");
  const button = document.getElementById("go-compare");
  menu.hidden = !menuOpen;
  button.setAttribute("aria-expanded", menuOpen ? "true" : "false");
  const bar = document.querySelector(".bar");
  if (bar) document.documentElement.style.setProperty("--bar-h", bar.offsetHeight + "px");
}

function setMenu(open, focusTarget) {
  menuOpen = open;
  applyMenu();
  if (open) {
    const target = focusTarget || document.querySelector("#compare-menu button");
    if (target) target.focus();
  }
}

const FOCUS_ATTRS = ["data-drop-q", "data-filter-item", "data-filter-value", "data-toggle-compare", "data-open-menu", "data-go", "data-value", "data-part", "data-item", "data-jump", "data-drop-item", "data-rare-next", "data-react", "data-cmp-row", "data-fact-row"];

function focusKey(el) {
  if (!el || el === document.body) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  const parts = FOCUS_ATTRS.filter((name) => el.hasAttribute(name))
    .map((name) => `[${name}="${CSS.escape(el.getAttribute(name))}"]`);
  if (!parts.length) return null;
  const scope = el.closest("#compare-menu") ? "#compare-menu " : "#app ";
  return scope + parts.join("");
}

function viewKey(state) {
  if (state.view === "dist") return "dist/" + state.itemId;
  if (state.view === "school") return "school/" + state.schoolId;
  if (state.view === "items") return "items/" + state.group;
  return state.view;
}

const TITLES = { home: "トップ", items: "項目", dist: "分布", find: "探す", school: "学校", compare: "並べる" };

function announce(text) {
  statusText = text;
}

function render() {
  const state = parseHash();
  const key = viewKey(state);
  const sameView = key === lastKey;
  const scrollY = window.scrollY;
  const focus = sameView ? focusKey(document.activeElement) : null;
  const app = document.getElementById("app");
  const view = {
    home: renderHome,
    items: () => renderItems(state),
    dist: () => renderDist(state),
    find: () => renderFind(state),
    school: () => renderSchool(state),
    compare: renderCompare
  }[state.view];
  if (!sameView) menuOpen = false;
  app.innerHTML = view();
  renderCompareMenu();
  if (state.view === "find") {
    findQuery = state.q;
    findRoute = findPath(state.filters);
    findFilters = state.filters;
    if (sameView && !statusText) announce(`${matchingSchools(state.filters, state.q).length} / ${SCHOOLS.length}校`);
  }
  document.getElementById("compare-count").textContent = String(compareIds.length);
  document.getElementById("go-compare").setAttribute("aria-label", `並べる（${compareIds.length}校）`);
  markCurrent("go-items", state.view === "items" || state.view === "dist");
  markCurrent("go-find", state.view === "find");
  markCurrent("go-compare", state.view === "compare");
  const heading = app.querySelector("h1");
  document.title = `${heading ? heading.textContent : TITLES[state.view]}｜KOSOKU`;
  bind(state);
  if (sameView) {
    window.scrollTo(0, scrollY);
    const target = focus && document.querySelector(focus);
    if (target) target.focus({ preventScroll: true });
  } else if (state.view === "items" && state.group) {
    const target = [...document.querySelectorAll(".item-group")].find((section) => section.dataset.group === state.group);
    if (target) target.scrollIntoView({ block: "start" });
    app.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, 0);
    if (lastKey) app.focus({ preventScroll: true });
  }
  document.getElementById("status").textContent = statusText;
  statusText = "";
  lastKey = key;
}

function showFindItem(itemId) {
  findFocusId = itemId;
  const state = parseHash();
  const filters = state.view === "find" ? state.filters : findFilters;
  go(findPath(filters), { replace: true });
}

function toggleFilter(filters, itemId, value) {
  const next = {};
  ITEMS.forEach((item) => {
    const current = filters[item.id] || [];
    const values = item.id === itemId
      ? item.values.filter((row) => (row === value ? !current.includes(row) : current.includes(row)))
      : current.slice();
    if (values.length) next[item.id] = values;
  });
  go(findPath(next), { replace: true });
}

function dropFilter(filters, itemId) {
  const next = {};
  Object.keys(filters).forEach((id) => { if (id !== itemId) next[id] = filters[id]; });
  go(findPath(next), { replace: true });
}


function toggleCompare(id) {
  const adding = !compareIds.includes(id);
  const row = schoolById(id);
  if (adding) {
    if (compareIds.length >= 3) return;
    compareIds = compareIds.concat(id);
    announce(`${row.name}を並べる対象に入れました（${compareIds.length} / 3）`);
  } else {
    compareIds = compareIds.filter((other) => other !== id);
    announce(`${row.name}を並べる対象から外しました（${compareIds.length} / 3）`);
  }
  saveCompare(compareIds);
  render();
  if (adding && !menuOpen) {
    const button = document.getElementById("go-compare");
    button.classList.remove("pulse");
    void button.offsetWidth;
    button.classList.add("pulse");
  }
}

function openMenu() {
  setMenu(true, document.querySelector("#compare-menu .menu-remove"));
}

function bind(state) {
  const schoolCompare = document.getElementById("school-compare");
  if (schoolCompare) schoolCompare.addEventListener("click", () => toggleCompare(state.schoolId));
  const clearFind = document.getElementById("clear-find");
  if (clearFind) clearFind.addEventListener("click", () => go("find", { replace: true }));
  const itemSearch = document.getElementById("item-q");
  if (itemSearch) {
    itemSearch.addEventListener("input", () => {
      const words = itemSearch.value.trim().toLowerCase().split(/[\s　]+/).filter(Boolean);
      let shown = 0;
      document.querySelectorAll(".item-group").forEach((section) => {
        let inGroup = 0;
        section.querySelectorAll(".item-btn").forEach((button) => {
          const hit = words.every((word) => button.dataset.text.includes(word));
          button.hidden = !hit;
          if (hit) inGroup += 1;
        });
        section.hidden = inGroup === 0;
        shown += inGroup;
      });
      document.getElementById("item-q-count").textContent = words.length ? `${shown} / ${ITEMS.length}項目` : "";
    });
  }
  const homeSearch = document.getElementById("home-search");
  if (homeSearch) {
    homeSearch.addEventListener("submit", (event) => {
      event.preventDefault();
      go(findPath({}, document.getElementById("home-q").value.trim()));
    });
  }
  const findForm = document.getElementById("find-q");
  if (findForm) {
    findForm.addEventListener("submit", (event) => {
      event.preventDefault();
      go(findPath(state.filters, document.getElementById("q").value.trim()), { replace: true });
    });
  }
  document.querySelectorAll("[data-drop-q]").forEach((button) => {
    button.addEventListener("click", () => go(findPath(state.filters, ""), { replace: true }));
  });
  document.querySelectorAll("[data-open-menu]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openMenu();
    });
  });
  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => go(button.dataset.go));
  });
  document.querySelectorAll("[data-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.jump);
      if (target) {
        target.scrollIntoView({ block: "start" });
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    });
  });
  document.querySelectorAll("[data-drop-item]").forEach((button) => {
    button.addEventListener("click", () => dropFilter(state.filters, button.dataset.dropItem));
  });
  const findItem = document.getElementById("find-item");
  if (findItem) {
    findItem.addEventListener("change", () => showFindItem(findItem.value));
  }
  document.querySelectorAll("[data-filter-item]").forEach((button) => {
    button.addEventListener("click", () => {
      findFocusId = button.dataset.filterItem;
      toggleFilter(state.filters, button.dataset.filterItem, button.dataset.filterValue);
    });
  });
  const cmpDiff = document.getElementById("cmp-diff");
  if (cmpDiff) {
    cmpDiff.addEventListener("change", () => {
      compareAll = !cmpDiff.checked;
      render();
    });
  }
  document.querySelectorAll("[data-fact-row]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.factRow;
      compareOpen.add(id);
      render();
      const target = document.getElementById("cmp-r-" + id);
      if (target) {
        target.scrollIntoView({ block: "start" });
        const toggle = target.querySelector("[data-cmp-row]");
        if (toggle) toggle.focus({ preventScroll: true });
      }
    });
  });
  document.querySelectorAll("[data-cmp-row]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.cmpRow;
      if (compareOpen.has(id)) compareOpen.delete(id);
      else compareOpen.add(id);
      render();
    });
  });
  document.querySelectorAll("[data-rare-next]").forEach((button) => {
    button.addEventListener("click", () => {
      rareIndex += 1;
      render();
    });
  });
  document.querySelectorAll("[data-item]").forEach((button) => {
    button.addEventListener("click", () => go("dist/" + button.dataset.item));
  });
  document.querySelectorAll("[data-part]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.value;
      const next = state.openValue === value ? "" : "/" + encodeURIComponent(value);
      go("dist/" + state.itemId + next, { replace: true });
    });
  });
  document.querySelectorAll("[data-crumb]").forEach((button) => {
    button.addEventListener("click", () => go(button.dataset.crumb));
  });
  document.querySelectorAll("[data-open-school]").forEach((button) => {
    button.addEventListener("click", () => {
      const fromMenu = Boolean(button.closest("#compare-menu"));
      if (!fromMenu && state.view === "dist") {
        schoolEntry = { id: button.dataset.openSchool, kind: "dist", itemId: state.itemId, openValue: state.openValue || "" };
      } else if (!fromMenu && state.view === "find") {
        schoolEntry = { id: button.dataset.openSchool, kind: "find", path: findPath(state.filters) };
      } else {
        schoolEntry = { id: button.dataset.openSchool, kind: "compare" };
      }
      saveEntry(schoolEntry);
      go("school/" + button.dataset.openSchool);
    });
  });
  document.querySelectorAll("[data-toggle-compare]").forEach((button) => {
    button.addEventListener("click", () => toggleCompare(button.dataset.toggleCompare));
  });
  document.querySelectorAll("[data-react]").forEach((button) => {
    button.addEventListener("click", () => {
      const [id, kind] = button.dataset.react.split(":");
      if (myReactions[id] === kind) delete myReactions[id];
      else myReactions[id] = kind;
      saveReactions();
      const label = REACTION_KINDS.find((row) => row.id === kind).label;
      announce(myReactions[id] ? `${label}を押しました` : `${label}を取り消しました`);
      render();
    });
  });
}

document.getElementById("go-home").addEventListener("click", () => go(""));
document.getElementById("go-items").addEventListener("click", () => go("items"));
document.getElementById("go-find").addEventListener("click", () => go(findRoute));
document.getElementById("go-compare").addEventListener("click", () => setMenu(!menuOpen));
document.addEventListener("click", (event) => {
  if (!menuOpen) return;
  if (event.target.closest("#compare-menu, #go-compare")) return;
  if (!document.contains(event.target)) return;
  setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menuOpen) return;
  setMenu(false);
  document.getElementById("go-compare").focus();
});
window.addEventListener("resize", applyMenu);
window.addEventListener("hashchange", render);

ITEMS.forEach((item) => {
  const missing = SCHOOLS.filter((row) => !item.values.includes(row.values[item.id]));
  if (missing.length) throw new Error(item.id + " の値が項目定義と違います");
  const uncoded = item.values.filter((value) => !VALUE_CODES[value]);
  if (uncoded.length) throw new Error(item.id + " の値に value_id がありません：" + uncoded.join("、"));
});

if (!location.hash) location.hash = "#/";
else render();
