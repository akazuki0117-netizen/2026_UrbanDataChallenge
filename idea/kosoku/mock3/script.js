const LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html";
const STORAGE_KEY = "kosoku-compare";

const STANDARD_PROCEDURE = {
  source: "生徒指導提要（2022年12月改訂）・文部科学省の通知（2025年7月）",
  text: "生徒指導提要は、校則の意義を説明できるようにすること、絶えず見直すこと、生徒・保護者の意見を聴くこと、見直しの手続きを示すことを求めています。文部科学省の通知は、入学前を含め、内容と背景を知れるようにすることを求めています。"
};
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
    hint: "ありは、ほとんどの決まりに理由が書いてある場合です。",
    standard: STANDARD_PROCEDURE
  },
  {
    id: "revision_procedure",
    group: "見直しの手続き",
    label: "見直す手続き",
    values: ["あり", "なし"],
    hint: "校則を見直す手続きが文書に書いてあるかです。",
    standard: STANDARD_PROCEDURE
  },
  {
    id: "student_voice",
    group: "見直しの手続き",
    label: "見直しに生徒が関わる仕組み",
    values: ["あり", "なし"],
    hint: "生徒会の提案など、生徒が関わる仕組みが書いてあるかです。",
    standard: STANDARD_PROCEDURE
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
const WIDE_QUERY = window.matchMedia("(min-width: 1180px)");

function isWide() {
  return WIDE_QUERY.matches;
}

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
let sideOpen = isWide();
let findRoute = "find";
let findFilters = {};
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
  if (head === "find") return { view: "find", filters: parseFilters(parts.slice(1)) };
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

function findPath(filters) {
  const parts = ITEMS.map((item) => {
    const values = filters[item.id];
    if (!values || !values.length) return "";
    return item.id + "=" + values.map((value) => encodeURIComponent(value)).join(",");
  }).filter(Boolean);
  return parts.length ? "find/" + parts.join("/") : "find";
}

function conditionCount(filters) {
  return Object.keys(filters).reduce((sum, id) => sum + filters[id].length, 0);
}

function matchingSchools(filters) {
  const ids = Object.keys(filters);
  return SCHOOLS.filter((row) => ids.every((id) => filters[id].includes(row.values[id])))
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
  const label = `見本${total}校の内訳：` + parts.map((part) => `${part.value} ${part.count}校`).join("、");
  const bar = parts.map((part, index) => `
    <span class="share-seg ${toneClass(part, index, mine)}" style="flex:${part.count} ${part.count} 0">${part.value === mine ? `<span class="share-seg-name">${esc(part.value)}</span>` : ""}</span>
  `).join("");
  const legend = parts.map((part, index) => `
    <span class="${toneClass(part, index, mine)}"><i class="swatch" aria-hidden="true"></i>${esc(part.value)} ${part.count} / ${total}</span>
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
  const attr = full ? `data-open-side="1"` : `data-toggle-compare="${esc(row.id)}"`;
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

function evidenceText(place) {
  if (!place) return "根拠の場所：記述なし";
  return `根拠の場所：${esc(place)}`;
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

function summaryCard(title, itemId, people, rows) {
  const max = Math.max.apply(null, rows.map((row) => row.value));
  return `
    <section class="card summary">
      <div class="sum-head">
        <button type="button" class="sum-title" data-item="${esc(itemId)}">${esc(title)}<span class="sum-arrow" aria-hidden="true">›</span></button>
        <span class="sum-people"><span class="sum-people-label">生徒</span>${people.toLocaleString("ja-JP")}人</span>
      </div>
      ${rows.map((row) => summaryBar(row.label, row.value, max, "校")).join("")}
      <p class="sum-source">2024年度・県立高校。${esc(STANDARD_HAIR.source)}</p>
    </section>
  `;
}

function renderHome() {
  return `
    ${crumbs(trailHome())}
    <div class="facts">
      ${renderGenrePie()}
      ${summaryCard("黒染め指導", "black_dye", 672, [
        { label: "指導あり", value: 54 },
        { label: "校則に記載", value: 12 }
      ])}
      ${summaryCard("地毛証明", "jige_shomei", 1461, [
        { label: "指導あり", value: 53 },
        { label: "校則に記載", value: 14 }
      ])}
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
      <h2>${esc(group.name)}</h2>
      ${group.items.map((item) => `
        <button type="button" class="item-btn" data-item="${esc(item.id)}">
          <strong>${esc(item.label)}</strong>
          <small>${item.values.map(esc).join(" ／ ")}</small>
        </button>
      `).join("")}
    </section>
  `).join("");
  const trail = trailItems();
  if (current) trail.push({ label: current, path: "" });
  return `
    ${crumbs(trail)}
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

function countBadge(n) {
  return n ? `<span class="choice-count" aria-hidden="true">${n}</span>` : "";
}

function renderFind(state) {
  const filters = state.filters;
  const rows = matchingSchools(filters);
  const focus = currentFindItem(filters);
  const groups = findGroups();
  const group = groups.find((row) => row.items.some((item) => item.id === focus.id));
  const active = ITEMS.filter((item) => filters[item.id]);
  const picks = active.map((item) => filters[item.id].map((value) => `
    <button type="button" class="find-pick" data-filter-item="${esc(item.id)}" data-filter-value="${esc(value)}" aria-label="${esc(item.label)}の${esc(value)}を外す">${esc(item.label)} ${esc(value)}<span aria-hidden="true"> ×</span></button>
  `).join("")).join("");
  const clear = active.length
    ? `<button type="button" class="find-clear" id="clear-find">すべて外す</button>`
    : "";
  const multi = active.filter((item) => filters[item.id].length > 1);
  const relax = active.map((item) => {
    const rest = {};
    active.forEach((other) => { if (other.id !== item.id) rest[other.id] = filters[other.id]; });
    return { item, count: matchingSchools(rest).length };
  }).filter((row) => row.count > 0);
  const list = rows.length ? `
    <ul class="school-list">
      ${rows.map((row) => {
        const hits = multi.map((item) => `${esc(item.label)} ${valChip(row.values[item.id])}`).join("");
        return `
          <li class="school-row">
            <div>
              <p><span class="no">${esc(row.no)}・${esc(row.course)}</span><br><strong>${esc(row.name)}</strong></p>
              ${hits ? `<p class="find-hits">${hits}</p>` : ""}
            </div>
            ${schoolRowButtons(row)}
          </li>
        `;
      }).join("")}
    </ul>
  ` : `
    <div class="card empty">
      <p class="meta">当てはまる学校はありません。</p>
      ${relax.length ? `<div class="choices">${relax.map((row) => `
        <button type="button" class="choice" data-drop-item="${esc(row.item.id)}">${esc(row.item.label)}を外す → ${row.count}校</button>
      `).join("")}</div>` : ""}
    </div>
  `;
  const nav = (label, current, attrs, badge, groupLabel) => `
    <button type="button" class="choice nav-choice" ${attrs} ${current ? `aria-current="true"` : ""} aria-label="${esc(label)}${badge ? `（条件${badge}つ）` : ""}">${esc(label)}${countBadge(badge)}</button>
  `;
  const pick = (label, pressed, attrs) => `
    <button type="button" class="choice" ${attrs} aria-pressed="${pressed ? "true" : "false"}">${esc(label)}</button>
  `;
  return `
    ${crumbs(trailFind(findPath(filters)))}
    <div class="card find-setup">
      <div class="find-bar">
        <p class="find-total"><strong>${rows.length}</strong> / ${SCHOOLS.length}校</p>
        <div class="find-picks">${picks}${clear}</div>
      </div>
      <div class="choices" role="group" aria-label="グループ">
        ${groups.map((row) => nav(row.name, row.name === group.name, `data-find-group="${esc(row.name)}"`, row.items.filter((item) => filters[item.id]).length)).join("")}
      </div>
      <div class="choices" role="group" aria-label="${esc(group.name)}の項目">
        ${group.items.map((item) => nav(item.label, item.id === focus.id, `data-find-item="${esc(item.id)}"`, (filters[item.id] || []).length)).join("")}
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
  const bands = item.values.map((value) => {
    const rows = SCHOOLS.filter((row) => row.values[item.id] === value)
      .slice()
      .sort((a, b) => a.no.localeCompare(b.no, "ja"));
    const width = Math.round((rows.length / SCHOOLS.length) * 100);
    const head = `
      <span class="band-head"><span>${valChip(value)}</span><span class="band-count"><strong>${rows.length}</strong> / ${SCHOOLS.length}校</span></span>
      <span class="band-track" aria-hidden="true"><span class="band-fill" style="width:${width}%"></span></span>
    `;
    if (!rows.length) {
      return `<div class="band is-empty">${head}</div>`;
    }
    const open = state.openValue === value;
    const list = open ? `
      <ul class="school-list">
        ${rows.map((row) => `
          <li class="school-row">
            <p><span class="no">${esc(row.no)}・${esc(row.course)}</span><br><strong>${esc(row.name)}</strong></p>
            ${schoolRowButtons(row)}
          </li>
        `).join("")}
      </ul>
    ` : "";
    return `
      <button type="button" class="band" data-value="${esc(value)}" aria-expanded="${open ? "true" : "false"}">${head}<span class="band-chevron" aria-hidden="true"></span></button>
      ${list}
    `;
  }).join("");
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
    <h1>${esc(item.label)}</h1>
    <p class="lead">${esc(item.group)}</p>
    ${bands}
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
      ${groups.map((group, index) => `<button type="button" class="choice" data-jump="g-${index}">${esc(group.name)}</button>`).join("")}
    </nav>
  `;
  const body = groups.map((group, index) => `
    <h2 id="g-${index}" class="jump-target">${esc(group.name)}</h2>
    ${group.items.map((item) => `
      <div class="item-line">
        <p class="label">${esc(item.label)} ${valChip(row.values[item.id])}</p>
        ${shareBar(item, row.values[item.id])}
        <p class="where">${evidenceText(row.evidence[item.id])}</p>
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
  const compareAttr = full ? `data-open-side="1"` : `id="school-compare"`;
  return `
    ${crumbs(trail)}
    <h1>${esc(row.name)}</h1>
    <p class="meta">${esc(row.no)}・${esc(row.course)}</p>
    <div class="card">
      <p class="meta">文書の種類：${esc(row.docTitle)}</p>
      <p class="meta">改訂日：${esc(revised)}</p>
      <p class="meta">確認日：${esc(row.checkedOn)}</p>
      <p class="meta">掲載先：<a href="${LIST_URL}" target="_blank" rel="noopener noreferrer">千葉県の校則一覧</a></p>
      <button type="button" class="btn${selected || full ? " sub" : ""}" ${compareAttr}>${compareText}</button>
    </div>
    ${jump}
    ${body}
  `;
}

const PROCEDURE_IDS = ["reason_stated", "revision_procedure", "student_voice", "penalty_stated"];
const RULE_ITEMS = ITEMS.filter((item) => !PROCEDURE_IDS.includes(item.id));
const RESTRICT_ON_ARI = ["black_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "club_required"];
const RESTRICT_VALUES = ["禁止", "求める", "選べない"];
const CHOICE_VALUES = ["自由", "一部可", "許可制", "選べる", "求めない"];
const VAGUE_ITEMS = ITEMS.filter((item) => item.values.includes("あいまい"));
const FRESH_YEARS = 5;

function ruleKind(itemId, value) {
  if (RESTRICT_VALUES.includes(value)) return "restrict";
  if (CHOICE_VALUES.includes(value)) return "choice";
  if (RESTRICT_ON_ARI.includes(itemId)) {
    if (value === "あり") return "restrict";
    if (value === "なし") return "choice";
  }
  return "";
}

function monthsBetween(from, to) {
  const a = /^(\d{4})-(\d{2})/.exec(from);
  const b = /^(\d{4})-(\d{2})/.exec(to);
  if (!a || !b) return null;
  return (Number(b[1]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2]));
}

const INDICATORS = [
  {
    id: "procedure",
    letter: "A",
    label: "充実度",
    rule: "見直しの手続きの4項目で、「あり」を1、「一部」を0.5、「なし」を0として足す。4項目中の割合を5段階にする。",
    measure(row) {
      const point = { あり: 1, 一部: 0.5 };
      const parts = PROCEDURE_IDS.map((id) => {
        const value = row.values[id];
        const got = point[value] || 0;
        return { label: itemById(id).label, value, note: `+${got}`, counted: got > 0 };
      });
      const sum = parts.reduce((total, part) => total + Number(part.note.slice(1)), 0);
      return { score: sum / PROCEDURE_IDS.length, text: `${sum} / ${PROCEDURE_IDS.length}`, parts };
    }
  },
  {
    id: "clarity",
    letter: "B",
    label: "明確さ",
    rule: "「あいまい」の値をとりうる6項目で、「あいまい」でない項目を数える。6項目中の割合を5段階にする。",
    measure(row) {
      const parts = VAGUE_ITEMS.map((item) => {
        const value = row.values[item.id];
        const counted = value !== "あいまい";
        return { label: item.label, value, note: counted ? "+1" : "0", counted };
      });
      const clear = parts.filter((part) => part.counted).length;
      return { score: clear / VAGUE_ITEMS.length, text: `${clear} / ${VAGUE_ITEMS.length}`, parts };
    }
  },
  {
    id: "choice",
    letter: "C",
    label: "選べる数",
    rule: "見直しの手続き以外の14項目で、「自由」「一部可」「許可制」「選べる」「求めない」を数える。黒く染め直す指導、髪型、下着、靴下・靴、防寒着、部活動の全員加入では「なし」も数える。「あいまい」「書いていない」は数えない。14項目中の割合を5段階にする。",
    measure(row) {
      const parts = RULE_ITEMS.filter((item) => ruleKind(item.id, row.values[item.id]) === "choice")
        .map((item) => ({ label: item.label, value: row.values[item.id], note: "+1", counted: true }));
      return { score: parts.length / RULE_ITEMS.length, text: `${parts.length} / ${RULE_ITEMS.length}`, parts };
    }
  },
  {
    id: "majority",
    letter: "D",
    label: "多数派度",
    rule: `18項目それぞれで、その学校と同じ値の学校が全${SCHOOLS.length}校のうち何校かを出し、割合を平均する。平均の割合を5段階にする。`,
    measure(row) {
      const parts = ITEMS.map((item) => {
        const value = row.values[item.id];
        const count = countOf(item.id, value);
        return { label: item.label, value, note: `同じ値 ${count} / ${SCHOOLS.length}`, counted: true };
      });
      const share = ITEMS.reduce((total, item) => total + countOf(item.id, row.values[item.id]) / SCHOOLS.length, 0) / ITEMS.length;
      return { score: share, text: `${Math.round(share * 100)}%`, parts };
    }
  },
  {
    id: "restrict",
    letter: "E",
    label: "制限の数",
    rule: "見直しの手続き以外の14項目で、「禁止」「求める」「選べない」を数える。黒く染め直す指導、髪型、下着、靴下・靴、防寒着、部活動の全員加入では「あり」も数える。「あいまい」「書いていない」は数えない。14項目中の割合を5段階にする。",
    measure(row) {
      const parts = RULE_ITEMS.filter((item) => ruleKind(item.id, row.values[item.id]) === "restrict")
        .map((item) => ({ label: item.label, value: row.values[item.id], note: "+1", counted: true }));
      return { score: parts.length / RULE_ITEMS.length, text: `${parts.length} / ${RULE_ITEMS.length}`, parts };
    }
  },
  {
    id: "fresh",
    letter: "F",
    label: "新しさ",
    rule: "文書に書いてある改訂日から確認日までの年数。1年未満で5、1年以上2年未満で4、2年以上3年未満で3、3年以上4年未満で2、4年以上で1。改訂日が書いていなければ段階をつけず、中心に置く。",
    measure(row) {
      const months = monthsBetween(row.docRevised, row.checkedOn);
      if (months === null) {
        return { score: null, text: "改訂日の記載なし", parts: [{ label: "改訂日", value: "記載なし", note: "", counted: false }] };
      }
      const years = months / 12;
      return {
        score: Math.max(0, 1 - years / FRESH_YEARS),
        text: `改訂から${years.toFixed(1)}年`,
        parts: [
          { label: "改訂日", value: row.docRevised, note: "", counted: true },
          { label: "確認日", value: row.checkedOn, note: "", counted: true }
        ]
      };
    }
  }
];

const RADAR_LINES = ["", "6 4", "1.5 3"];
const LEVELS = 5;
const LEVEL_RULE = "各指標は割合を5段階にする。0%以上20%未満で1、20%以上40%未満で2、40%以上60%未満で3、60%以上80%未満で4、80%以上で5。F 新しさだけは年数で決める。";

function levelOf(score) {
  if (score === null || score === undefined) return null;
  return Math.min(LEVELS, Math.floor(score * LEVELS + 1e-9) + 1);
}

function levelCell(result) {
  const level = levelOf(result.score);
  const pct = result.score === null || !result.text.includes(" / ") ? "" : `<span class="level-pct">・${Math.round(result.score * 100)}%</span>`;
  const head = level === null ? `<span class="level-none">段階なし</span>` : `<strong class="level">${level}</strong><span class="level-of"> / ${LEVELS}</span>`;
  return `${head}<span class="level-raw">${esc(result.text)}${pct}</span>`;
}

function indicatorName(ind) {
  return `${ind.letter} ${ind.label}`;
}

function breakdownList(result) {
  if (!result.parts.length) return `<p class="meta">当てはまる項目なし</p>`;
  return `
    <ul class="why-list">
      ${result.parts.map((part) => `
        <li class="${part.counted ? "is-counted" : ""}">
          <span class="why-item">${esc(part.label)}</span>
          <span class="why-value">${esc(part.value)}</span>
          ${part.note ? `<span class="why-note">${esc(part.note)}</span>` : ""}
        </li>
      `).join("")}
    </ul>
  `;
}

function radarChart(rows) {
  const cx = 180;
  const cy = 158;
  const radius = 104;
  const n = INDICATORS.length;
  const angle = (index) => (-90 + (360 / n) * index) * (Math.PI / 180);
  const point = (index, r) => [cx + r * Math.cos(angle(index)), cy + r * Math.sin(angle(index))];
  const poly = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const rings = Array.from({ length: LEVELS }, (_, i) => i + 1).map((level) => `
    <polygon class="radar-ring${level === LEVELS ? " is-outer" : ""}" points="${poly(INDICATORS.map((_, index) => point(index, radius * (level / LEVELS))))}"></polygon>
    <text class="radar-tick" x="${((point(0, radius * (level / LEVELS))[0] + point(1, radius * (level / LEVELS))[0]) / 2).toFixed(1)}" y="${((point(0, radius * (level / LEVELS))[1] + point(1, radius * (level / LEVELS))[1]) / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${level}</text>
  `).join("");
  const axes = INDICATORS.map((ind, index) => {
    const [x, y] = point(index, radius);
    const [lx, ly] = point(index, radius + 16);
    const anchor = Math.abs(lx - cx) < 4 ? "middle" : lx > cx ? "start" : "end";
    return `
      <line class="radar-axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"></line>
      <text class="radar-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle"><tspan class="radar-letter">${ind.letter}</tspan> ${esc(ind.label)}</text>
    `;
  }).join("");
  const measured = rows.map((row) => INDICATORS.map((ind) => ind.measure(row)));
  const shapes = measured.map((values, rowIndex) => {
    const pts = values.map((value, index) => point(index, radius * ((levelOf(value.score) || 0) / LEVELS)));
    return `
      <g class="radar-school radar-${rowIndex}">
        <polygon class="radar-shape" points="${poly(pts)}" stroke-dasharray="${RADAR_LINES[rowIndex]}"></polygon>
        ${pts.map(([x, y], index) => values[index].score === null ? "" : `<circle class="radar-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"></circle>`).join("")}
      </g>
    `;
  }).join("");
  const short = (row) => row.name.replace(/^見本高校\s*/, "");
  const legend = rows.map((row, index) => `
    <span class="radar-key radar-${index}">
      <svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" stroke-dasharray="${RADAR_LINES[index]}"></line></svg>${esc(row.name)}
    </span>
  `).join("");
  const cols = `style="--ind-cols:${rows.length}"`;
  const head = `
    <div class="ind-row ind-head" ${cols} aria-hidden="true">
      <span></span>
      ${rows.map((row, index) => `<span class="ind-school radar-${index}">${esc(short(row))}</span>`).join("")}
    </div>
  `;
  const list = INDICATORS.map((ind, i) => `
    <details class="ind">
      <summary class="ind-row" ${cols}>
        <span class="ind-name"><span class="radar-letter">${ind.letter}</span> ${esc(ind.label)}</span>
        ${rows.map((row, rowIndex) => `
          <span class="ind-cell"><span class="sr-only">${esc(row.name)}</span>${levelCell(measured[rowIndex][i])}</span>
        `).join("")}
      </summary>
      <div class="ind-body">
        <p class="why-rule">${esc(ind.rule)}</p>
        <div class="compare-grid cols-${rows.length}">
          ${rows.map((row, rowIndex) => `
            <div class="cell why-cell radar-${rowIndex}">
              <b>${esc(short(row))}</b>
              ${breakdownList(measured[rowIndex][i])}
            </div>
          `).join("")}
        </div>
      </div>
    </details>
  `).join("");
  return `
    <section class="card radar-card" aria-label="6つの指標">
      <svg class="radar" viewBox="-18 18 396 282" aria-hidden="true">
        ${rings}
        ${axes}
        ${shapes}
      </svg>
      <p class="radar-legend">${legend}</p>
      <div class="ind-list">
        ${head}
        ${list}
      </div>
      <p class="why-rule">${esc(LEVEL_RULE)}</p>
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

function renderCompare() {
  const rows = compareIds.map(schoolById);
  const head = crumbs(trailHome().concat({ label: "並べる", path: "compare" }));
  if (rows.length < 2) {
    return `
      ${head}
      <div class="card">
        <p class="meta"><strong>${rows.length}</strong> / 3</p>
        ${compareGo()}
      </div>
    `;
  }
  const line = ITEMS.map((item) => {
    const vals = rows.map((row) => row.values[item.id]);
    return { item, differ: new Set(vals).size > 1 };
  });
  const names = `
    <div class="compare-names cols-${rows.length}" aria-hidden="true">
      ${rows.map((row) => `<span>${esc(row.name.replace(/^見本高校\s*/, ""))}</span>`).join("")}
    </div>
  `;
  const block = (list, title, differ) => list.length ? `
    <h2>${title} <span class="h-count">${list.length}</span></h2>
    ${list.map(({ item }) => `
      <article class="card compare-card${differ ? " is-differ" : ""}">
        <h3>${esc(item.label)}</h3>
        <div class="compare-grid cols-${rows.length}">
          ${rows.map((row) => {
            const value = row.values[item.id];
            return `
              <div class="cell">
                <span class="sr-only">${esc(row.name)}</span>
                ${valChip(value)}
                <span class="cell-count">${countOf(item.id, value)} / ${SCHOOLS.length}校</span>
                <p class="where">根拠：${esc(row.evidence[item.id] || "記述なし")}</p>
              </div>
            `;
          }).join("")}
        </div>
        ${standardBlock(item)}
      </article>
    `).join("")}
  ` : "";
  return `
    ${head}
    ${radarChart(rows)}
    ${names}
    ${block(line.filter((row) => row.differ), "値が違う項目", true)}
    ${block(line.filter((row) => !row.differ), "値が同じ項目", false)}
  `;
}

function markCurrent(id, on) {
  const el = document.getElementById(id);
  if (on) el.setAttribute("aria-current", "page");
  else el.removeAttribute("aria-current");
}

function renderCompareSide() {
  const rows = compareIds.map(schoolById);
  const items = rows.map((row) => `
    <li class="side-row">
      <button type="button" class="side-name" data-open-school="${esc(row.id)}">${esc(row.name)}</button>
      <button type="button" class="side-remove" data-toggle-compare="${esc(row.id)}" aria-label="${esc(row.name)}を外す">外す</button>
    </li>
  `).join("");
  document.getElementById("compare-side").innerHTML = `
    <div class="side-head">
      <button type="button" class="side-toggle" id="side-toggle" aria-expanded="${sideOpen ? "true" : "false"}" aria-controls="compare-side">
        <span class="side-chevron" aria-hidden="true"></span>
        <span class="side-toggle-count">${rows.length}</span>
      </button>
      <button type="button" class="side-title" id="side-go"><span class="side-title-label">並べる</span><span>${rows.length} / 3</span></button>
    </div>
    <ul class="side-list">${items}</ul>
  `;
  applySide();
}

function applySide() {
  document.body.classList.toggle("side-closed", !sideOpen);
  const toggle = document.getElementById("side-toggle");
  if (toggle) {
    toggle.setAttribute("aria-expanded", sideOpen ? "true" : "false");
    toggle.setAttribute("aria-label", (sideOpen ? "並べる一覧を閉じる" : "並べる一覧を開く") + `（${compareIds.length}校）`);
  }
  const bar = document.querySelector(".bar");
  if (bar) document.documentElement.style.setProperty("--bar-h", bar.offsetHeight + "px");
}

const FOCUS_ATTRS = ["data-filter-item", "data-filter-value", "data-find-group", "data-find-item", "data-toggle-compare", "data-open-side", "data-value", "data-item", "data-jump", "data-drop-item"];

function focusKey(el) {
  if (!el || el === document.body) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  const parts = FOCUS_ATTRS.filter((name) => el.hasAttribute(name))
    .map((name) => `[${name}="${CSS.escape(el.getAttribute(name))}"]`);
  if (!parts.length) return null;
  const scope = el.closest("#compare-side") ? "#compare-side " : "#app ";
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
  app.innerHTML = view();
  renderCompareSide();
  if (state.view === "find") {
    findRoute = findPath(state.filters);
    findFilters = state.filters;
    if (sameView && !statusText) announce(`${matchingSchools(state.filters).length} / ${SCHOOLS.length}校`);
  }
  const findCount = conditionCount(state.view === "find" ? state.filters : findFilters);
  document.getElementById("compare-count").textContent = String(compareIds.length);
  document.getElementById("find-count").textContent = String(findCount);
  document.getElementById("go-find").setAttribute("aria-label", `探す（条件${findCount}つ）`);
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

let pulseSide = false;

function toggleCompare(id) {
  const adding = !compareIds.includes(id);
  const row = schoolById(id);
  if (adding) {
    if (compareIds.length >= 3) return;
    compareIds = compareIds.concat(id);
    if (isWide()) sideOpen = true;
    else pulseSide = true;
    announce(`${row.name}を並べる対象に入れました（${compareIds.length} / 3）`);
  } else {
    compareIds = compareIds.filter((other) => other !== id);
    announce(`${row.name}を並べる対象から外しました（${compareIds.length} / 3）`);
  }
  saveCompare(compareIds);
  render();
  if (pulseSide) {
    pulseSide = false;
    const toggle = document.getElementById("side-toggle");
    if (toggle) {
      toggle.classList.remove("pulse");
      void toggle.offsetWidth;
      toggle.classList.add("pulse");
    }
  }
}

function openSide() {
  sideOpen = true;
  applySide();
  const first = document.querySelector("#compare-side .side-remove") || document.getElementById("side-toggle");
  if (first) first.focus();
}

function bind(state) {
  const sideGo = document.getElementById("side-go");
  if (sideGo) sideGo.addEventListener("click", () => go("compare"));
  const sideToggle = document.getElementById("side-toggle");
  if (sideToggle) sideToggle.addEventListener("click", () => {
    sideOpen = !sideOpen;
    applySide();
  });
  const schoolCompare = document.getElementById("school-compare");
  if (schoolCompare) schoolCompare.addEventListener("click", () => toggleCompare(state.schoolId));
  const clearFind = document.getElementById("clear-find");
  if (clearFind) clearFind.addEventListener("click", () => go("find", { replace: true }));
  document.querySelectorAll("[data-open-side]").forEach((button) => {
    button.addEventListener("click", openSide);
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
  document.querySelectorAll("[data-find-group]").forEach((button) => {
    button.addEventListener("click", () => {
      const items = ITEMS.filter((item) => item.group === button.dataset.findGroup);
      const picked = items.find((item) => state.filters[item.id]) || items[0];
      if (picked) showFindItem(picked.id);
    });
  });
  document.querySelectorAll("[data-find-item]").forEach((button) => {
    button.addEventListener("click", () => showFindItem(button.dataset.findItem));
  });
  document.querySelectorAll("[data-filter-item]").forEach((button) => {
    button.addEventListener("click", () => {
      findFocusId = button.dataset.filterItem;
      toggleFilter(state.filters, button.dataset.filterItem, button.dataset.filterValue);
    });
  });
  document.querySelectorAll("[data-item]").forEach((button) => {
    button.addEventListener("click", () => go("dist/" + button.dataset.item));
  });
  document.querySelectorAll("button.band").forEach((button) => {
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
      const fromSide = Boolean(button.closest("#compare-side"));
      if (!fromSide && state.view === "dist") {
        schoolEntry = { id: button.dataset.openSchool, kind: "dist", itemId: state.itemId, openValue: state.openValue || "" };
      } else if (!fromSide && state.view === "find") {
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
}

document.getElementById("go-home").addEventListener("click", () => go(""));
document.getElementById("go-items").addEventListener("click", () => go("items"));
document.getElementById("go-find").addEventListener("click", () => go(findRoute));
document.getElementById("go-compare").addEventListener("click", () => go("compare"));
window.addEventListener("resize", applySide);
window.addEventListener("hashchange", render);

ITEMS.forEach((item) => {
  const missing = SCHOOLS.filter((row) => !item.values.includes(row.values[item.id]));
  if (missing.length) throw new Error(item.id + " の値が項目定義と違います");
});

if (!location.hash) location.hash = "#/";
else render();
