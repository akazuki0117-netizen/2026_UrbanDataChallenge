/* 分析の画面：左の地図で 全国 → 都道府県 →（北海道は振興局 →）市区町村 → 学校 と入っていき、右の帯グラフがその範囲に変わる。
 * 帯の色の部分を押すと、その値の学校がどこにあるかを地図の濃淡で示す。
 * 項目の種類は3つ。校則は千葉県立高校と、全国の作業表で値が入った公立高校（千葉以外は AI の下書き・人の確認前）、
 * 学校のデータは千葉県立・北海道立高校、全国の台帳は全国のすべての高校。
 * どの都道府県も、市区町村 → 学校まで入れる。学校の画面（校則）があるのは、校則のある学校だけ。
 * script.js より先に読み込む（中の関数は、画面を描くときに script.js の定義を使う）。 */

const ANA_CHIBA = 12;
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
  "進路・部活動": `<path d="M2.5 9 12 4.5 21.5 9 12 13.5zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v6"/>`,
  "学校の種類": `<path d="M3 20h18M5 20V9l7-4.5L19 9v11M9 20v-5h6v5M10 10.5h4"/>`
};

// 全国の台帳（national.js）。校則・学校のデータが無い都道府県も、学校の数と種類はここで見られる
const LEDGER_ITEMS = [
  {
    id: "est",
    group: "学校の種類",
    label: "設置者",
    values: ["国立", "公立", "私立"],
    hint: "公立は、都道府県立と市町村立などです。",
    ledger: true
  },
  {
    id: "branch",
    group: "学校の種類",
    label: "本校・分校",
    values: ["本校", "分校"],
    hint: "文部科学省の学校コードでの分け方です。",
    ledger: true
  }
];
const LEDGER_ROWS = LEDGER.map(([code, pref, city, x, y, est, branch, name]) => ({ id: "n" + code, code, pref, city, x, y, name, values: { est, branch } }));
const LEDGER_BY_CODE = new Map(LEDGER_ROWS.map((row) => [row.code, row]));

// 北海道立高校の学校のデータ。校則はまだ無いので、学校のデータの項目だけ値を持つ（学校の画面は無い）
const HOKKAIDO_ROWS = HOKKAIDO_DATA.map((row) => {
  const values = {};
  DATA_ITEMS.forEach((item) => { values[item.id] = eduBin(item.data, row); });
  return { ...row, values };
});

// 項目の種類。分析の画面では、どれか1つの帯を出す。rows はその種類の値を持つ学校
const ANA_FAMILIES = [
  { id: "", label: "校則", items: () => RULE_ITEMS, rows: () => SCHOOLS, covers: "校則は、千葉県立高校（全日制）の値と、千葉以外の公立高校（全日制）の AI の下書き（人の確認前）です。" },
  { id: "data", label: "学校のデータ", items: () => DATA_ITEMS, rows: () => anaDataRows(), covers: "学校のデータは、千葉県立高校と北海道立高校（全日制）です。県によって時点と数え方が違います。" },
  { id: "ledger", label: "全国の台帳", items: () => LEDGER_ITEMS, rows: () => LEDGER_ROWS, covers: `全国の高校（文部科学省 学校コード、${LEDGER_DATE}時点）です。この種類だけ私立・国立も含みます（校則と学校のデータは公立高校だけ）。` }
];

let anaDataCache = null;
// 学校のデータを持つ学校：千葉県立高校と北海道立高校。北海道で校則もある学校は、校則の行（SCHOOLS）を使う
function anaDataRows() {
  if (!anaDataCache) {
    const hokkaido = new Set(HOKKAIDO_ROWS.map((row) => row.code));
    const own = SCHOOLS.filter((row) => row.pref === ANA_CHIBA || hokkaido.has(row.code));
    const ownCodes = new Set(own.map((row) => row.code));
    anaDataCache = own.concat(HOKKAIDO_ROWS.filter((row) => !ownCodes.has(row.code)));
  }
  return anaDataCache;
}

function anaFamily(state) {
  return ANA_FAMILIES.find((family) => family.id === state.fam) || ANA_FAMILIES[0];
}

function anaItemById(id) {
  return itemById(id) || LEDGER_ITEMS.find((item) => item.id === id);
}

let anaBox = null; // いま地図に映っている範囲。次に描くとき、ここから動かす
let anaRaf = 0;

function anaPrefName(code) {
  return GEO_PREFS[code - 1][1];
}

const ANA_CITY_BY_CODE = new Map(GEO_CITIES.map((row) => [row[0], row]));
function anaCity(code) {
  return ANA_CITY_BY_CODE.get(code);
}

function anaPrefCities(pref) {
  const head = String(pref).padStart(2, "0");
  return GEO_CITIES.filter((row) => row[0].startsWith(head));
}

// 都道府県と市区町村のあいだの段（北海道の振興局）。1行 = [id, 都道府県, 名前, 短い名前, 形, 範囲, 中心, 市区町村コード]
const ANA_AREA_BY_ID = new Map(GEO_AREAS.map((row) => [row[0], row]));
const ANA_AREA_BY_CITY = new Map(GEO_AREAS.flatMap((row) => row[7].map((code) => [code, row])));
function anaArea(id) {
  return ANA_AREA_BY_ID.get(id);
}
function anaPrefAreas(pref) {
  return GEO_AREAS.filter((row) => row[1] === pref);
}
function anaCityArea(code) {
  return ANA_AREA_BY_CITY.get(code);
}
// 地図に出す市区町村：振興局を選んでいれば、その中だけ
function anaShownCities(state) {
  const cities = anaPrefCities(state.pref);
  return state.area ? cities.filter(([code]) => anaCityArea(code) === anaArea(state.area)) : cities;
}

function anaSchoolsIn(code) {
  return SCHOOLS.filter((row) => row.city === code);
}

// 地図で選べる学校：千葉県立高校、北海道立高校、全国の台帳。id の頭で見分ける（001 / h… / n…）
let anaRowIndex = null;
function anaRowById(id) {
  if (!id) return null;
  if (!anaRowIndex) anaRowIndex = new Map(SCHOOLS.concat(HOKKAIDO_ROWS, LEDGER_ROWS).map((row) => [row.id, row]));
  return anaRowIndex.get(id) || null;
}

// 学校の画面がある学校（校則のある学校）。台帳の行からも、学校コードでたどる
function anaOwnSchool(row) {
  return row ? SCHOOLS.find((other) => other.code === row.code) || null : null;
}

// その種類の学校のうち、都道府県・振興局・市区町村の中にあるもの
function anaRows(family, pref, city, area) {
  const inArea = area ? anaArea(area)[7] : null;
  return family.rows().filter((row) => (!pref || row.pref === pref) && (!city || row.city === city) && (!inArea || inArea.includes(row.city)));
}

// 地図に出す学校。その種類のデータが無い都道府県は、全国の台帳の学校を色なし（plain）で出す
function anaMapRows(family, pref) {
  const rows = anaRows(family, pref, "");
  if (rows.length || !pref) return { rows, plain: false };
  return { rows: LEDGER_ROWS.filter((row) => row.pref === pref), plain: true };
}

function parseAnalysis(parts) {
  const state = { view: "analysis", pref: 0, area: "", city: "", schoolId: "", fam: "", group: "", on: null };
  parts.forEach((part) => {
    if (part.startsWith("f=") && ANA_FAMILIES.some((family) => family.id && family.id === part.slice(2))) state.fam = part.slice(2);
  });
  const family = anaFamily(state);
  const places = parts.filter((part) => !part.includes("="));
  if (/^\d{1,2}$/.test(places[0] || "") && GEO_PREFS[Number(places[0]) - 1]) {
    state.pref = Number(places[0]);
    const code = places[1];
    const head = String(state.pref).padStart(2, "0");
    const area = anaArea(code);
    if (area && area[1] === state.pref) {
      state.area = code;
    } else if (code && code.startsWith(head) && anaCity(code) && LEDGER_ROWS.some((row) => row.city === code)) {
      // 市区町村のパスに振興局は書かない（市区町村から決まる）
      state.city = code;
      state.area = anaCityArea(code) ? anaCityArea(code)[0] : "";
      const row = anaRowById(places[2]);
      if (row && row.city === state.city) state.schoolId = row.id;
    }
  }
  parts.forEach((part) => {
    if (part.startsWith("g=")) state.group = part.slice(2);
    if (part.startsWith("on=")) {
      const [itemId, value] = part.slice(3).split(",");
      const item = family.items().find((row) => row.id === itemId);
      if (item && anaValues(item, family.rows()).includes(value)) state.on = { itemId, value };
    }
  });
  if (state.group && !anaShownItems(state).some((item) => item.group === state.group)) state.group = "";
  return state;
}

function anaPath(state, change) {
  const next = { ...state, ...change };
  const parts = ["analysis"];
  if (next.pref) parts.push(next.pref);
  if (next.pref && next.city) parts.push(next.city);
  else if (next.pref && next.area) parts.push(next.area);
  if (next.pref && next.city && next.schoolId) parts.push(next.schoolId);
  if (next.fam) parts.push("f=" + next.fam);
  if (next.group) parts.push("g=" + encodeURIComponent(next.group));
  if (next.on) parts.push("on=" + next.on.itemId + "," + encodeURIComponent(next.on.value));
  return parts.join("/");
}

// 範囲の段：全国 / 都道府県 /（振興局）/ 市区町村 / 学校。選んだ項目と値は、段を移っても残す
function anaLevels(state) {
  const family = anaFamily(state);
  const prefs = new Set(family.rows().map((row) => row.pref)).size;
  const levels = [{ kind: `${family.label}　${prefs} / ${GEO_PREFS.length}都道府県`, name: "全国", path: anaPath(state, { pref: 0, area: "", city: "", schoolId: "" }) }];
  if (state.pref) levels.push({ kind: "都道府県", name: anaPrefName(state.pref), path: anaPath(state, { area: "", city: "", schoolId: "" }) });
  if (state.area) levels.push({ kind: "振興局", name: anaArea(state.area)[2], path: anaPath(state, { city: "", schoolId: "" }) });
  if (state.city) levels.push({ kind: "市区町村", name: anaCity(state.city)[1], path: anaPath(state, { schoolId: "" }) });
  if (state.schoolId) levels.push({ kind: "学校", name: anaRowById(state.schoolId).name, path: anaPath(state) });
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

// 帯に出す値。項目の値に無い値（北海道の学区など）は、データなし の前に足す
function anaValues(item, rows) {
  const extra = [...new Set(rows.map((row) => row.values[item.id]).filter((value) => value !== undefined && !item.values.includes(value)))]
    .sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
  if (!extra.length) return item.values;
  const tail = item.values.filter((value) => !isKnown(value));
  return item.values.filter(isKnown).concat(extra, tail);
}

function anaTargetBox(state) {
  const pad = (box, rate) => {
    const dx = (box[2] - box[0]) * rate;
    const dy = (box[3] - box[1]) * rate;
    return [box[0] - dx, box[1] - dy, box[2] + dx, box[3] + dy];
  };
  if (state.city) return pad(anaCity(state.city)[3], 0.16);
  if (state.area) return pad(anaArea(state.area)[5], 0.06);
  if (state.pref) return pad(GEO_PREFS[state.pref - 1][3], 0.05);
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

function anaTone(rows, on) {
  if (!on) return 34;
  return Math.round(14 + (rows.filter((row) => anaMatch(row, on)).length / rows.length) * 76);
}

function anaTip(name, rows, on) {
  if (!on) return `${name}　${rows.length}校`;
  return `${name}　${on.value} ${rows.filter((row) => anaMatch(row, on)).length} / ${rows.length}校`;
}

// 市区町村ごとに学校を分ける
function anaByCity(rows) {
  const map = new Map();
  rows.forEach((row) => {
    if (!map.has(row.city)) map.set(row.city, []);
    map.get(row.city).push(row);
  });
  return map;
}

// ピンに書く短い名前（「東京都立」「北海道」「◯◯市立」などを省く）
function anaPinName(row) {
  if (SCHOOLS.includes(row)) return shortName(row);
  return row.name.replace(/^(北海道|東京都|大阪府|京都府|.{2,3}県)立?/, "").replace(/^[^立]{1,6}?[市町村区]立/, "") || row.name;
}

function anaMapShapes(state) {
  const family = anaFamily(state);
  const all = family.rows();
  const prefs = GEO_PREFS.map(([code, name, d]) => {
    if (code === state.pref) return "";
    const rows = all.filter((row) => row.pref === code);
    const ledger = LEDGER_ROWS.filter((row) => row.pref === code).length;
    const tone = !state.pref && rows.length ? ` style="--fill:${state.on ? anaTone(rows, state.on) : 100}%"` : "";
    const tip = rows.length ? anaTip(name, rows, state.on) : `${name}　${family.label}はまだありません（全国の台帳では${ledger}校）`;
    return `<path class="geo-pref ${rows.length ? "is-live" : "is-link"}"${tone} d="${d}" data-ana-shape="p:${code}" data-tip="${esc(tip)}"></path>`;
  }).join("");
  let cities = "";
  const areaList = state.pref ? anaPrefAreas(state.pref) : [];
  if (state.pref) {
    const { rows, plain } = anaMapRows(family, state.pref);
    const byCity = anaByCity(rows);
    // 振興局のある都道府県：振興局を選ぶまでは振興局の形で塗り、選んだあとはほかの振興局を薄く残す
    const areas = areaList.filter((area) => area[0] !== state.area).map(([id, , name, , d, , , codes]) => {
      const list = rows.filter((row) => codes.includes(row.city));
      if (!list.length) return `<path class="geo-city geo-area" d="${d}" data-tip="${esc(name)}　高校なし"></path>`;
      const cls = state.area ? " is-near" : "";
      const tone = plain ? 34 : anaTone(list, state.on);
      const tip = plain ? `${name}　${list.length}校` : anaTip(name, list, state.on);
      return `<path class="geo-city geo-area is-live${cls}" style="--fill:${tone}%" d="${d}" data-ana-shape="a:${id}" data-tip="${esc(tip)}"></path>`;
    }).join("");
    const shown = areaList.length && !state.area
      ? anaPrefCities(state.pref).filter(([code]) => !anaCityArea(code))
      : anaShownCities(state);
    cities = areas + shown.map(([code, name, d]) => {
      const list = byCity.get(code) || [];
      if (!list.length) return `<path class="geo-city" d="${d}" data-tip="${esc(name)}　高校なし"></path>`;
      const cls = state.city === code ? " is-here" : state.city ? " is-near" : "";
      const tone = plain ? 34 : anaTone(list, state.on);
      const tip = plain ? `${name}　${list.length}校` : anaTip(name, list, state.on);
      return `<path class="geo-city is-live${cls}" style="--fill:${tone}%" d="${d}" data-ana-shape="c:${code}" data-tip="${esc(tip)}"></path>`;
    }).join("");
  }
  // 選んでいる市の輪郭が隣の面に隠れないよう、最後に線だけを重ねる
  const ring = state.city ? `<path class="geo-ring" d="${anaCity(state.city)[2]}"></path>`
    : state.area ? `<path class="geo-ring is-area" d="${anaArea(state.area)[4]}"></path>` : "";
  // 沖縄は本来の位置から動かして描いているので、全国の段では点線の枠で囲む
  const ok = GEO_PREFS[46][3];
  const inset = state.pref ? "" : `<rect class="geo-inset" x="${ok[0] - 650}" y="${ok[1] - 550}" width="${ok[2] - ok[0] + 1300}" height="${ok[3] - ok[1] + 1100}" rx="120"></rect>`;
  return `<g>${prefs}</g><g id="geo-cities">${cities}</g>${ring}${inset}`;
}

// 地図の上のボタン。位置は、描いたあとに placeAnaMarks で決める
function anaMarks(state) {
  const family = anaFamily(state);
  if (!state.pref) {
    // データのある都道府県が少ない種類（校則・学校のデータ）は、その都道府県に呼び出しを置く
    const prefs = [...new Set(family.rows().map((row) => row.pref))];
    if (prefs.length > 3) return "";
    return prefs.map((code) => {
      const box = GEO_PREFS[code - 1][3];
      // 千葉県は東の端に、ほかは左寄りに置く（名前が右へ伸びても、地図の枠からはみ出さないように）
      const [x, y] = code === ANA_CHIBA ? [box[2] - 250, box[1] + 500] : [box[0] + (box[2] - box[0]) * 0.3, (box[1] + box[3]) / 2];
      return `
        <button type="button" class="map-call" data-x="${x}" data-y="${y}" data-ana-go="${esc(anaPath(state, { pref: code, area: "" }))}">
          <span class="map-call-dot" aria-hidden="true"></span>
          <span class="map-call-text">${esc(anaPrefName(code))}<b>${anaRows(family, code, "").length}校</b></span>
        </button>`;
    }).join("");
  }
  const { rows, plain } = anaMapRows(family, state.pref);
  const on = plain ? null : state.on;
  const dot = (code, name, short, center, list, path) => {
    const hit = list.filter((row) => anaMatch(row, on)).length;
    const label = on ? `${name}を開く。${on.value} ${hit} / ${list.length}校` : `${name}を開く。${list.length}校`;
    return `
      <button type="button" class="map-dot${on && !hit ? " is-zero" : ""}" data-code="${code}" data-x="${center[0]}" data-y="${center[1]}" data-ana-go="${esc(path)}" aria-label="${esc(label)}">
        <span class="map-dot-n">${on ? `${hit}<small>/${list.length}</small>` : list.length}</span><span class="map-dot-name">${esc(short)}</span>
      </button>`;
  };
  // 振興局を選ぶまでは、振興局ごとの丸だけを出す
  const areaList = anaPrefAreas(state.pref);
  if (areaList.length && !state.area) {
    return areaList.map(([id, , name, short, , , center, codes]) => {
      const list = rows.filter((row) => codes.includes(row.city));
      return list.length ? dot(id, name, short, center, list, anaPath(state, { area: id, city: "", schoolId: "" })) : "";
    }).join("");
  }
  const byCity = anaByCity(rows);
  const dots = anaShownCities(state).filter(([code]) => code !== state.city && byCity.has(code))
    .map(([code, name, , , center]) => dot(code, name, name, center, byCity.get(code), anaPath(state, { city: code, schoolId: "" })))
    .join("");
  if (!state.city) return dots;
  const picked = anaRowById(state.schoolId);
  const pins = (byCity.get(state.city) || []).filter((row) => row.x !== null).map((row) => {
    const here = Boolean(picked) && row.code === picked.code;
    const hit = anaMatch(row, on);
    const value = on ? row.values[on.itemId] : "";
    const note = on ? `${anaItemById(on.itemId).label}は${value}` : "";
    return `
      <button type="button" class="map-pin${on ? (hit ? " is-hit" : " is-miss") : ""}" data-x="${row.x}" data-y="${row.y}" data-ana-go="${esc(anaPath(state, { schoolId: here ? "" : row.id }))}" aria-pressed="${here ? "true" : "false"}" aria-label="${esc(row.name)}${note ? `。${esc(note)}` : ""}">
        <span class="map-pin-icon">${anaIcon(ANA_SCHOOL_SHAPE)}</span>
        <span class="map-pin-name">${esc(anaPinName(row))}${on ? `<small>${esc(value)}</small>` : ""}</span>
      </button>`;
  }).join("");
  return dots + pins;
}

// 1つ上の段へ戻るボタン。上の段の小さな地図に、今いる場所を塗って見せる
function anaUp(state) {
  const levels = anaLevels(state);
  if (levels.length < 2) return "";
  const up = levels[levels.length - 2];
  // 上の段の範囲・下地の形・今いる場所の形（形は [.., .., 形] の3番目）
  let box, base, here;
  if (state.schoolId) [box, base, here] = [anaTargetBox(state), [anaCity(state.city)], null];
  else if (state.city && state.area) [box, base, here] = [anaTargetBox({ pref: state.pref, area: state.area }), anaShownCities(state), anaCity(state.city)];
  else if (state.city) [box, base, here] = [anaTargetBox({ pref: state.pref }), anaPrefCities(state.pref), anaCity(state.city)];
  else if (state.area) [box, base, here] = [anaTargetBox({ pref: state.pref }), anaPrefAreas(state.pref).map((row) => [, , row[4]]), [, , anaArea(state.area)[4]]];
  else [box, base, here] = [ANA_JAPAN_BOX, GEO_PREFS, GEO_PREFS[state.pref - 1]];
  return `
    <button type="button" class="map-up" data-ana-go="${esc(up.path)}" aria-label="${esc(up.name)}に戻る">
      <svg class="map-mini" viewBox="${box[0]} ${box[1]} ${box[2] - box[0]} ${box[3] - box[1]}" aria-hidden="true">
        <path class="mini-base" d="${base.map((row) => row[2]).join("")}"></path>
        ${here ? `<path class="mini-here" d="${here[2]}"></path>` : ""}
      </svg>
      <span><span aria-hidden="true">← </span>${esc(up.name)}</span>
    </button>`;
}

// 地図を押さなくても都道府県へ移れるように、選ぶ欄を置く（キーボードでも選べる）
function anaPrefSelect(state) {
  const family = anaFamily(state);
  const options = GEO_PREFS.map(([code, name]) => {
    const n = anaRows(family, code, "").length;
    return `<option value="${code}"${code === state.pref ? " selected" : ""}>${esc(name)}　${n ? `${n}校` : "—"}</option>`;
  }).join("");
  return `
    <label class="map-pref">
      <span>都道府県</span>
      <select class="input select" data-ana-pref="1" aria-label="都道府県を選ぶ（${esc(family.label)}の学校数）">
        <option value="0"${state.pref ? "" : " selected"}>全国</option>
        ${options}
      </select>
    </label>`;
}

function anaLegend(state) {
  const pick = anaPrefSelect(state);
  if (!state.on) return `<div class="map-key">${pick}<p>グラフの色を押すと、地図に広がりが出ます</p></div>`;
  const item = anaItemById(state.on.itemId);
  return `
    <div class="map-key is-on">
      ${pick}
      <button type="button" class="find-pick" data-ana-go="${esc(anaPath(state, { on: null }))}" aria-label="${esc(item.label)} ${esc(state.on.value)}を地図から外す">${esc(item.label)}：${esc(state.on.value)}<span aria-hidden="true"> ×</span></button>
      ${state.city ? "" : `<span class="map-ramp"><span>0%</span><i aria-hidden="true"></i><span>100%</span></span>`}
    </div>`;
}

function anaScope(state, rows, parent) {
  const base = parent ? parent.rows : rows;
  const family = anaFamily(state);
  const levels = anaLevels(state);
  const level = levels[levels.length - 1];
  const picked = anaRowById(state.schoolId);
  const own = anaOwnSchool(picked);
  const hit = rows.filter((row) => anaMatch(row, state.on)).length;
  const drafts = rows.filter((row) => row.draft).length;
  // その種類のデータが無い範囲は、全国の台帳の学校数を出す
  const ledgerN = anaRows(ANA_FAMILIES.find((family) => family.id === "ledger"), state.pref, state.city, state.area).length;
  const count = !rows.length
    ? `<b>${ledgerN.toLocaleString("ja-JP")}</b>校（全国の台帳）`
    : state.on
      ? `<b>${hit.toLocaleString("ja-JP")}</b> / ${rows.length.toLocaleString("ja-JP")}校が「${esc(state.on.value)}」`
      : `<b>${rows.length.toLocaleString("ja-JP")}</b>校${parent ? ` / ${esc(parent.name)}${base.length}校` : ""}`;
  // 1校ずつの印は、数が多すぎない範囲だけ出す（千葉県立高校の119校ほど）
  const units = !rows.length || base.length > 150 ? "" : base.slice().sort((a, b) => a.city.localeCompare(b.city)).map((row) => {
    const inside = rows.includes(row);
    const cls = !inside ? "is-out" : state.on && !anaMatch(row, state.on) ? "is-off" : "is-in";
    return `<i class="${cls}">${anaIcon(ANA_SCHOOL_SHAPE)}</i>`;
  }).join("");
  let body;
  if (own) {
    body = `
      <p class="scope-doc">${esc(own.prefName)}${esc(own.cityName)}・${esc(own.docTitle)}<br>改訂日 ${esc(revisedText(own))}${own.draft ? "<br>AI の下書き（人の確認前）" : ""}</p>
      <div class="row scope-act">
        <button type="button" class="btn btn-small" data-open-school="${esc(own.id)}">学校を開く</button>
        ${compareButton(own, " btn-small")}
      </div>`;
  } else if (picked) {
    const ledger = LEDGER_BY_CODE.get(picked.code);
    body = `<p class="scope-doc">${esc(anaCity(picked.city)[1])}${ledger ? `・${esc(ledger.values.est)}・${esc(ledger.values.branch)}` : ""}<br>この学校の校則は、まだ集めていません</p>`;
  } else {
    body = `
      <div class="scope-units">
        <p class="scope-count">${count}</p>
        ${drafts ? `<p class="scope-doc">うち${drafts.toLocaleString("ja-JP")}校は AI の下書き（人の確認前）</p>` : ""}
        ${units ? `<p class="units" aria-hidden="true">${units}</p>` : ""}
      </div>`;
  }
  return `
    <section class="card scope" aria-labelledby="scope-h">
      <div class="scope-name">
        <p class="eyebrow">${esc(level.kind)}</p>
        <h2 id="scope-h">${esc(level.name)}</h2>
      </div>
      ${body}
      <p class="scope-note">${esc(family.covers)}</p>
    </section>`;
}

// その範囲に、選んだ種類のデータが無いとき
function anaEmpty(state) {
  const family = anaFamily(state);
  const levels = anaLevels(state);
  const name = levels[levels.length - 1].name;
  const others = ANA_FAMILIES.filter((other) => other !== family)
    .map((other) => ({ other, n: anaRows(other, state.pref, state.city, state.area).length }))
    .filter((row) => row.n);
  return `
    <section class="card ana-empty">
      <p>${esc(name)}の${esc(family.label)}は、まだ集めていません。</p>
      ${others.length ? `<div class="row">${others.map(({ other, n }) => `
        <button type="button" class="btn sub" data-ana-fam="${other.id}">${esc(other.label)}で見る（${n.toLocaleString("ja-JP")}校）</button>`).join("")}</div>` : ""}
    </section>`;
}

// 名前の項目（学区）は都道府県ごとに値が違うので、全国の段では出さない
function anaShownItems(state) {
  return anaFamily(state).items().filter((item) => state.pref || !(item.data && item.data.kind === "text"));
}

function anaGroups(state) {
  const fams = ANA_FAMILIES.map((family) => `
    <button type="button" class="fam-btn" data-ana-fam="${family.id}" aria-pressed="${state.fam === family.id ? "true" : "false"}">${esc(family.label)}<span>${family.items().length}項目</span></button>`).join("");
  const groups = findGroups(anaShownItems(state));
  return `
    <div class="fam-switch" role="group" aria-label="項目の種類">${fams}</div>
    ${groups.length > 1 ? `<div class="genre" role="group" aria-label="ジャンル">
      ${["すべて"].concat(groups.map((group) => group.name)).map((name) => {
        const value = name === "すべて" ? "" : name;
        return `<button type="button" class="genre-btn" data-ana-group="${esc(value)}" aria-pressed="${state.group === value ? "true" : "false"}">${anaIcon(ANA_GROUP_ICONS[name])}<span>${esc(name)}</span></button>`;
      }).join("")}
    </div>` : ""}`;
}

// 帯グラフ。色は分布の画面と同じ順に付け、値の名前・割合・校数を文字でも出す
// ref は1つ上の範囲（市区町村なら都道府県、都道府県なら全国）。
// 学校の段では、都道府県の帯を出し、その学校の値（mine、この種類の値が無い学校は null）のところだけを濃く残す
function anaItem(item, state, rows, ref, scopeName, mineRow) {
  const atSchool = Boolean(state.schoolId);
  const mine = mineRow ? mineRow.values[item.id] : null;
  const mark = !mineRow ? "" : item.data ? `<span class="ana-mine">${eduShort(item.data, mineRow)}</span>` : item.ledger ? valChip(mine) : toneChip(mine);
  const values = anaValues(item, ref ? rows.concat(ref.rows) : rows);
  const parts = (list) => values.map((value, index) => ({
    value,
    tone: segTone(value, index, item),
    count: list.filter((row) => row.values[item.id] === value).length
  })).filter((part) => part.count > 0);
  const picked = (value) => Boolean(state.on) && state.on.itemId === item.id && state.on.value === value;
  const anyPicked = Boolean(state.on) && state.on.itemId === item.id;
  const total = rows.length;
  const main = parts(rows);
  const n = (count) => count.toLocaleString("ja-JP");
  const button = (part, kind, cls, body) => `
    <button type="button" class="${cls}" ${kind === "seg" ? `style="flex:${part.count} ${part.count} 0" tabindex="-1" aria-hidden="true"` : ""} data-ana-on="${item.id},${esc(part.value)}" data-ana-part="${kind}" title="${esc(part.value)} ${pct(part.count, total)}%（${n(part.count)} / ${n(total)}校）" aria-pressed="${picked(part.value) ? "true" : "false"}">${body}</button>`;
  const dim = (part) => (anyPicked ? !picked(part.value) : mineRow && part.value !== mine);
  const bar = main.map((part) => button(part, "seg", `ana-seg ${part.tone}${dim(part) ? " is-dim" : ""}`,
    part.count / total >= 0.2 ? `<span>${esc(part.value)}</span>` : "")).join("");
  const keys = main.map((part) => button(part, "key", `ana-key ${part.tone}`,
    `<i class="swatch" aria-hidden="true"></i>${esc(part.value)} <b>${pct(part.count, total)}%</b><span>（${n(part.count)}校）</span>`)).join("");
  let refBar = "";
  // 学区のような名前の項目は、都道府県ごとに値が違うので、全国とは比べない
  if (ref && !atSchool && !(ref.name === "全国" && item.data && item.data.kind === "text")) {
    const all = parts(ref.rows);
    const size = ref.rows.length;
    refBar = `
      <div class="ana-ref" role="img" aria-label="${esc(ref.name)}：${all.map((part) => `${esc(part.value)} ${pct(part.count, size)}%`).join("、")}">
        <span aria-hidden="true">${esc(ref.name)}</span>
        <span class="ana-ref-bar" aria-hidden="true">${all.map((part) => `<i class="${part.tone}" style="flex:${part.count} ${part.count} 0" title="${esc(ref.name)} ${esc(part.value)} ${pct(part.count, size)}%"></i>`).join("")}</span>
      </div>`;
  }
  // 分布の画面は千葉県立高校の項目だけ（全国の台帳には無い）
  const title = item.ledger
    ? esc(item.label)
    : `<button type="button" class="t-link" data-item="${esc(item.id)}">${esc(item.label)}<span aria-hidden="true"> ›</span></button>`;
  return `
    <div class="ana-item${anyPicked ? " is-on" : ""}">
      <div class="ana-h">
        <h3>${title}</h3>
        ${mark}
      </div>
      ${atSchool ? `<p class="ana-of">${esc(scopeName)}${n(total)}校の中で</p>` : ""}
      <div class="ana-bar">${bar}</div>
      ${refBar}
      <div class="ana-keys" role="group" aria-label="${esc(item.label)}の値">${keys}</div>
      ${anyPicked ? `<button type="button" class="ana-tomap" data-jump="ana-map">地図で見る ↑</button>` : ""}
    </div>`;
}

// 項目をかけ合わせる：いまの範囲の学校（校則のある学校）で、項目Aの値ごとに、項目Bの値の割合を出す（学校を並べるのとは別）
let anaCrossA = "revision_procedure";
let anaCrossB = "jige_shomei";

function anaCrossRows(state) {
  return anaRows(ANA_FAMILIES[0], state.pref, state.schoolId ? "" : state.city, state.schoolId ? "" : state.area);
}

function anaCrossOptions(selected) {
  return findGroups(ITEMS).map((group) => `<optgroup label="${isRule(group.items[0]) ? "" : "学校のデータ："}${esc(group.name)}">${group.items.map((item) =>
    `<option value="${esc(item.id)}"${item.id === selected ? " selected" : ""}>${esc(item.label)}</option>`).join("")}</optgroup>`).join("");
}

function anaCrossTable(rows) {
  const a = itemById(anaCrossA);
  const b = itemById(anaCrossB);
  const aValues = anaValues(a, rows).filter((value) => rows.some((row) => row.values[a.id] === value));
  const bValues = anaValues(b, rows).filter((value) => rows.some((row) => row.values[b.id] === value));
  const body = aValues.map((av) => {
    const inA = rows.filter((row) => row.values[a.id] === av);
    return `<tr><th scope="row">${esc(av)}<span>${inA.length}校</span></th>${bValues.map((bv) => {
      const n = inA.filter((row) => row.values[b.id] === bv).length;
      const share = inA.length ? n / inA.length : 0;
      return `<td style="--share:${Math.round(share * 100)}%"><b>${pct(n, inA.length)}%</b><span>${n}校</span></td>`;
    }).join("")}</tr>`;
  }).join("");
  return `
    <div class="table-wrap">
      <table class="data-table cross-table">
        <caption class="sr-only">${esc(a.label)}の値ごとの、${esc(b.label)}の割合</caption>
        <thead><tr><th scope="col">${esc(a.label)} ＼ ${esc(b.label)}</th>${bValues.map((bv) => `<th scope="col">${esc(bv)}</th>`).join("")}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
    <p class="csv-note">行ごとの割合です（横に足すと100%）。${rows.length.toLocaleString("ja-JP")}校の中で数えています。相関は、決まりどうしの因果を示すものではありません。</p>`;
}

function anaCross(state) {
  const rows = anaCrossRows(state);
  if (!rows.length) return "";
  return `
    <section class="card cross" aria-labelledby="cross-h">
      <h2 id="cross-h">項目をかけ合わせる</h2>
      <div class="cross-pick">
        <label>行の項目<select class="input select" data-cross="a">${anaCrossOptions(anaCrossA)}</select></label>
        <span aria-hidden="true">×</span>
        <label>列の項目<select class="input select" data-cross="b">${anaCrossOptions(anaCrossB)}</select></label>
      </div>
      <div class="cross-out">${anaCrossTable(rows)}</div>
    </section>`;
}

document.addEventListener("change", (event) => {
  const select = event.target.closest("[data-cross]");
  if (!select) return;
  if (select.dataset.cross === "a") anaCrossA = select.value;
  else anaCrossB = select.value;
  const state = parseHash();
  const out = document.querySelector(".cross-out");
  if (out && state.view === "analysis") out.innerHTML = anaCrossTable(anaCrossRows(state));
});

function renderAnalysis(state) {
  const family = anaFamily(state);
  const prefRows = anaRows(family, state.pref, "");
  const prefName = state.pref ? anaPrefName(state.pref) : "";
  const areaScope = state.area ? { name: anaArea(state.area)[2], rows: anaRows(family, state.pref, "", state.area) } : null;
  const rows = state.city ? anaRows(family, state.pref, state.city) : areaScope ? areaScope.rows : prefRows;
  const barRows = state.schoolId ? prefRows : rows;
  // 1つ上の範囲：市区町村なら振興局か都道府県、振興局なら都道府県
  const parent = state.city ? areaScope || { name: prefName, rows: prefRows } : state.area ? { name: prefName, rows: prefRows } : null;
  // 比べる帯：1つ上の範囲。都道府県なら全国（その種類が、ほかの都道府県にもあるとき）
  const ref = state.schoolId ? null
    : parent || (state.pref && family.rows().length > prefRows.length ? { name: "全国", rows: family.rows() } : null);
  const groups = findGroups(anaShownItems(state)).filter((group) => !state.group || group.name === state.group);
  const levels = anaLevels(state);
  const picked = anaRowById(state.schoolId);
  // 学校の段：この種類の値を持つ行（台帳の行から、千葉県立・北海道立の行を学校コードでたどる）
  const mineRow = picked ? family.rows().find((row) => row.code === picked.code) || null : null;
  const pins = state.city ? anaMapRows(family, state.pref).rows.filter((row) => row.city === state.city).length : 0;
  return `
    ${crumbs(trailAnalysis(state))}
    ${pageHead(`全国の高校${LEDGER_ROWS.length.toLocaleString("ja-JP")}校・校則${RULE_ITEMS.length}項目・学校のデータ${DATA_ITEMS.length}項目`, "分析", "")}
    <div class="dash">
      <section class="card dash-map jump-target" id="ana-map" aria-label="地図：${esc(levels[levels.length - 1].name)}">
        <div class="map-stage" data-level="${levels.length}">
          <svg class="map-svg" aria-hidden="true">${anaMapShapes(state)}</svg>
          <div class="map-marks${pins > 4 ? " is-dense" : ""}">${anaMarks(state)}</div>
          ${anaUp(state)}
          <p class="map-tip" hidden></p>
        </div>
        ${anaLegend(state)}
      </section>
      <div class="dash-main">
        ${anaScope(state, rows, parent)}
        ${anaCross(state)}
        ${anaGroups(state)}
        ${barRows.length ? groups.map((group, index) => `
          <section class="card ana" aria-labelledby="a-${index}">
            <h2 id="a-${index}">${esc(group.name)} <span class="h-count">${group.items.length}</span></h2>
            <div class="ana-grid">${group.items.map((item) => anaItem(item, state, barRows, ref, prefName, mineRow)).join("")}</div>
          </section>
        `).join("") : anaEmpty(state)}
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
    const samePlace = next.pref === state.pref && next.area === state.area && next.city === state.city && next.schoolId === state.schoolId;
    if (!samePlace) announce(`${levels[levels.length - 1].name}を表示しました`);
    go(path, { replace: samePlace });
    // 場所を移って押したボタンがなくなったときは、地図へフォーカスを戻す
    if (!samePlace) {
      setTimeout(() => {
        if (document.activeElement !== document.body) return;
        const target = document.querySelector(".map-pin[aria-pressed='true'], .map-up, .map-call, [data-ana-pref]");
        if (target) target.focus({ preventScroll: true });
      }, 60);
    }
  };
  document.querySelectorAll("[data-ana-go]").forEach((button) => {
    button.addEventListener("click", () => move(button.dataset.anaGo));
  });
  stage.querySelectorAll("[data-ana-shape]").forEach((shape) => {
    shape.addEventListener("click", () => {
      const [kind, code] = shape.dataset.anaShape.split(":");
      if (kind === "p") move(anaPath(state, { pref: Number(code), area: "", city: "", schoolId: "" }));
      else if (kind === "a") move(anaPath(state, { area: code, city: "", schoolId: "" }));
      else if (code !== state.city) move(anaPath(state, { city: code, schoolId: "" }));
    });
  });
  const prefPick = document.querySelector("[data-ana-pref]");
  if (prefPick) {
    prefPick.addEventListener("change", () => move(anaPath(state, { pref: Number(prefPick.value), area: "", city: "", schoolId: "" })));
  }
  document.querySelectorAll("[data-ana-on]").forEach((button) => {
    button.addEventListener("click", () => {
      const [itemId, value] = button.dataset.anaOn.split(",");
      const same = state.on && state.on.itemId === itemId && state.on.value === value;
      announce(same ? "地図の色分けを外しました" : `${anaItemById(itemId).label}が「${value}」の学校を地図に示しました`);
      go(anaPath(state, { on: same ? null : { itemId, value } }), { replace: true });
    });
  });
  document.querySelectorAll("[data-ana-fam]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.anaFam === state.fam) return;
      const next = ANA_FAMILIES.find((family) => family.id === button.dataset.anaFam);
      // 地図の色分けは、移った先の種類の項目のときだけ残す
      const on = state.on && next.items().some((item) => item.id === state.on.itemId) ? state.on : null;
      announce(`${next.label}の帯を表示しました`);
      go(anaPath(state, { fam: next.id, group: "", on }), { replace: true });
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
