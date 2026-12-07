(() => {
  "use strict";
  // ===== 仮のデータ（すべて架空。本番は県の公表資料・国土数値情報・各校の公開情報から作る） =====
  const STATIONS = ["みなと", "中央", "市役所前", "旭が丘", "若葉台", "北野", "森の里", "川沿", "山手", "はなの"];

  // 生活ルール 10項目。値：ok（自由・なし）／ng（禁止・あり）／part（許可制・一部可）／unk（書いていない）
  const RULES = [
    ["jige", "地毛証明の提出", { ok: "求めない", ng: "求める" }],
    ["hair", "髪型の制限（ツーブロックなど）", { ok: "なし", ng: "あり" }],
    ["dye", "染髪・パーマ", { ok: "自由", ng: "禁止" }],
    ["makeup", "化粧", { ok: "自由", ng: "禁止" }],
    ["acc", "ピアス・アクセサリー", { ok: "自由", ng: "禁止" }],
    ["color", "下着・靴下の色の指定", { ok: "なし", ng: "あり" }],
    ["uniform", "制服の選択（性別によらない）", { ok: "選べる", ng: "選べない" }],
    ["phone", "スマホの校内での使用", { ok: "自由", ng: "禁止", part: "一部可" }],
    ["job", "アルバイト", { ok: "自由", ng: "禁止", part: "許可制" }],
    ["club", "部活動の全員加入", { ok: "なし", ng: "あり" }],
  ];
  const RULE_LABEL = Object.fromEntries(RULES.map(r => [r[0], r[1]]));
  const VAL_TEXT = (key, v) => v === "unk" ? "書いていない" : (RULES.find(r => r[0] === key)[2][v] || v);
  const ASK = {
    jige: "地毛が茶色い・くせ毛の場合、届け出（地毛証明）は必要ですか？",
    hair: "髪型（ツーブロックなど）の決まりはありますか？",
    dye: "髪を染める・パーマをかけることについて、決まりはありますか？",
    makeup: "化粧について、決まりや指導はありますか？",
    acc: "ピアスやアクセサリーについて、決まりはありますか？",
    color: "下着や靴下の色の指定はありますか？",
    uniform: "制服（スカート・スラックスなど）は性別によらず選べますか？",
    phone: "スマホは校内でどこまで使えますか？",
    job: "アルバイトはできますか？届け出は必要ですか？",
    club: "部活動は全員入らないといけませんか？",
  };

  const S = (id, name, st, walk, courses, ratio, path, points, learn, rules, events) =>
    ({ id, name, st, walk, courses, ratio, path, points, learn, rules, events });
  const R = (s) => Object.fromEntries(RULES.map((r, i) => [r[0], ({ o: "ok", n: "ng", p: "part", u: "unk" })[s[i]]]));

  const SCHOOLS = [
    S("a", "みなと高校", 0, 10, ["普通科"], 1.42, [82, 10, 2, 6], ["主体的に学び続ける力", "探究活動", "海外の学校との交流"], ["普通科：大学進学に向けた幅広い教科"], R("oounouopno"), ["8/2 学校説明会", "10/18 授業公開"]),
    S("b", "中央商業高校", 1, 7, ["商業科", "情報処理科"], 1.12, [42, 20, 34, 4], ["資格取得", "地域の商店街との連携", "起業家の育成"], ["商業科：簿記・マーケティング", "情報処理科：プログラミング・データ活用", "資格：簿記検定、ITパスポート など"], R("unnnnuuppo"), ["8/9 体験入学", "11/8 学校説明会"]),
    S("c", "市役所前高校", 2, 12, ["普通科"], 1.20, [70, 18, 6, 6], ["部活動と学業の両立", "地域ボランティア", "落ち着いた学習環境"], ["普通科：基礎からていねいに"], R("nnnnnnnnnn"), ["8/23 学校説明会"]),
    S("d", "旭が丘工業高校", 3, 15, ["機械科", "電気科", "情報技術科"], 0.78, [12, 18, 66, 4], ["ものづくりの技術", "企業と連携した実習", "就職に強い"], ["機械科：旋盤・CAD", "電気科：電気工事", "情報技術科：プログラミング", "資格：電気工事士、危険物取扱者 など"], R("ouououuppo"), ["7/26 体験入学", "10/4 学校説明会"]),
    S("e", "若葉台高校", 4, 8, ["普通科"], 0.92, [48, 32, 14, 6], ["一人ひとりに合わせた学び直し", "少人数の授業", "キャリア教育"], ["普通科：学び直しの授業、少人数クラス"], R("ooouuuoupo"), ["8/30 学校説明会", "11/15 個別相談会"]),
    S("f", "北野総合高校", 5, 10, ["総合学科"], 1.55, [65, 22, 8, 5], ["自分で科目を選ぶ", "芸術・国際・情報の系列", "探究"], ["総合学科：100以上の科目から選ぶ"], R("oooooooppo"), ["8/16 学校説明会", "10/25 文化祭"]),
    S("g", "森の里農業高校", 6, 20, ["園芸科", "食品科学科"], 0.48, [10, 30, 56, 4], ["農業と食の専門性", "地域の農家と連携", "スマート農業"], ["園芸科：野菜・花の栽培", "食品科学科：食品加工・衛生", "資格：日本農業技術検定、食品衛生 など"], R("uuuuuuuupu"), ["8/1 体験入学", "9/27 収穫祭"]),
    S("h", "川沿看護福祉高校", 7, 6, ["看護科", "福祉科"], 1.05, [60, 25, 13, 2], ["看護・福祉の専門家を育てる", "病院・施設での実習", "命を大切にする心"], ["看護科：5年一貫で看護師をめざす", "福祉科：介護福祉士をめざす"], R("nnnnnnoopn"), ["8/8 体験入学"]),
    S("i", "山手国際高校", 8, 14, ["普通科", "国際科"], 1.31, [86, 6, 1, 7], ["英語で伝える力", "留学・国際交流", "多様な人と協働する力"], ["国際科：英語・第二外国語", "普通科：大学進学"], R("ooooooouno"), ["8/20 学校説明会", "11/1 オープンスクール"]),
    S("j", "はなの高校", 9, 18, ["普通科"], 0.64, [30, 35, 28, 7], ["地域とつながる学び", "少人数で手厚い指導", "自然体験"], ["普通科：地域探究、少人数クラス"], R("uoouuuuupo"), ["9/6 学校説明会"]),
  ];

  const PREFS = [
    ["hair", "髪型・髪色の自由", (s) => ruleGroup(s, ["jige", "hair", "dye"])],
    ["style", "メイク・アクセOK", (s) => ruleGroup(s, ["makeup", "acc"])],
    ["uniform", "制服を選べる", (s) => ruleGroup(s, ["uniform"])],
    ["phone", "スマホが使える", (s) => ruleGroup(s, ["phone"], true)],
    ["arbeit", "アルバイトできる", (s) => ruleGroup(s, ["job"], true)],
    ["club", "部活は自由参加", (s) => ruleGroup(s, ["club"])],
    ["shikaku", "資格が取れる", (s) => s.learn.some(l => l.startsWith("資格")) ? "ok" : "ng"],
    ["univ", "大学進学", (s) => s.path[0] >= 60 ? "ok" : "ng"],
    ["work", "就職に強い", (s) => s.path[2] >= 30 ? "ok" : "ng"],
  ];
  const JOBS = [
    ["", "まだ決めていない", []],
    ["it", "IT・プログラミング", ["情報処理科", "情報技術科"]],
    ["make", "ものづくり・電気", ["機械科", "電気科"]],
    ["care", "看護・福祉", ["看護科", "福祉科"]],
    ["food", "食・農業", ["園芸科", "食品科学科"]],
    ["biz", "ビジネス・お店", ["商業科"]],
    ["global", "国際・語学", ["国際科"]],
  ];

  // ===== 状態（ブラウザにだけ保存） =====
  const KEY = "pittari-navi-mock";
  let st = { home: 3, range: 3, prefs: [], job: "", saved: [] };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} updateCount(); };

  const app = document.getElementById("app");
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const updateCount = () => { document.getElementById("saved-count").textContent = st.saved.length; };

  function ruleGroup(s, keys, partOk) {
    const vals = keys.map(k => s.rules[k]);
    if (vals.some(v => v === "ng")) return "ng";
    if (vals.some(v => v === "unk")) return "unk";
    if (!partOk && vals.some(v => v === "part")) return "unk";
    return "ok";
  }
  const dist = (s) => Math.abs(s.st - st.home);
  function scoreOf(s) {
    let score = 0; const why = [];
    for (const [k, label, fn] of PREFS) {
      if (!st.prefs.includes(k)) continue;
      const v = fn(s);
      if (v === "ok") { score += 2; why.push(`${label} ○`); }
      else if (v === "unk") { score += 1; why.push(`${label} ？（書いていない）`); }
      else why.push(`${label} ×`);
    }
    const job = JOBS.find(j => j[0] === st.job);
    if (job && job[2].length) {
      const hit = s.courses.filter(c => job[2].includes(c));
      if (hit.length) { score += 3; why.push(`なりたい仕事に合う学科（${hit.join("・")}）`); }
    }
    return { score, why };
  }

  // ===== 画面 =====
  function viewTop() {
    app.innerHTML = `
      <section class="hero">
        <h1>通える範囲に、<br>まだ知らない「ぴったり」がある。</h1>
        <p class="big">最寄り駅と大事にしたいことを選ぶと、通える県立高校が<strong>あなたとの相性の順</strong>に出てきます。<br>人気の順ではありません。</p>
        <p><button type="button" class="btn" id="start">ぴったり診断をはじめる</button></p>
      </section>
      <div class="facts">
        <div class="fact"><b>約半分</b>千葉の県立高校の学科のうち、定員割れの割合</div>
        <div class="fact"><b>約7%</b>定員割れの学校で、1年生のうちにいなくなる生徒の割合</div>
        <div class="fact"><b>14 / 53校</b>地毛証明を求める学校のうち、校則に書いてある学校</div>
      </div>
      <p class="note">上の数字は千葉県の公表資料と県議会の答弁から（詳しくはチームの分析レポート）。このモックの学校はすべて架空です。</p>`;
    document.getElementById("start").onclick = viewDiag;
  }

  function viewDiag() {
    app.innerHTML = `
      <h1>ぴったり診断</h1>
      <p class="lead">保護者の人と一緒に答えてもOK。あとから何度でも変えられます。</p>
      <div class="card">
        <div class="q">1. 最寄り駅は？</div>
        <select id="home" aria-label="最寄り駅">${STATIONS.map((s, i) => `<option value="${i}"${i === st.home ? " selected" : ""}>${esc(s)}駅</option>`).join("")}</select>
        <div class="q">2. 何駅先まで通える？</div>
        <div class="range-row"><input type="range" id="range" min="1" max="6" value="${st.range}" aria-label="通える駅数"><output id="range-out">${st.range}駅</output></div>
        <div class="q">3. 大事にしたいことは？<small>3つまで</small></div>
        <div class="chips" id="prefs">${PREFS.map(p => `<button type="button" class="chip" data-k="${p[0]}" aria-pressed="${st.prefs.includes(p[0])}">${esc(p[1])}</button>`).join("")}</div>
        <div class="q">4. なりたい仕事・興味のある分野は？</div>
        <select id="job" aria-label="なりたい仕事">${JOBS.map(j => `<option value="${j[0]}"${j[0] === st.job ? " selected" : ""}>${esc(j[1])}</option>`).join("")}</select>
        <p style="margin-top:20px"><button type="button" class="btn" id="go">結果を見る</button></p>
      </div>`;
    const ro = document.getElementById("range-out");
    document.getElementById("range").oninput = (e) => { ro.textContent = e.target.value + "駅"; };
    document.getElementById("prefs").onclick = (e) => {
      const b = e.target.closest(".chip"); if (!b) return;
      const on = b.getAttribute("aria-pressed") === "true";
      const n = document.querySelectorAll('#prefs .chip[aria-pressed="true"]').length;
      if (!on && n >= 3) { b.animate([{ transform: "translateX(0)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], 200); return; }
      b.setAttribute("aria-pressed", String(!on));
    };
    document.getElementById("go").onclick = () => {
      st.home = Number(document.getElementById("home").value);
      st.range = Number(document.getElementById("range").value);
      st.prefs = [...document.querySelectorAll('#prefs .chip[aria-pressed="true"]')].map(b => b.dataset.k);
      st.job = document.getElementById("job").value;
      save(); viewResult();
    };
  }

  function mapSvg(inRange) {
    const W = 760, H = 170, x0 = 40, step = (W - 80) / (STATIONS.length - 1), y = 95;
    const lo = Math.max(0, st.home - st.range), hi = Math.min(STATIONS.length - 1, st.home + st.range);
    let g = `<rect class="range" x="${x0 + lo * step - 18}" y="${y - 55}" width="${(hi - lo) * step + 36}" height="105" rx="16"/>`;
    g += `<line class="line" x1="${x0}" y1="${y}" x2="${x0 + (STATIONS.length - 1) * step}" y2="${y}"/>`;
    STATIONS.forEach((s, i) => {
      const x = x0 + i * step;
      g += `<circle class="st${i === st.home ? " home" : ""}" cx="${x}" cy="${y}" r="7"/><text x="${x}" y="${y + 28}" text-anchor="middle">${esc(s)}</text>`;
    });
    SCHOOLS.forEach((s, k) => {
      const x = x0 + s.st * step + (k % 2 ? 10 : -10), yy = y - 30 - (k % 2) * 8;
      const cls = !inRange.has(s.id) ? "pin out" : (s.ratio < 1 ? "pin easy" : "pin");
      g += `<circle class="${cls}" cx="${x}" cy="${yy}" r="8"><title>${esc(s.name)}</title></circle>`;
    });
    return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="通える範囲の地図（仮の路線）">${g}</svg>`;
  }

  function schoolCard(s, r) {
    const saved = st.saved.includes(s.id);
    return `<div class="card school">
      <div>
        <h3>${esc(s.name)}</h3>
        <div class="meta">${esc(STATIONS[s.st])}駅から徒歩${s.walk}分（あなたの駅から${dist(s)}駅）・${esc(s.courses.join("、"))}</div>
        <div class="row" style="margin-top:4px">${s.ratio < 1 ? '<span class="tag easy">入りやすい</span>' : ""}</div>
      </div>
      <div class="score"><b>${r.score}</b><small>相性ポイント</small></div>
      <div class="why"><b>この順の理由：</b>${r.why.length ? esc(r.why.join("、")) : "条件を選ぶと、理由が出ます"}</div>
      <div class="acts row"><button type="button" class="btn" data-open="${s.id}">くわしく見る</button>
        <button type="button" class="btn sub" data-save="${s.id}">${saved ? "保存済み ✓" : "保存する"}</button></div>
    </div>`;
  }

  function viewResult() {
    const inRange = new Set(SCHOOLS.filter(s => dist(s) <= st.range).map(s => s.id));
    const list = SCHOOLS.filter(s => inRange.has(s.id)).map(s => ({ s, r: scoreOf(s) }))
      .sort((a, b) => b.r.score - a.r.score || dist(a.s) - dist(b.s));
    const out = SCHOOLS.filter(s => !inRange.has(s.id));
    app.innerHTML = `
      <h1>${esc(STATIONS[st.home])}駅から通える県立高校：${list.length}校</h1>
      <p class="lead">あなたとの相性の順です。<strong>人気や倍率の順ではありません。</strong></p>
      <div class="card">${mapSvg(inRange)}
        <div class="legend"><span><i style="background:var(--hi)"></i>あなたの駅</span><span><i style="background:var(--main)"></i>通える高校</span><span><i style="background:var(--yel)"></i>入りやすい高校</span><span><i style="background:var(--gray)"></i>範囲の外</span></div>
      </div>
      <div class="row"><button type="button" class="btn sub" id="redo">条件を変える</button></div>
      ${list.map(x => schoolCard(x.s, x.r)).join("")}
      ${out.length ? `<details class="card out-list"><summary>範囲の外の高校（${out.length}校）</summary><p class="note">${out.map(s => `${esc(s.name)}（${dist(s)}駅）`).join("、")}</p></details>` : ""}`;
    document.getElementById("redo").onclick = viewDiag;
    bindActs(viewResult);
  }

  function bindActs(back) {
    app.querySelectorAll("[data-open]").forEach(b => b.onclick = () => viewDetail(b.dataset.open, back));
    app.querySelectorAll("[data-save]").forEach(b => b.onclick = () => { toggleSave(b.dataset.save); back(); });
  }
  function toggleSave(id) { st.saved = st.saved.includes(id) ? st.saved.filter(x => x !== id) : [...st.saved, id]; save(); }

  function viewDetail(id, back) {
    const s = SCHOOLS.find(x => x.id === id);
    const unk = RULES.filter(r => s.rules[r[0]] === "unk");
    const pathLabels = ["大学", "専門学校", "就職", "その他"];
    app.innerHTML = `
      <p><button type="button" class="btn sub" id="back">← もどる</button></p>
      <div class="detail-head"><div><h1>${esc(s.name)}</h1>
        <p class="note">${esc(STATIONS[s.st])}駅から徒歩${s.walk}分（あなたの駅から${dist(s)}駅）・${esc(s.courses.join("、"))}</p></div>
        <button type="button" class="btn" data-save="${s.id}">${st.saved.includes(s.id) ? "保存済み ✓" : "保存する"}</button></div>
      <div class="two">
        <div class="card"><h2>学校が力を入れていること</h2><ul class="points">${s.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
          <p class="note">各校のスクール・ポリシーから（本番）</p></div>
        <div class="card"><h2>学べること</h2><ul class="points">${s.learn.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>
      </div>
      <div class="card"><h2>卒業後の進路（卒業生の割合）</h2><div class="bars">
        ${s.path.map((v, i) => `<div class="barrow"><span>${pathLabels[i]}</span><div class="track"><div class="fill" style="width:${v}%"></div></div><span>${v}%</span></div>`).join("")}
      </div></div>
      <div class="card"><h2>生活のルール</h2>
        <table class="rules"><tbody>${RULES.map(r => { const v = s.rules[r[0]]; const cls = v === "unk" ? "unk" : v === "ng" ? "ng" : "ok";
          return `<tr><th scope="row">${esc(r[1])}</th><td><span class="val ${cls}">${esc(VAL_TEXT(r[0], v))}</span></td></tr>`; }).join("")}</tbody></table>
        <div class="warn">ここに出しているのは、<strong>学校が公開している校則に書いてあるルールだけ</strong>です。実際の指導は、校則に書いていないこともあります。学校説明会で確かめましょう。<br>元のページ：（本番では各校の校則のページへのリンク）</div>
      </div>
      ${unk.length ? `<div class="card"><h2>学校説明会で聞いてみよう（${unk.length}）</h2>${unk.map(r => `<div class="ask">${esc(ASK[r[0]])}</div>`).join("")}</div>` : ""}
      <div class="card"><h2>入りやすさ</h2>
        <p>${s.ratio < 1 ? `<span class="tag easy">入りやすい</span> 今年の志願倍率は ${s.ratio.toFixed(2)}倍でした。` : `今年の志願倍率は ${s.ratio.toFixed(2)}倍でした。`}</p>
        <p class="note">倍率は年によって変わります。相性ポイントには入れていません。</p></div>
      <div class="card"><h2>学校説明会・体験入学</h2><ul class="points">${s.events.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div>`;
    document.getElementById("back").onclick = back;
    app.querySelector("[data-save]").onclick = () => { toggleSave(s.id); viewDetail(id, back); };
    window.scrollTo(0, 0);
  }

  function viewSaved() {
    const list = SCHOOLS.filter(s => st.saved.includes(s.id));
    const asks = [];
    list.forEach(s => RULES.forEach(r => { if (s.rules[r[0]] === "unk") asks.push([s.name, ASK[r[0]]]); }));
    app.innerHTML = `
      <h1>保存した学校（${list.length}）</h1>
      ${list.length ? "" : '<p class="lead">まだありません。診断の結果から「保存する」を押してください。</p>'}
      ${list.map(s => schoolCard(s, scoreOf(s))).join("")}
      ${list.length ? `<div class="card"><h2>説明会のカレンダー</h2><ul class="points">${list.flatMap(s => s.events.map(e => `<li>${esc(e)}（${esc(s.name)}）</li>`)).join("")}</ul></div>` : ""}
      ${asks.length ? `<div class="card"><h2>聞いてみたいことカード（${asks.length}）</h2>${asks.map(a => `<div class="ask"><strong>${esc(a[0])}</strong>：${esc(a[1])}</div>`).join("")}</div>` : ""}`;
    bindActs(viewSaved);
  }

  document.getElementById("go-home").onclick = viewTop;
  document.getElementById("go-saved").onclick = viewSaved;
  updateCount();
  viewTop();
})();
