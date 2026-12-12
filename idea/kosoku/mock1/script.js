const LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html";
const STORAGE_KEY = "kosoku-compare";

const STANDARD_PROCEDURE =
  "生徒指導提要（2022年12月改訂）は、校則の意義を説明できるようにすること、絶えず見直すこと、生徒・保護者の意見を聴くこと、見直しの手続きを示すことを求めています。文部科学省の通知（2025年7月）は、入学前を含め、内容と背景を知れるようにすることを求めています。";
const STANDARD_HAIR =
  "千葉県議会での県教委の答弁（2025年11月）では、2024年度の黒染め指導は54校で、校則に書いてあるのは12校です。地毛証明は53校・1,461人で、校則に書いてあるのは14校です。";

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

let compareIds = loadCompare();
let schoolEntry = null;

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const head = parts[0] || "home";
  if (head === "items") return { view: "items" };
  if (head === "dist" && itemById(parts[1])) {
    return { view: "dist", itemId: parts[1], openValue: parts[2] || "" };
  }
  if (head === "school" && schoolById(parts[1])) return { view: "school", schoolId: parts[1] };
  if (head === "compare") return { view: "compare" };
  return { view: "home" };
}

function go(path) {
  const next = "#/" + path;
  if (location.hash === next) render();
  else location.hash = next;
}

function valChip(value) {
  return `<span class="val">${esc(value)}</span>`;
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

function renderHome() {
  return `
    ${crumbs(trailHome())}
    <div class="facts">
      <article class="card fact">
        <b>黒染め指導 54校</b>
        <span>うち、校則に書いてあるのは12校。指導の人数は672人。</span>
      </article>
      <article class="card fact">
        <b>地毛証明 53校・1,461人</b>
        <span>うち、校則に書いてあるのは14校。</span>
      </article>
    </div>
    <p class="row"><button type="button" class="btn" id="start">項目を選ぶ</button></p>
  `;
}

function renderItems() {
  const groups = [];
  ITEMS.forEach((item) => {
    if (!groups.length || groups[groups.length - 1].name !== item.group) {
      groups.push({ name: item.group, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  });
  const blocks = groups.map((group) => `
    <h2>${esc(group.name)}</h2>
    ${group.items.map((item) => `
      <button type="button" class="item-btn" data-item="${esc(item.id)}">
        <strong>${esc(item.label)}</strong>
        <small>${item.values.map(esc).join(" ／ ")}</small>
      </button>
    `).join("")}
  `).join("");
  return `
    ${crumbs(trailItems())}
    ${blocks}
  `;
}

function renderDist(state) {
  const item = itemById(state.itemId);
  const bands = item.values.map((value) => {
    const rows = SCHOOLS.filter((row) => row.values[item.id] === value)
      .slice()
      .sort((a, b) => a.no.localeCompare(b.no, "ja"));
    const width = Math.round((rows.length / SCHOOLS.length) * 100);
    const open = state.openValue === value;
    const list = open ? `
      <ul class="school-list">
        ${rows.map((row) => {
          const selected = compareIds.includes(row.id);
          const full = compareIds.length >= 3 && !selected;
          return `
            <li class="school-row">
              <p><span class="no">${esc(row.no)}・${esc(row.course)}</span><br><strong>${esc(row.name)}</strong></p>
              <span class="row">
                <button type="button" class="btn sub" data-open-school="${esc(row.id)}" aria-label="${esc(row.name)}を開く">開く</button>
                <button type="button" class="btn sub" data-toggle-compare="${esc(row.id)}" aria-label="${esc(row.name)}を${selected ? "外す" : "並べる"}" ${full ? "disabled" : ""}>${selected ? "外す" : full ? "3校まで" : "並べる"}</button>
              </span>
            </li>
          `;
        }).join("")}
      </ul>
    ` : "";
    return `
      <button type="button" class="band" data-value="${esc(value)}" aria-expanded="${open ? "true" : "false"}">
        <span class="band-head"><span>${valChip(value)}</span><span>${rows.length} / ${SCHOOLS.length}</span></span>
        <span class="band-track" aria-hidden="true"><span class="band-fill${rows.length ? "" : " empty"}" style="width:${width}%"></span></span>
      </button>
      ${list}
    `;
  }).join("");
  return `
    ${crumbs(trailDist(state))}
    <h1>${esc(item.label)}</h1>
    <p class="lead">${esc(item.group)}</p>
    ${bands}
  `;
}

function renderSchool(state) {
  const row = schoolById(state.schoolId);
  const selected = compareIds.includes(row.id);
  const full = compareIds.length >= 3 && !selected;
  const groups = [];
  ITEMS.forEach((item) => {
    if (!groups.length || groups[groups.length - 1].name !== item.group) {
      groups.push({ name: item.group, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  });
  const body = groups.map((group) => `
    <h2>${esc(group.name)}</h2>
    ${group.items.map((item) => `
      <div class="item-line">
        <p class="label">${esc(item.label)} ${valChip(row.values[item.id])}</p>
        <p class="where">${evidenceText(row.evidence[item.id])}</p>
      </div>
    `).join("")}
  `).join("");
  const from = schoolEntry && schoolEntry.id === row.id ? schoolEntry : null;
  const trail = from && from.kind === "dist"
    ? trailDist({ itemId: from.itemId, openValue: from.openValue || "" })
    : from && from.kind === "compare"
      ? trailHome().concat({ label: "並べる", path: "compare" })
      : trailHome();
  trail.push({ label: row.name, path: "" });
  return `
    ${crumbs(trail)}
    <h1>${esc(row.name)}</h1>
    <p class="meta">${esc(row.no)}・${esc(row.course)}</p>
    <div class="card">
      <p class="meta">文書の種類：${esc(row.docTitle)}</p>
      <p class="meta">文書に書いてある改訂日：${esc(row.docRevised)}</p>
      <p class="meta">確認日：${esc(row.checkedOn)}</p>
      <p class="meta">掲載先：<a href="${LIST_URL}" target="_blank" rel="noopener noreferrer">千葉県の校則一覧</a></p>
      <button type="button" class="btn" id="school-compare" ${full ? "disabled" : ""}>${selected ? "並べる対象から外す" : full ? "並べるのは3校までです" : "この学校を並べる"}</button>
    </div>
    ${body}
  `;
}

function renderCompare() {
  const rows = compareIds.map(schoolById);
  const head = crumbs(trailHome().concat({ label: "並べる", path: "compare" }));
  if (!rows.length) {
    return `
      ${head}
      <p class="row"><button type="button" class="btn" id="compare-to-items">項目を選ぶ</button></p>
    `;
  }
  const picked = `
    <div class="card">
      ${rows.map((row) => `
        <div class="compare-school">
          <p><span class="no">${esc(row.no)}</span><br><strong>${esc(row.name)}</strong></p>
          <span class="row">
            <button type="button" class="btn sub" data-open-school="${esc(row.id)}" aria-label="${esc(row.name)}を開く">開く</button>
            <button type="button" class="btn sub" data-toggle-compare="${esc(row.id)}" aria-label="${esc(row.name)}を外す">外す</button>
          </span>
        </div>
      `).join("")}
      <p class="meta">${rows.length} / 3</p>
    </div>
  `;
  if (rows.length < 2) {
    return `
      ${head}
      ${picked}
    `;
  }
  const line = ITEMS.map((item) => {
    const vals = rows.map((row) => row.values[item.id]);
    return { item, differ: new Set(vals).size > 1 };
  });
  const block = (list, title) => `
    <h2>${title}</h2>
    ${list.map(({ item }) => `
      <article class="card">
        <h3>${esc(item.label)}</h3>
        <div class="compare-grid cols-${rows.length}">
          ${rows.map((row) => `
            <div class="cell">
              <b>${esc(row.name)}</b>
              ${valChip(row.values[item.id])}
              <p class="where">${evidenceText(row.evidence[item.id])}</p>
            </div>
          `).join("")}
        </div>
      </article>
    `).join("") || `<p class="meta">該当する項目はありません。</p>`}
  `;
  return `
    ${head}
    ${picked}
    ${block(line.filter((row) => row.differ), "値が違う項目")}
    ${block(line.filter((row) => !row.differ), "値が同じ項目")}
  `;
}

function markCurrent(id, on) {
  const el = document.getElementById(id);
  if (on) el.setAttribute("aria-current", "page");
  else el.removeAttribute("aria-current");
}

function render() {
  const state = parseHash();
  const app = document.getElementById("app");
  const view = {
    home: renderHome,
    items: renderItems,
    dist: () => renderDist(state),
    school: () => renderSchool(state),
    compare: renderCompare
  }[state.view];
  app.innerHTML = view();
  document.getElementById("compare-count").textContent = String(compareIds.length);
  markCurrent("go-items", state.view === "items" || state.view === "dist");
  markCurrent("go-compare", state.view === "compare");
  bind(state);
}

function toggleCompare(id) {
  if (compareIds.includes(id)) compareIds = compareIds.filter((row) => row !== id);
  else if (compareIds.length < 3) compareIds = compareIds.concat(id);
  saveCompare(compareIds);
  render();
}

function bind(state) {
  const start = document.getElementById("start");
  if (start) start.addEventListener("click", () => go("items"));
  const toItems = document.getElementById("compare-to-items");
  if (toItems) toItems.addEventListener("click", () => go("items"));
  const schoolCompare = document.getElementById("school-compare");
  if (schoolCompare) schoolCompare.addEventListener("click", () => toggleCompare(state.schoolId));
  document.querySelectorAll("[data-item]").forEach((button) => {
    button.addEventListener("click", () => go("dist/" + button.dataset.item));
  });
  document.querySelectorAll(".band").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.value;
      const next = state.openValue === value ? "" : "/" + encodeURIComponent(value);
      go("dist/" + state.itemId + next);
    });
  });
  document.querySelectorAll("[data-crumb]").forEach((button) => {
    button.addEventListener("click", () => go(button.dataset.crumb));
  });
  document.querySelectorAll("[data-open-school]").forEach((button) => {
    button.addEventListener("click", () => {
      schoolEntry = state.view === "compare"
        ? { id: button.dataset.openSchool, kind: "compare" }
        : { id: button.dataset.openSchool, kind: "dist", itemId: state.itemId, openValue: state.openValue || "" };
      go("school/" + button.dataset.openSchool);
    });
  });
  document.querySelectorAll("[data-toggle-compare]").forEach((button) => {
    button.addEventListener("click", () => toggleCompare(button.dataset.toggleCompare));
  });
}

document.getElementById("go-home").addEventListener("click", () => go(""));
document.getElementById("go-items").addEventListener("click", () => go("items"));
document.getElementById("go-compare").addEventListener("click", () => go("compare"));
window.addEventListener("hashchange", render);

ITEMS.forEach((item) => {
  const missing = SCHOOLS.filter((row) => !item.values.includes(row.values[item.id]));
  if (missing.length) throw new Error(item.id + " の値が項目定義と違います");
});

if (!location.hash) location.hash = "#/";
else render();
