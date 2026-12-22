/* 分析の画面：左の地図で 全国 → 千葉県 → 市区町村 → 学校 と入っていき、右の帯グラフがその範囲に変わる。
 * 帯の色の部分を押すと、その値の学校がどこにあるかを地図の濃淡で示す。
 * script.js より先に読み込む（中の関数は、画面を描くときに script.js の定義を使う）。 */

const ANA_PREF = 12;
const ANA_JAPAN_BOX = [5500, 300, 21900, 15900];
// 市の名前を、丸の左右どちらに書くか（込み合う北西部と、東の端を左にする）
const ANA_LABEL_LEFT = ["12207", "12204", "12202", "12206"];
const ANA_GROUP_ICONS = {
  "すべて": `<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>`,
  "見直しの手続き": `<path d="M6 3.5h9l4 4V13M6 3.5v17h6M9 9h6M9 13h4M14.5 20.5l.6-2.8 5-5 2.2 2.2-5 5z"/>`,
  "頭髪": `<path d="M5 20c-1-9 0-16 7-16s8 7 7 16M8 13c3-.5 5-2 6-4.5.5 2 1 3.5 2 4.5M8 12.5V15a4 4 0 0 0 8 0v-2"/>`,
  "服装・身だしなみ": `<path d="M8.5 4 4 6.5 2.5 12l3.5 1v7.5h12V13l3.5-1L20 6.5 15.5 4 12 8zM12 8v12"/>`,
  "生活": `<path d="M7.5 2.5h9v19h-9zM10.5 18.5h3"/>`,
  "学校": `<path d="M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5L21 11v9zM10.5 20v-4h3v4"/>`,
  "生徒・教員": `<path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5.5a3 3 0 0 1 0 5.5M17.5 14c2 .6 3.5 2.8 3.5 6"/>`,
  "入試": `<path d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h3"/>`,
  "進路・部活動": `<path d="M2.5 9 12 4.5 21.5 9 12 13.5zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v6"/>`
};
// 項目の種類：校則と、学校のデータ（生徒数・入試など）。分析の画面では、どちらか一方の帯を出す
const ANA_FAMILIES = [
  { id: "", label: "校則", items: () => RULE_ITEMS },
  { id: "data", label: "学校のデータ", items: () => DATA_ITEMS }
];

function anaFamily(state) {
  return ANA_FAMILIES.find((family) => family.id === state.fam) || ANA_FAMILIES[0];
}

let anaBox = null; // いま地図に映っている範囲。次に描くとき、ここから動かす
let anaRaf = 0;

function anaCity(code) {
  return GEO_CITIES.find((row) => row[0] === code);
}

function anaSchoolsIn(code) {
  return SCHOOLS.filter((row) => row.city === code);
}

function parseAnalysis(parts) {
  const state = { view: "analysis", pref: false, city: "", schoolId: "", fam: "", group: "", on: null };
  const places = parts.filter((part) => !part.includes("="));
  if (places[0] === String(ANA_PREF)) {
    state.pref = true;
    if (places[1] && anaCity(places[1]) && anaSchoolsIn(places[1]).length) {
      state.city = places[1];
      const row = schoolById(places[2]);
      if (row && row.city === state.city) state.schoolId = row.id;
    }
  }
  parts.forEach((part) => {
    if (part === "f=data") state.fam = "data";
    if (part.startsWith("g=") && ITEMS.some((item) => item.group === part.slice(2))) state.group = part.slice(2);
    if (part.startsWith("on=")) {
      const [itemId, value] = part.slice(3).split(",");
      const item = itemById(itemId);
      if (item && item.values.includes(value)) state.on = { itemId, value };
    }
  });
  // ジャンルは、選んでいる種類の中のものだけ残す
  if (state.group && !anaFamily(state).items().some((item) => item.group === state.group)) state.group = "";
  return state;
}

function anaPath(state, change) {
  const next = { ...state, ...change };
  const parts = ["analysis"];
  if (next.pref) parts.push(ANA_PREF);
  if (next.pref && next.city) parts.push(next.city);
  if (next.pref && next.city && next.schoolId) parts.push(next.schoolId);
  if (next.fam) parts.push("f=" + next.fam);
  if (next.group) parts.push("g=" + encodeURIComponent(next.group));
  if (next.on) parts.push("on=" + next.on.itemId + "," + encodeURIComponent(next.on.value));
  return parts.join("/");
}

// 範囲の段：全国 / 千葉県 / 市区町村 / 学校。選んだ項目と値は、段を移っても残す
function anaLevels(state) {
  const levels = [{ kind: `1 / ${GEO_PREFS.length}都道府県`, name: "全国", path: anaPath(state, { pref: false, city: "", schoolId: "" }) }];
  if (state.pref) levels.push({ kind: "都道府県", name: "千葉県", path: anaPath(state, { city: "", schoolId: "" }) });
  if (state.city) levels.push({ kind: "市区町村", name: anaCity(state.city)[1], path: anaPath(state, { schoolId: "" }) });
  if (state.schoolId) levels.push({ kind: "学校", name: schoolById(state.schoolId).name, path: anaPath(state) });
  return levels;
}

function trailAnalysis(state) {
  return trailHome().concat(anaLevels(state).map((level, index) => ({ label: index ? level.name : "分析", path: level.path })));
}

// 学校の画面のパンくず。市区町村を押すと、その学校を選んだままの地図へ戻る
function trailAnalysisBack(path) {
  const state = parseAnalysis(path.split("/").slice(1).map(decodeURIComponent));
  const trail = trailAnalysis({ ...state, schoolId: "" });
  trail[trail.length - 1].path = path;
  return trail;
}

function anaMatch(row, on) {
  return Boolean(on) && row.values[on.itemId] === on.value;
}

function anaTargetBox(state) {
  const pad = (box, rate) => {
    const dx = (box[2] - box[0]) * rate;
    const dy = (box[3] - box[1]) * rate;
    return [box[0] - dx, box[1] - dy, box[2] + dx, box[3] + dy];
  };
  if (state.city) return pad(anaCity(state.city)[3], 0.16);
  if (state.pref) return pad(GEO_PREFS[ANA_PREF - 1][3], 0.05);
  return ANA_JAPAN_BOX;
}

// 地図の枠の縦横比に合わせて、範囲を広げる
function anaFit(box, width, height) {
  let w = box[2] - box[0];
  let h = box[3] - box[1];
  if (w / h < width / height) w = h * (width / height);
  else h = w * (height / width);
  return [(box[0] + box[2] - w) / 2, (box[1] + box[3] - h) / 2, w, h];
}

function anaIcon(body) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}

const ANA_SCHOOL_SHAPE = `<path d="M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5L21 11v9zM10.5 20v-4h3v4"/>`;

function anaMapShapes(state) {
  const prefs = GEO_PREFS.map(([code, name, d]) => {
    const here = code === ANA_PREF;
    if (here && state.pref) return "";
    return `<path class="geo-pref${here ? " is-live" : ""}" d="${d}"${here ? ` data-ana-shape="pref"` : ""} data-tip="${esc(here ? `千葉県　${SCHOOLS.length}校` : `${name}　まだデータがありません`)}"></path>`;
  }).join("");
  const cities = state.pref ? GEO_CITIES.map(([code, name, d]) => {
    const rows = anaSchoolsIn(code);
    if (!rows.length) return `<path class="geo-city" d="${d}" data-tip="${esc(name)}　県立高校（全日制）なし"></path>`;
    const hit = rows.filter((row) => anaMatch(row, state.on)).length;
    const tone = state.on ? Math.round(14 + (hit / rows.length) * 76) : 34;
    const tip = state.on ? `${name}　${state.on.value} ${hit} / ${rows.length}校` : `${name}　${rows.length}校`;
    const cls = state.city === code ? " is-here" : state.city ? " is-near" : "";
    return `<path class="geo-city is-live${cls}" style="--fill:${tone}%" d="${d}" data-ana-shape="${code}" data-tip="${esc(tip)}"></path>`;
  }).join("") : "";
  // 選んでいる市の輪郭が隣の面に隠れないよう、最後に線だけを重ねる
  const ring = state.city ? `<path class="geo-ring" d="${anaCity(state.city)[2]}"></path>` : "";
  return `<g>${prefs}</g><g id="geo-cities">${cities}</g>${ring}`;
}

// 地図の上のボタン。位置は、描いたあとに placeAnaMarks で決める
function anaMarks(state) {
  if (!state.pref) {
    const [, , , box] = GEO_PREFS[ANA_PREF - 1];
    return `
      <button type="button" class="map-call" data-x="${box[2] - 250}" data-y="${box[1] + 500}" data-ana-go="${esc(anaPath(state, { pref: true }))}">
        <span class="map-call-dot" aria-hidden="true"></span>
        <span class="map-call-text">千葉県<b>${SCHOOLS.length}校</b></span>
      </button>`;
  }
  const dots = GEO_CITIES.filter(([code]) => code !== state.city && anaSchoolsIn(code).length).map(([code, name, , , center]) => {
    const rows = anaSchoolsIn(code);
    const hit = rows.filter((row) => anaMatch(row, state.on)).length;
    const label = state.on ? `${name}を開く。${state.on.value} ${hit} / ${rows.length}校` : `${name}を開く。${rows.length}校`;
    return `
      <button type="button" class="map-dot${state.on && !hit ? " is-zero" : ""}" data-code="${code}" data-x="${center[0]}" data-y="${center[1]}" data-ana-go="${esc(anaPath(state, { city: code, schoolId: "" }))}" aria-label="${esc(label)}">
        <span class="map-dot-n">${state.on ? `${hit}<small>/${rows.length}</small>` : rows.length}</span><span class="map-dot-name">${esc(name)}</span>
      </button>`;
  }).join("");
  if (!state.city) return dots;
  const pins = anaSchoolsIn(state.city).map((row) => {
    const on = row.id === state.schoolId;
    const hit = anaMatch(row, state.on);
    const note = state.on ? `${itemById(state.on.itemId).label}は${row.values[state.on.itemId]}` : "";
    return `
      <button type="button" class="map-pin${state.on ? (hit ? " is-hit" : " is-miss") : ""}" data-x="${row.x}" data-y="${row.y}" data-ana-go="${esc(anaPath(state, { schoolId: on ? "" : row.id }))}" aria-pressed="${on ? "true" : "false"}" aria-label="${esc(row.name)}${note ? `。${esc(note)}` : ""}">
        <span class="map-pin-icon">${anaIcon(ANA_SCHOOL_SHAPE)}</span>
        <span class="map-pin-name">${esc(shortName(row))}${state.on ? `<small>${esc(row.values[state.on.itemId])}</small>` : ""}</span>
      </button>`;
  }).join("");
  return dots + pins;
}

// 1つ上の段へ戻るボタン。上の段の小さな地図に、今いる場所を塗って見せる
function anaUp(state) {
  const levels = anaLevels(state);
  if (levels.length < 2) return "";
  const up = levels[levels.length - 2];
  const box = state.schoolId ? anaTargetBox(state) : state.city ? anaTargetBox({ pref: true }) : ANA_JAPAN_BOX;
  const base = state.schoolId ? [anaCity(state.city)] : state.city ? GEO_CITIES : GEO_PREFS;
  const here = state.schoolId ? null : state.city ? anaCity(state.city) : GEO_PREFS[ANA_PREF - 1];
  return `
    <button type="button" class="map-up" data-ana-go="${esc(up.path)}" aria-label="${esc(up.name)}に戻る">
      <svg class="map-mini" viewBox="${box[0]} ${box[1]} ${box[2] - box[0]} ${box[3] - box[1]}" aria-hidden="true">
        <path class="mini-base" d="${base.map((row) => row[2]).join("")}"></path>
        ${here ? `<path class="mini-here" d="${here[2]}"></path>` : ""}
      </svg>
      <span><span aria-hidden="true">← </span>${esc(up.name)}</span>
    </button>`;
}

function anaLegend(state) {
  if (!state.on) return `<p class="map-key">グラフの色を押すと、地図に広がりが出ます</p>`;
  const item = itemById(state.on.itemId);
  return `
    <div class="map-key is-on">
      <button type="button" class="find-pick" data-ana-go="${esc(anaPath(state, { on: null }))}" aria-label="${esc(item.label)} ${esc(state.on.value)}を地図から外す">${esc(item.label)}：${esc(state.on.value)}<span aria-hidden="true"> ×</span></button>
      ${state.pref && !state.city ? `<span class="map-ramp"><span>0%</span><i aria-hidden="true"></i><span>100%</span></span>` : ""}
    </div>`;
}

function anaScope(state, rows) {
  const levels = anaLevels(state);
  const level = levels[levels.length - 1];
  const school = state.schoolId ? schoolById(state.schoolId) : null;
  const hit = rows.filter((row) => anaMatch(row, state.on)).length;
  const count = state.on
    ? `<b>${hit}</b> / ${rows.length}校が「${esc(state.on.value)}」`
    : `<b>${rows.length}</b>校${state.city ? ` / 県内${SCHOOLS.length}校` : ""}`;
  const units = SCHOOLS.slice().sort((a, b) => a.city.localeCompare(b.city)).map((row) => {
    const inside = rows.includes(row);
    const cls = !inside ? "is-out" : state.on && !anaMatch(row, state.on) ? "is-off" : "is-in";
    return `<i class="${cls}">${anaIcon(ANA_SCHOOL_SHAPE)}</i>`;
  }).join("");
  return `
    <section class="card scope" aria-labelledby="scope-h">
      <div class="scope-name">
        <p class="eyebrow">${level.kind}</p>
        <h2 id="scope-h">${esc(level.name)}</h2>
      </div>
      ${school ? `
        <p class="scope-doc">${esc(anaCity(school.city)[1])}・${esc(school.docTitle)}<br>改訂日 ${esc(revisedText(school))}</p>
        <div class="row scope-act">
          <button type="button" class="btn btn-small" data-open-school="${esc(school.id)}">学校を開く</button>
          ${compareButton(school, " btn-small")}
        </div>
      ` : `
        <div class="scope-units">
          <p class="scope-count">${count}</p>
          <p class="units" aria-hidden="true">${units}</p>
        </div>
      `}
    </section>`;
}

function anaGroups(state) {
  const fams = ANA_FAMILIES.map((family) => `
    <button type="button" class="fam-btn" data-ana-fam="${family.id}" aria-pressed="${state.fam === family.id ? "true" : "false"}">${esc(family.label)}<span>${family.items().length}項目</span></button>`).join("");
  return `
    <div class="fam-switch" role="group" aria-label="項目の種類">${fams}</div>
    <div class="genre" role="group" aria-label="ジャンル">
      ${["すべて"].concat(findGroups(anaFamily(state).items()).map((group) => group.name)).map((name) => {
        const value = name === "すべて" ? "" : name;
        return `<button type="button" class="genre-btn" data-ana-group="${esc(value)}" aria-pressed="${state.group === value ? "true" : "false"}">${anaIcon(ANA_GROUP_ICONS[name])}<span>${esc(name)}</span></button>`;
      }).join("")}
    </div>`;
}

// 帯グラフ。色は分布の画面と同じ順に付け、値の名前・割合・校数を文字でも出す
function anaItem(item, state, rows) {
  const school = state.schoolId ? schoolById(state.schoolId) : null;
  const mine = school ? school.values[item.id] : "";
  // 学校の段の印：校則は値のチップ、学校のデータは実際の数値
  const mark = !school ? "" : item.data ? `<span class="ana-mine">${eduShort(item.data, school)}</span>` : toneChip(mine);
  const parts = (list) => item.values.map((value, index) => ({
    value,
    tone: segTone(value, index, item),
    count: list.filter((row) => row.values[item.id] === value).length
  })).filter((part) => part.count > 0);
  const picked = (value) => Boolean(state.on) && state.on.itemId === item.id && state.on.value === value;
  const anyPicked = Boolean(state.on) && state.on.itemId === item.id;
  // 学校の段では県全体の帯を出し、その学校の値のところだけを濃く残す
  const total = rows.length;
  const main = parts(rows);
  const button = (part, kind, cls, body) => `
    <button type="button" class="${cls}" ${kind === "seg" ? `style="flex:${part.count} ${part.count} 0" tabindex="-1" aria-hidden="true"` : ""} data-ana-on="${item.id},${esc(part.value)}" data-ana-part="${kind}" title="${esc(part.value)} ${pct(part.count, total)}%（${part.count} / ${total}校）" aria-pressed="${picked(part.value) ? "true" : "false"}">${body}</button>`;
  const dim = (part) => (anyPicked ? !picked(part.value) : school && part.value !== mine);
  const bar = main.map((part) => button(part, "seg", `ana-seg ${part.tone}${dim(part) ? " is-dim" : ""}`,
    part.count / total >= 0.2 ? `<span>${esc(part.value)}</span>` : "")).join("");
  const keys = main.map((part) => button(part, "key", `ana-key ${part.tone}`,
    `<i class="swatch" aria-hidden="true"></i>${esc(part.value)} <b>${pct(part.count, total)}%</b><span>（${part.count}校）</span>`)).join("");
  const all = parts(SCHOOLS);
  const ref = state.city && !school ? `
    <div class="ana-ref" role="img" aria-label="県内：${all.map((part) => `${esc(part.value)} ${pct(part.count, SCHOOLS.length)}%`).join("、")}">
      <span aria-hidden="true">県内</span>
      <span class="ana-ref-bar" aria-hidden="true">${all.map((part) => `<i class="${part.tone}" style="flex:${part.count} ${part.count} 0" title="県内 ${esc(part.value)} ${pct(part.count, SCHOOLS.length)}%"></i>`).join("")}</span>
    </div>` : "";
  return `
    <div class="ana-item${anyPicked ? " is-on" : ""}">
      <div class="ana-h">
        <h3><button type="button" class="t-link" data-item="${esc(item.id)}">${esc(item.label)}<span aria-hidden="true"> ›</span></button></h3>
        ${mark}
      </div>
      ${school ? `<p class="ana-of">県内${total}校の中で</p>` : ""}
      <div class="ana-bar">${bar}</div>
      ${ref}
      <div class="ana-keys" role="group" aria-label="${esc(item.label)}の値">${keys}</div>
      ${anyPicked ? `<button type="button" class="ana-tomap" data-jump="ana-map">地図で見る ↑</button>` : ""}
    </div>`;
}

function renderAnalysis(state) {
  const rows = state.city ? anaSchoolsIn(state.city) : SCHOOLS;
  const barRows = state.schoolId ? SCHOOLS : rows;
  const family = anaFamily(state);
  const groups = findGroups(family.items()).filter((group) => !state.group || group.name === state.group);
  const levels = anaLevels(state);
  return `
    ${crumbs(trailAnalysis(state))}
    ${pageHead(`${SCHOOLS.length}校・校則${RULE_ITEMS.length}項目・学校のデータ${DATA_ITEMS.length}項目`, "分析", "")}
    <div class="dash">
      <section class="card dash-map jump-target" id="ana-map" aria-label="地図：${esc(levels[levels.length - 1].name)}">
        <div class="map-stage" data-level="${levels.length}">
          <svg class="map-svg" aria-hidden="true">${anaMapShapes(state)}</svg>
          <div class="map-marks${state.city && anaSchoolsIn(state.city).length > 4 ? " is-dense" : ""}">${anaMarks(state)}</div>
          ${anaUp(state)}
          <p class="map-tip" hidden></p>
        </div>
        ${anaLegend(state)}
      </section>
      <div class="dash-main">
        ${anaScope(state, state.schoolId ? [schoolById(state.schoolId)] : rows)}
        ${anaGroups(state)}
        ${groups.map((group, index) => `
          <section class="card ana" aria-labelledby="a-${index}">
            <h2 id="a-${index}">${esc(group.name)} <span class="h-count">${group.items.length}</span></h2>
            <div class="ana-grid">${group.items.map((item) => anaItem(item, state, barRows)).join("")}</div>
          </section>
        `).join("")}
      </div>
    </div>
  `;
}

function showAnaBox(stage, view) {
  stage.querySelector(".map-svg").setAttribute("viewBox", view.map((n) => n.toFixed(1)).join(" "));
  anaBox = view;
}

// 近すぎる丸・ピンを、どれも押せるように少しずつ離す（地図の上の位置は、実際の所在地から少しずれることがある）
function spreadMarks(rows) {
  const gap = rows.length ? rows[0].mark.offsetWidth + 1 : 0;
  for (let turn = 0; turn < 80; turn += 1) {
    let moved = false;
    rows.forEach((a, index) => rows.slice(index + 1).forEach((b) => {
      const dx = b.x - a.x || 0.1;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= gap) return;
      const push = (gap - d) / 2 + 0.1;
      a.x -= (dx / d) * push;
      a.y -= (dy / d) * push;
      b.x += (dx / d) * push;
      b.y += (dy / d) * push;
      moved = true;
    }));
    if (!moved) return;
  }
}

// 名前どうしや丸・ピンが重ならない側に名前を書く。どちらにも書けない名前は隠し、マウスを重ねるか押したときに出す
function placeAnaMarks(stage, view) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const all = [...stage.querySelectorAll("[data-x]")].map((mark) => {
    const x = ((Number(mark.dataset.x) - view[0]) / view[2]) * width;
    const y = ((Number(mark.dataset.y) - view[1]) / view[3]) * height;
    mark.hidden = x < width * 0.04 || x > width * 0.96 || y < height * 0.04 || y > height * 0.96;
    return { mark, x, y };
  });
  ["map-pin", "map-dot"].forEach((cls) => spreadMarks(all.filter((row) => !row.mark.hidden && row.mark.classList.contains(cls))));
  all.forEach(({ mark, x, y }) => {
    mark.style.left = x + "px";
    mark.style.top = y + "px";
  });
  const marks = all.filter((row) => !row.mark.hidden && !row.mark.classList.contains("map-call"));
  const taken = marks.map(({ mark, x, y }) => {
    const r = mark.offsetWidth / 2;
    return { mark, box: [x - r, y - r, x + r, y + r] };
  });
  const up = stage.querySelector(".map-up");
  if (up) taken.push({ mark: up, box: [up.offsetLeft, up.offsetTop, up.offsetLeft + up.offsetWidth, up.offsetTop + up.offsetHeight] });
  const free = (mark, box) => box[0] >= 2 && box[2] <= width - 2 && box[1] >= 2 && box[3] <= height - 2
    && taken.every((other) => other.mark === mark
      || box[2] <= other.box[0] || box[0] >= other.box[2] || box[3] <= other.box[1] || box[1] >= other.box[3]);
  // 選んだ学校、学校のピン、市の丸の順に場所を取る
  const order = ({ mark }) => (mark.getAttribute("aria-pressed") === "true" ? 0 : mark.classList.contains("map-pin") ? 1 : 2);
  marks.sort((a, b) => order(a) - order(b)).forEach(({ mark, x, y }) => {
    const dot = mark.classList.contains("map-dot");
    const name = mark.querySelector(dot ? ".map-dot-name" : ".map-pin-name");
    const r = mark.offsetWidth / 2;
    const w = name.offsetWidth;
    const h = name.offsetHeight;
    const gap = order({ mark }) === 0 ? 8 : 4;
    const sides = dot
      ? [["", [x + r + 3, y - h / 2, x + r + 3 + w, y + h / 2]], ["is-left", [x - r - 3 - w, y - h / 2, x - r - 3, y + h / 2]]]
      : [["", [x - w / 2, y + r + gap, x + w / 2, y + r + gap + h]], ["is-above", [x - w / 2, y - r - gap - h, x + w / 2, y - r - gap]]];
    if (dot && ANA_LABEL_LEFT.includes(mark.dataset.code)) sides.reverse();
    const side = sides.find(([, box]) => free(mark, box));
    const inside = sides.find(([, box]) => box[0] >= 2 && box[2] <= width - 2 && box[3] <= height - 2) || sides[0];
    const cls = (side || inside)[0];
    mark.classList.toggle("is-left", cls === "is-left");
    mark.classList.toggle("is-above", cls === "is-above");
    mark.classList.toggle("is-crowded", !side);
    if (side) taken.push({ mark: name, box: side[1] });
  });
}

function drawAnaMap(state, animate) {
  const stage = document.querySelector(".map-stage");
  if (!stage || !stage.clientWidth) return;
  cancelAnimationFrame(anaRaf);
  const to = anaFit(anaTargetBox(state), stage.clientWidth, stage.clientHeight);
  placeAnaMarks(stage, to);
  const from = anaBox;
  const still = !from || from.every((n, index) => Math.abs(n - to[index]) < 1);
  if (!animate || still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stage.classList.remove("is-moving");
    showAnaBox(stage, to);
    return;
  }
  stage.classList.add("is-moving");
  showAnaBox(stage, from);
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / 650));
    const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    // 大きさは比で動かし、中心は大きさの変わり方に合わせる（寄る先がぶれない）
    const w = from[2] * (to[2] / from[2]) ** e;
    const h = from[3] * (to[3] / from[3]) ** e;
    const k = Math.abs(to[2] - from[2]) > 1 ? (w - from[2]) / (to[2] - from[2]) : e;
    const cx = from[0] + from[2] / 2 + (to[0] + to[2] / 2 - from[0] - from[2] / 2) * k;
    const cy = from[1] + from[3] / 2 + (to[1] + to[3] / 2 - from[1] - from[3] / 2) * k;
    showAnaBox(stage, t === 1 ? to : [cx - w / 2, cy - h / 2, w, h]);
    if (t < 1) anaRaf = requestAnimationFrame(step);
    else stage.classList.remove("is-moving");
  };
  anaRaf = requestAnimationFrame(step);
}

function bindAnalysis(state) {
  const stage = document.querySelector(".map-stage");
  const tip = stage.querySelector(".map-tip");
  if (lastKey !== "analysis") anaBox = null;
  drawAnaMap(state, true);
  const move = (path) => {
    const next = parseAnalysis(path.split("/").slice(1).map(decodeURIComponent));
    const levels = anaLevels(next);
    const samePlace = next.pref === state.pref && next.city === state.city && next.schoolId === state.schoolId;
    if (!samePlace) announce(`${levels[levels.length - 1].name}を表示しました`);
    go(path, { replace: samePlace });
    // 場所を移って押したボタンがなくなったときは、地図へフォーカスを戻す
    if (!samePlace) {
      setTimeout(() => {
        if (document.activeElement !== document.body) return;
        const target = document.querySelector(".map-pin[aria-pressed='true'], .map-up, .map-call");
        if (target) target.focus({ preventScroll: true });
      }, 60);
    }
  };
  document.querySelectorAll("[data-ana-go]").forEach((button) => {
    button.addEventListener("click", () => move(button.dataset.anaGo));
  });
  stage.querySelectorAll("[data-ana-shape]").forEach((shape) => {
    shape.addEventListener("click", () => {
      const code = shape.dataset.anaShape;
      if (code === "pref") move(anaPath(state, { pref: true }));
      else if (code !== state.city) move(anaPath(state, { city: code, schoolId: "" }));
    });
  });
  document.querySelectorAll("[data-ana-on]").forEach((button) => {
    button.addEventListener("click", () => {
      const [itemId, value] = button.dataset.anaOn.split(",");
      const same = state.on && state.on.itemId === itemId && state.on.value === value;
      announce(same ? "地図の色分けを外しました" : `${itemById(itemId).label}が「${value}」の学校を地図に示しました`);
      go(anaPath(state, { on: same ? null : { itemId, value } }), { replace: true });
    });
  });
  document.querySelectorAll("[data-ana-fam]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.anaFam === state.fam) return;
      announce(`${button.textContent.trim()}の帯を表示しました`);
      go(anaPath(state, { fam: button.dataset.anaFam, group: "" }), { replace: true });
    });
  });
  document.querySelectorAll("[data-ana-group]").forEach((button) => {
    button.addEventListener("click", () => go(anaPath(state, { group: button.dataset.anaGroup }), { replace: true }));
  });
  stage.addEventListener("pointermove", (event) => {
    const shape = event.pointerType === "mouse" ? event.target.closest("[data-tip]") : null;
    tip.hidden = !shape;
    if (!shape) return;
    tip.textContent = shape.dataset.tip;
    const box = stage.getBoundingClientRect();
    const x = event.clientX - box.left;
    tip.style.left = Math.min(Math.max(x, tip.offsetWidth / 2 + 4), box.width - tip.offsetWidth / 2 - 4) + "px";
    tip.style.top = Math.max(event.clientY - box.top - 14, tip.offsetHeight + 4) + "px";
  });
  stage.addEventListener("pointerleave", () => { tip.hidden = true; });
}

window.addEventListener("resize", () => {
  const state = parseHash();
  if (state.view === "analysis") drawAnaMap(state, false);
});
