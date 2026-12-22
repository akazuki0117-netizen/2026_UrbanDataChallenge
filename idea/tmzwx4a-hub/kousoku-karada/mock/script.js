// からだで見る校則（モック）。データは data.js（チームの校則データ公開版から make_data.py で作る）
const D = window.KOSOKU_DATA;
const ITEM = Object.fromEntries(D.items.map(i => [i.id, i]));
const KEY = s => s.no + "|" + s.course;
const BY_KEY = Object.fromEntries(D.schools.map(s => [KEY(s), s]));

// 値の区分（データの rule_kinds）。並びは「制限なし」から「制限」へ
const KINDS = [["制限なし", "free"], ["条件つき", "cond"], ["あいまい", "vague"], ["制限", "limit"], ["記述なし", "none"], ["確かめられない", "unk"]];
const SLUG = Object.fromEntries(KINDS);
const STRONG = ["制限", "条件つき", "あいまい", "制限なし", "記述なし"]; // 部位の色は、項目のうちいちばん強い区分
const PROC_SLUG = { "記述あり": "cond", "一部": "vague", "記述なし": "none" };
const fillOf = k => (k === "確かめられない" || !SLUG[k]) ? "url(#hatch)" : `var(--k-${SLUG[k]})`;
const kc = k => { const s = SLUG[k] || PROC_SLUG[k] || "unk"; return s === "unk" ? 'class="unk"' : `style="--kc:var(--k-${s})"`; };

const SHORT = { hair_dye: "染髪・パーマ", hairstyle: "髪型", black_dye: "黒染め指導", jige_shomei: "地毛証明", makeup: "化粧", accessories: "ピアス・アクセサリー",
  uniform_choice: "性別によらず選べる", underwear_color: "下着の色・形", cold_wear: "防寒着", smartphone: "校内での使用", socks_shoes: "色・形の指定",
  motorbike: "免許・乗る・通学", part_time_job: "アルバイト", club_required: "全員加入", off_campus: "学校外の行動", political_activity: "選挙運動・政治的活動" };

// 体の部位（shape は 720×620 の図の上の形。a は引き出し線の起点、ly はラベルの高さ）
const PARTS = [
  { id: "hair", label: "髪", items: ["hair_dye", "hairstyle", "black_dye", "jige_shomei"], side: "L", a: [334, 60], ly: 62,
    shape: '<path class="shape" d="M314 114 C304 26 416 26 406 114 C398 86 384 74 360 74 C336 74 322 86 314 114Z"/>' },
  { id: "face", label: "顔", items: ["makeup"], side: "R", a: [392, 122], ly: 108,
    shape: '<ellipse class="shape" cx="360" cy="112" rx="44" ry="52"/><circle class="eye" cx="344" cy="118" r="3.2"/><circle class="eye" cx="376" cy="118" r="3.2"/>' },
  { id: "ears", label: "耳", items: ["accessories"], side: "L", a: [312, 118], ly: 134,
    shape: '<ellipse class="shape" cx="313" cy="116" rx="9" ry="14"/><ellipse class="shape" cx="407" cy="116" rx="9" ry="14"/>' },
  { id: "inner", label: "下着", items: ["underwear_color"], side: "R", a: [372, 214], ly: 204,
    shape: '<path class="shape" d="M338 186 L382 186 L373 236 Q360 245 347 236Z"/>' },
  { id: "torso", label: "制服", items: ["uniform_choice"], side: "R", a: [408, 312], ly: 316,
    shape: '<path class="shape" d="M300 190 Q360 168 420 190 L428 240 L414 362 Q360 378 306 362 L292 240Z"/>' },
  { id: "coat", label: "上着", items: ["cold_wear"], side: "L", a: [266, 296], ly: 286,
    shape: '<path class="shape" d="M300 190 Q270 196 264 232 L250 372 Q249 384 261 386 L276 387 Q286 386 288 376 L302 262Z"/><path class="shape" d="M420 190 Q450 196 456 232 L470 372 Q471 384 459 386 L444 387 Q434 386 432 376 L418 262Z"/>' },
  { id: "hands", label: "スマホ", items: ["smartphone"], side: "R", a: [472, 396], ly: 410,
    shape: '<circle class="shape" cx="264" cy="402" r="14"/><circle class="shape" cx="456" cy="402" r="14"/><rect class="phone" x="462" y="376" width="17" height="30" rx="4"/>' },
  { id: "feet", label: "靴下・靴", items: ["socks_shoes"], side: "L", a: [318, 576], ly: 566,
    shape: '<rect class="shape" x="304" y="558" width="54" height="30" rx="13"/><rect class="shape" x="362" y="558" width="54" height="30" rx="13"/>' },
  { id: "bike", label: "バイク", items: ["motorbike"], life: true },
  { id: "job", label: "アルバイト", items: ["part_time_job"], life: true },
  { id: "club", label: "部活", items: ["club_required"], life: true },
  { id: "outside", label: "学校外", items: ["off_campus"], life: true },
  { id: "politics", label: "政治活動", items: ["political_activity"], life: true },
];

// 体の外の項目の絵（80×64 の枠に描く。f は区分の色）
const ICONS = {
  bike: f => `<circle class="shape" style="fill:${f}" cx="16" cy="50" r="11"/><circle class="shape" style="fill:${f}" cx="64" cy="50" r="11"/><circle class="hole" cx="16" cy="50" r="4"/><circle class="hole" cx="64" cy="50" r="4"/>
    <rect class="shape" style="fill:${f}" x="14" y="34" width="40" height="9" rx="4.5"/><rect class="shape" style="fill:${f}" x="10" y="22" width="26" height="10" rx="5"/>
    <path class="shape" style="fill:${f}" d="M50 42 L57 10 L64 10 L58 44Z"/><rect class="shape" style="fill:${f}" x="50" y="5" width="22" height="7" rx="3.5"/>`,
  job: f => `<path class="line" style="stroke:${f}" d="M28 22 V15 Q28 8 35 8 H45 Q52 8 52 15 V22"/><rect class="shape" style="fill:${f}" x="8" y="20" width="64" height="40" rx="9"/>
    <path class="deco" d="M8 38 H72"/><rect class="hole" x="34" y="33" width="12" height="10" rx="3"/>`,
  club: f => `<circle class="shape" style="fill:${f}" cx="40" cy="34" r="27"/><path class="deco" d="M13 34 H67 M40 7 V61 M21 15 Q34 34 21 53 M59 15 Q46 34 59 53"/>`,
  outside: f => `<path class="shape" style="fill:${f}" d="M46 5 A29 29 0 1 0 71 45 A23 23 0 1 1 46 5Z"/><circle class="shape" style="fill:${f}" cx="60" cy="14" r="4"/><circle class="shape" style="fill:${f}" cx="70" cy="28" r="2.6"/>`,
  politics: f => `<rect class="shape" style="fill:${f}" x="28" y="3" width="22" height="26" rx="3" transform="rotate(-10 39 16)"/><path class="deco" d="M33 12 L38 17 L46 8" transform="rotate(-10 39 16)"/>
    <rect class="shape" style="fill:${f}" x="12" y="30" width="56" height="30" rx="7"/><rect class="shape" style="fill:${f}" x="7" y="24" width="66" height="11" rx="5"/><rect class="hole" x="28" y="28" width="24" height="3.4" rx="1.7"/>`,
};
const DRAW = ["feet", "coat", "hands", "torso", "inner", "ears", "face", "hair"]; // 重ねる順
const ALL_ITEMS = PARTS.flatMap(p => p.items.map(id => ({ id, part: p })));
const PROCESS = ["reason_stated", "revision_procedure", "student_voice", "guardian_voice", "penalty_stated"];
const METRICS = [["limited", "制限・条件つき", "limit", k => k === "制限" || k === "条件つき"], ["あいまい", "あいまい", "vague", k => k === "あいまい"],
  ["制限なし", "制限なし", "free", k => k === "制限なし"], ["記述なし", "記述なし", "none", k => k === "記述なし"]];

const state = { view: "pref", key: null, course: "全日制", part: null, kind: null, metric: "limited", cmp: [], who: null };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
const tip = $("tip");
const showTip = (e, h) => { tip.innerHTML = h; tip.style.display = "block"; tip.style.left = Math.min(e.clientX + 14, innerWidth - 300) + "px"; tip.style.top = (e.clientY + 16) + "px"; };
const hideTip = () => (tip.style.display = "none");

const pool = () => D.schools.filter(s => s.course === state.course);
const kindOf = (s, id) => s.kinds[id] || "確かめられない";
function lead(s, part) { // 部位の色を決める項目
  const ks = part.items.map(id => kindOf(s, id));
  for (const k of STRONG) { const i = ks.indexOf(k); if (i >= 0) return { id: part.items[i], kind: k }; }
  return { id: part.items[0], kind: "確かめられない" };
}
const metric = () => METRICS.find(m => m[0] === state.metric);
function share(ids, test) {
  let n = 0, of = 0;
  pool().forEach(s => ids.forEach(id => { const k = kindOf(s, id); if (k === "確かめられない") return; of++; if (test(k)) n++; }));
  return { n, of, pct: of ? Math.round(n / of * 100) : 0 };
}
const dist = id => { const c = {}; pool().forEach(s => { const k = kindOf(s, id); c[k] = (c[k] || 0) + 1; }); return c; };
function countUp(el, to, suffix = "") { if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to + suffix; return; } const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 700); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suffix; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

// ---------- 体の図 ----------
function makeFig(o) {
  const body = PARTS.filter(p => !p.life);
  const g = id => { const p = body.find(x => x.id === id), i = body.indexOf(p), k = o.kind(p);
    return `<g class="part ${k ? "k-" + SLUG[k] : ""} ${o.hit && o.hit(p) ? "hit" : ""} ${state.part === p.id && !o.compact ? "sel" : ""}" data-part="${p.id}" style="--i:${i};--f:${o.fill(p)}">${p.shape.replace(/class="shape"/g, `class="shape" style="fill:${o.fill(p)}"`)}</g>`; };
  const calls = o.compact ? "" : body.map((p, i) => {
    const L = p.side === "L", [ax, ay] = p.a, ex = L ? ax - 26 : ax + 26, end = L ? 214 : 506;
    return `<g class="call ${o.hit && o.hit(p) ? "hit" : ""} ${state.part === p.id ? "sel" : ""}" data-part="${p.id}" style="--i:${i}">
      <path class="lead" d="M${ax} ${ay} L${ex} ${p.ly} L${end} ${p.ly}"/><circle class="dot" cx="${ax}" cy="${ay}" r="4"/>
      <rect class="sw" x="${L ? 196 : 510}" y="${p.ly - 7}" width="14" height="14" rx="4" style="fill:${o.fill(p)}"/>
      <text class="name" x="${L ? 186 : 534}" y="${p.ly - 5}" text-anchor="${L ? "end" : "start"}">${esc(o.name(p))}</text>
      <text class="val" x="${L ? 186 : 534}" y="${p.ly + 17}" text-anchor="${L ? "end" : "start"}">${esc(o.val(p))}</text></g>`; }).join("");
  const objs = o.compact ? "" : PARTS.filter(p => p.life).map((p, j) => { const cx = 96 + j * 132, k = o.kind(p);
    return `<g class="part obj ${k ? "k-" + SLUG[k] : ""} ${o.hit && o.hit(p) ? "hit" : ""} ${state.part === p.id ? "sel" : ""}" data-part="${p.id}" style="--i:${8 + j}">
      <rect class="pad" x="${cx - 60}" y="626" width="120" height="136" rx="18"/><g transform="translate(${cx - 40} 640)">${ICONS[p.id](o.fill(p))}</g>
      <text class="name" x="${cx}" y="726" text-anchor="middle">${esc(o.name(p))}</text><text class="val" x="${cx}" y="748" text-anchor="middle">${esc(o.val(p))}</text></g>`; }).join("");
  const wrap = document.createElement("div");
  wrap.innerHTML = `<svg class="fig ${state.part && !o.compact ? "dim-sel" : ""} ${o.hit ? "dim-kind" : ""}" viewBox="${o.compact ? "230 30 260 580" : "0 0 720 770"}" role="img" aria-label="体の図">
    <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="hatch-bg"/><line x1="0" y1="0" x2="0" y2="6" class="hatch-line"/></pattern></defs>
    <ellipse class="shadow" cx="360" cy="594" rx="96" ry="10"/>
    <rect class="base" x="318" y="352" width="38" height="214" rx="15"/><rect class="base" x="364" y="352" width="38" height="214" rx="15"/>
    ${g("feet")}${g("coat")}${g("hands")}${g("torso")}${g("inner")}
    <rect class="base" x="346" y="154" width="28" height="38" rx="9"/>
    ${g("ears")}${g("face")}${g("hair")}${calls}${objs}</svg>`;
  const svg = wrap.firstElementChild;
  svg.querySelectorAll("[data-part]").forEach(el => {
    const p = PARTS.find(x => x.id === el.dataset.part);
    el.addEventListener("mousemove", e => showTip(e, o.tip(p)));
    el.addEventListener("mouseleave", hideTip);
    el.addEventListener("click", () => (o.click ? o.click(p) : selectPart(p.id)));
  });
  return svg;
}
function selectPart(id) { state.part = state.part === id ? null : id; state.who = null; render(); }

// ---------- パンくず ----------
function crumbs() {
  const root = `千葉県・${state.course}`;
  const c = [state.view === "pref" ? `<span class="here">${root}</span>` : `<a data-go="pref">${root}</a>`];
  if (state.view === "school") c.push(`<span class="here">${esc(BY_KEY[state.key].short)}</span>`);
  if (state.view === "compare") c.push(`<span class="here">並べる</span>`);
  $("crumbs").innerHTML = c.join('<span class="sep">／</span>');
  $("crumbs").querySelectorAll("[data-go]").forEach(a => a.onclick = () => go({ view: "pref" }));
}
function go(patch) { Object.assign(state, { part: null, kind: null, who: null }, patch); render(); scrollTo({ top: 0, behavior: "smooth" }); }

// ---------- 共通の部品 ----------
function distHTML(id, mine) {
  const c = dist(id), tot = pool().length, ks = KINDS.map(k => k[0]).filter(k => c[k]);
  const sel = state.who && state.who.id === id ? state.who.kind : null;
  return `<div class="dist" data-id="${id}">${ks.map(k => `<div ${kc(k)} class="${k === "確かめられない" ? "unk" : ""} ${k === mine ? "me" : ""}" data-k="${k}" data-w="${c[k] / tot * 100}" title="${k} ${c[k]}校"></div>`).join("")}</div>
    <div class="seg-l" data-id="${id}">${ks.map(k => `<span class="${k === sel ? "on" : ""}" data-k="${k}"><i ${kc(k)}></i>${k} ${c[k]}</span>`).join("")}</div>
    ${sel ? `<div class="who">${pool().filter(s => kindOf(s, id) === sel).map(s => `<a data-key="${esc(KEY(s))}">${esc(s.short)}</a>`).join("")}</div>` : ""}`;
}
function bindPanel() {
  const p = $("panel");
  p.querySelectorAll(".dist div, .seg-l span").forEach(el => el.onclick = () => {
    const id = el.parentElement.dataset.id, kind = el.dataset.k;
    state.who = state.who && state.who.id === id && state.who.kind === kind ? null : { id, kind }; render();
  });
  p.querySelectorAll(".who a").forEach(a => a.onclick = () => go({ view: "school", key: a.dataset.key }));
  p.querySelectorAll("[data-part]").forEach(el => el.onclick = () => selectPart(el.dataset.part));
  p.querySelectorAll("#back").forEach(b => b.onclick = () => selectPart(state.part));
  requestAnimationFrame(() => p.querySelectorAll(".dist div").forEach(d => (d.style.width = d.dataset.w + "%")));
}
function stripsHTML(hitKind) {
  const part = state.part && PARTS.find(p => p.id === state.part);
  $("strips").className = `strips ${hitKind ? "dim-kind" : ""} ${part ? "dim-part" : ""}`;
  $("strips").innerHTML = `<h3><span>学校</span><span>${pool().length}校</span></h3><div class="strip-grid">${pool().map(s => `<div class="srow" data-key="${esc(KEY(s))}"><span>${esc(s.short)}</span>
    <div class="cells">${ALL_ITEMS.map(({ id, part: p }) => { const k = kindOf(s, id);
      return `<i ${k === "確かめられない" ? "" : `style="--kc:var(--k-${SLUG[k]})"`} class="${k === "確かめられない" ? "unk" : ""} ${hitKind && hitKind(k) ? "hit" : ""} ${part && p.id === part.id ? "pc" : ""}" title="${p.label}・${esc(SHORT[id])}：${esc(s.rules[id] ?? "—")}"></i>`; }).join("")}</div></div>`).join("")}</div>`;
  $("strips").querySelectorAll(".srow").forEach(r => r.onclick = () => go({ view: "school", key: r.dataset.key }));
}

// 記述：公式の文書の該当ページへのリンク。手元に抜粋（data_private.js）があれば、その上に原文を出す
const QUOTES = window.KOSOKU_QUOTES || {};
function srcHTML(s, id) {
  const ev = s.evidence[id], urls = s.doc.urls || [], qs = (QUOTES[s.no] || {})[id] || [];
  const links = [];
  if (ev) ev.split("・").forEach(tok => { const m = tok.match(/^(?:(\d+):)?p\.(\d+)/); if (!m) return;
    const u = urls[(m[1] ? +m[1] : 1) - 1] || urls[0]; if (u) links.push(`<a href="${esc(u)}#page=${m[2]}" target="_blank" rel="noopener">原文を開く（${m[1] ? "文書" + m[1] + " " : ""}p.${m[2]}）</a>`); });
  if (!links.length && urls[0] && s.kinds[id] && !["記述なし", "確かめられない"].includes(s.kinds[id])) links.push(`<a href="${esc(urls[0])}" target="_blank" rel="noopener">原文を開く</a>`);
  if (!qs.length && !links.length) return "";
  return `<div class="src">${qs.map(q => `<blockquote>${esc(q.t)}${q.page ? `<cite>p.${q.page}</cite>` : ""}</blockquote>`).join("")}<div class="links">${[...new Set(links)].join("")}</div></div>`;
}

// ---------- 千葉県 ----------
function renderPref() {
  const m = metric(), tot = pool().length, ids = ALL_ITEMS.map(x => x.id);
  $("title").innerHTML = `<h1>千葉県</h1><div class="sub">${state.course}・${tot}校</div>`;
  $("tiles").className = "tiles filtering";
  $("tiles").innerHTML = METRICS.map(([key, label, slug, test], i) => `<button class="tile ${key === state.metric ? "on" : ""}" data-m="${key}" style="--kc:var(--k-${slug});animation-delay:${i * 60}ms"><b data-to="${share(ids, test).pct}">0%</b><span>${label}</span></button>`).join("");
  $("tiles").querySelectorAll(".tile").forEach(t => { t.onclick = () => { state.metric = t.dataset.m; render(); }; countUp(t.querySelector("b"), +t.querySelector("b").dataset.to, "%"); });
  const sh = p => share(p.items, m[3]);
  const fill = p => `color-mix(in srgb, var(--k-${m[2]}) ${Math.max(4, sh(p).pct)}%, var(--k-none))`;
  const fn = { fill, kind: () => null, val: p => sh(p).pct + "%", name: p => p.label,
    tip: p => `<b>${p.label}</b><br>${m[1]}　${sh(p).pct}%<br>${p.items.map(id => `${esc(SHORT[id])}　${share([id], m[3]).pct}%`).join("<br>")}` };
  $("figure").replaceChildren(makeFig(fn));
  const part = PARTS.find(p => p.id === state.part);
  $("panel").innerHTML = part
    ? `<h2>${part.label}</h2><div class="sub">${state.course}・${tot}校</div>` + part.items.map((id, i) => `<div class="detail" style="--i:${i}"><div class="head"><span class="lab">${esc(ITEM[id].label)}</span></div>${distHTML(id)}</div>`).join("") + `<div class="foot"><button class="btn line" id="back">すべての部位</button></div>`
    : `<h2>${m[1]}</h2><div class="sub">${state.course}・${tot}校</div>` + PARTS.map((p, i) => `<div class="item" data-part="${p.id}" style="animation-delay:${i * 30}ms"><span class="l">${p.label}<small>${p.items.map(id => esc(SHORT[id])).join("・")}</small></span><span class="v">${sh(p).pct}%<small>${sh(p).n} / ${sh(p).of}</small></span></div>`).join("");
  bindPanel();
  $("process").innerHTML = PROCESS.map((id, i) => { const c = dist(id), yes = (c["記述あり"] || 0) + (c["一部"] || 0);
    return `<div class="step" style="--i:${i}"><div class="n">0${i + 1}</div><div class="lab">${esc(ITEM[id].label)}</div><div class="v">${yes}<small>/ ${tot}校</small></div></div>`; }).join("");
  $("strips").hidden = false;
  stripsHTML(m[3]);
}

// ---------- 学校 ----------
function renderSchool() {
  const s = BY_KEY[state.key], tot = pool().length;
  $("title").innerHTML = `<h1>${esc(s.short)}</h1><div class="sub">${esc(s.name)}・${esc(s.course)}${s.doc.title ? "・" + esc(s.doc.title) : ""}${s.doc.revised && s.doc.revised !== "書いていない" ? "・改訂 " + esc(s.doc.revised) : ""}${s.coverage && s.coverage !== "全部" ? "・文書 " + esc(s.coverage) : ""}</div>`;
  const cnt = {}; ALL_ITEMS.forEach(({ id }) => { const k = kindOf(s, id); cnt[k] = (cnt[k] || 0) + 1; });
  $("tiles").className = `tiles ${state.kind ? "filtering" : ""}`;
  $("tiles").innerHTML = KINDS.filter(([k]) => k !== "確かめられない" || cnt[k]).map(([k, slug], i) => `<button class="tile ${slug === "unk" ? "unk" : ""} ${state.kind === k ? "on" : ""} ${cnt[k] ? "" : "zero"}" data-k="${k}" style="--kc:var(--k-${slug});animation-delay:${i * 60}ms"><b>${cnt[k] || 0}</b><span>${k}</span></button>`).join("");
  $("tiles").querySelectorAll(".tile:not(.zero)").forEach(t => { t.onclick = () => { state.kind = state.kind === t.dataset.k ? null : t.dataset.k; state.part = null; render(); }; countUp(t.querySelector("b"), +t.querySelector("b").textContent); });
  const hit = state.kind ? p => p.items.some(id => kindOf(s, id) === state.kind) : null;
  const pick = p => { if (state.kind) { const id = p.items.find(x => kindOf(s, x) === state.kind); if (id) return { id, kind: state.kind }; } return lead(s, p); };
  const fn = { hit, fill: p => fillOf(pick(p).kind), kind: p => pick(p).kind, val: p => s.rules[pick(p).id] ?? "—",
    name: p => p.items.length > 1 ? `${p.label}・${SHORT[pick(p).id]}` : p.label,
    tip: p => `<b>${p.label}</b><br>${p.items.map(id => `${esc(SHORT[id])}　${esc(s.rules[id] ?? "—")}`).join("<br>")}` };
  $("figure").replaceChildren(makeFig(fn));
  const part = PARTS.find(p => p.id === state.part);
  if (part) {
    $("panel").innerHTML = `<h2>${part.label}</h2><div class="sub">${esc(s.short)}</div>` + part.items.map((id, i) => { const k = kindOf(s, id), same = pool().filter(o => o.rules[id] === s.rules[id]).length;
      return `<div class="detail" style="--i:${i}"><div class="head"><span class="lab">${esc(ITEM[id].label)}</span><span class="chip"><i ${kc(k)}></i>${esc(s.rules[id] ?? "—")}</span></div>
        <div class="meta">${s.evidence[id] ? `<span>根拠 ${esc(s.evidence[id])}</span>` : ""}<span>同じ値 ${same} / ${tot}校</span>${id === "off_campus" && s.off_campus_kinds.length ? `<span>${s.off_campus_kinds.map(esc).join("・")}</span>` : ""}</div>${distHTML(id, k)}${srcHTML(s, id)}</div>`; }).join("")
      + `<div class="foot"><button class="btn line" id="back">すべての部位</button></div>`;
  } else {
    let gi = 0;
    $("panel").innerHTML = `<h2>${esc(s.short)}</h2><div class="sub">16項目</div>` + KINDS.filter(([k]) => cnt[k] && (!state.kind || state.kind === k)).map(([k]) =>
      `<div class="grp" style="--i:${gi++}"><div class="grp-h"><i ${kc(k)}></i>${k}<b>${cnt[k]}</b></div>${ALL_ITEMS.filter(({ id }) => kindOf(s, id) === k).map(({ id, part: p }) =>
        `<div class="item" data-part="${p.id}"><span class="l">${esc(SHORT[id])}<small>${p.label}</small></span><span class="v">${esc(s.rules[id] ?? "—")}${s.evidence[id] ? `<small>${esc(s.evidence[id])}</small>` : ""}</span></div>`).join("")}</div>`).join("");
  }
  bindPanel();
  $("process").innerHTML = PROCESS.map((id, i) => { const k = kindOf(s, id);
    return `<div class="step" style="--i:${i}"><div class="n">0${i + 1}</div><div class="lab">${esc(ITEM[id].label)}</div><div class="v"><i ${kc(k)}></i>${esc(s.rules[id] ?? "—")}</div></div>`; }).join("");
  $("strips").hidden = true;
}

// ---------- 並べる ----------
function renderCompare() {
  const ss = state.cmp.map(k => BY_KEY[k]);
  const box = $("cmpFigs"); box.innerHTML = "";
  ss.forEach((s, i) => {
    const cnt = {}; ALL_ITEMS.forEach(({ id }) => { const k = kindOf(s, id); cnt[k] = (cnt[k] || 0) + 1; });
    const w = document.createElement("div"); w.className = "cmp-card"; w.style.setProperty("--i", i);
    w.innerHTML = `<h2>${esc(s.short)}</h2><div class="sub">${esc(s.course)}</div><button class="btn line x">外す</button>
      <div class="mini">${KINDS.filter(([k]) => cnt[k]).map(([k]) => `<div class="${k === "確かめられない" ? "unk" : ""}" style="--kc:var(--k-${SLUG[k]});width:${cnt[k] / 16 * 100}%" title="${k} ${cnt[k]}"></div>`).join("")}</div>`;
    w.appendChild(makeFig({ compact: true, fill: p => fillOf(lead(s, p).kind), kind: p => lead(s, p).kind,
      tip: p => `<b>${esc(s.short)}・${p.label}</b><br>${p.items.map(id => `${esc(SHORT[id])}　${esc(s.rules[id] ?? "—")}`).join("<br>")}`, click: () => go({ view: "school", key: KEY(s) }) }));
    w.querySelector(".x").onclick = () => { state.cmp = state.cmp.filter(k => k !== KEY(s)); state.cmp.length >= 2 ? render() : go(state.cmp.length ? { view: "school", key: state.cmp[0] } : { view: "pref" }); };
    box.appendChild(w);
  });
  const row = (plabel, id) => { const diff = new Set(ss.map(s => s.rules[id] ?? "—")).size > 1;
    return `<tr class="${diff ? "diff" : "same"}"><td class="p">${plabel}</td><td class="l">${esc(SHORT[id] || ITEM[id].label)}</td>${ss.map(s => `<td><span class="chip"><i ${kc(kindOf(s, id))}></i>${esc(s.rules[id] ?? "—")}</span></td>`).join("")}</tr>`; };
  $("cmpTable").innerHTML = `<table><thead><tr><th></th><th></th>${ss.map(s => `<th>${esc(s.short)}</th>`).join("")}</tr></thead><tbody>${ALL_ITEMS.map(({ id, part }) => row(part.label, id)).join("")}${PROCESS.map(id => row("手続き", id)).join("")}</tbody></table>`;
}

// ---------- 全体 ----------
function render() {
  hideTip(); crumbs();
  $("single").hidden = state.view === "compare";
  $("compare").hidden = state.view !== "compare";
  const b = $("addCmp"), inCmp = state.cmp.includes(state.key);
  if (state.view === "school" && inCmp && state.cmp.length >= 2) { b.disabled = false; b.textContent = `並べる（${state.cmp.length}）`; }
  else { b.disabled = state.view !== "school" || inCmp || state.cmp.length >= 3; b.textContent = `＋並べる${state.cmp.length ? `（${state.cmp.length}）` : ""}`; }
  if (state.view === "pref") renderPref();
  if (state.view === "school") renderSchool();
  if (state.view === "compare") renderCompare();
  const h = state.view === "school" ? "s=" + encodeURIComponent(state.key) + (state.part ? "&p=" + state.part : "") + (state.kind ? "&k=" + encodeURIComponent(state.kind) : "")
    : state.view === "compare" ? "c=" + state.cmp.map(encodeURIComponent).join(",") : (state.part ? "p=" + state.part : "") + (state.metric !== "limited" ? "&m=" + encodeURIComponent(state.metric) : "");
  history.replaceState(null, "", "#" + h);
}
function fromHash() {
  const q = Object.fromEntries(location.hash.slice(1).split("&").filter(Boolean).map(x => x.split("=").map(decodeURIComponent)));
  if (q.s && BY_KEY[q.s]) { state.view = "school"; state.key = q.s; state.course = BY_KEY[q.s].course; }
  if (q.c) { const ks = q.c.split(",").filter(k => BY_KEY[k]); if (ks.length >= 2) { state.view = "compare"; state.cmp = ks.slice(0, 3); state.course = BY_KEY[ks[0]].course; } }
  if (q.p && PARTS.some(p => p.id === q.p)) state.part = q.p;
  if (q.k && SLUG[q.k]) state.kind = q.k;
  if (q.m && METRICS.some(m => m[0] === q.m)) state.metric = q.m;
  $("course").value = state.course;
}
const fillList = () => ($("schools").innerHTML = pool().map(s => `<option value="${esc(s.short)}">${esc(s.name)}</option>`).join(""));
$("q").addEventListener("change", e => {
  const v = e.target.value.trim(), s = pool().find(x => x.short === v || x.name === v) || pool().find(x => v && x.name.includes(v));
  if (!s) return; e.target.value = ""; go({ view: "school", key: KEY(s) });
});
$("course").addEventListener("change", e => { state.course = e.target.value; state.cmp = []; fillList(); go({ view: "pref" }); });
$("addCmp").addEventListener("click", () => {
  if (!state.cmp.includes(state.key)) state.cmp.push(state.key);
  if (state.cmp.length >= 2) go({ view: "compare" }); else render();
});
addEventListener("keydown", e => { if (e.key === "Escape" && (state.part || state.kind)) { state.part = state.kind = state.who = null; render(); } });

fromHash(); fillList(); render();
