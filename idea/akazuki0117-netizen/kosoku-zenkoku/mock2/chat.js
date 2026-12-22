/* 右下のチャット。質問は外へ送らず、この画面にあるデータ（ITEMS・SCHOOLS）から答える。
 * 答えるのは、項目の分布、学校の値と根拠の場所、画面の使い方だけ。校則の良し悪し、順位、おすすめは答えない。
 * 学校のデータ（生徒数・倍率・進路など）も、区分ごとの学校数と、学校ごとの値で答える。数値の大きい順の一覧は出さない。
 * 履歴と開いているかどうかは、このタブの中だけ（sessionStorage）に残す。script.js の後に読み込む。 */
(function () {
  "use strict";

  const LOG_KEY = "kosoku-chat-log";
  const OPEN_KEY = "kosoku-chat-open";
  const WAIT_MS = 400;
  const NARROW = window.matchMedia("(max-width: 720px)");
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)");

  const QUICK = [
    "何ができるサイト？",
    "地毛証明の分布",
    "スマホが禁止の学校",
    "倍率の分布",
    "学校を並べるには",
    "「書いていない」とは"
  ];

  // 項目ごとの言いかえ。ラベルそのものに加えて、ここにある言葉でも項目を見つける
  const ALIASES = {
    reason_stated: ["理由", "背景"],
    revision_procedure: ["見直す手続き", "見直しの手続き", "改正", "変える手続き"],
    student_voice: ["生徒が関わる", "生徒会", "生徒の意見", "生徒参加"],
    penalty_stated: ["違反", "罰", "処分", "指導・措置", "ペナルティ"],
    jige_shomei: ["地毛"],
    hair_dye: ["染髪", "髪を染め", "茶髪", "脱色", "パーマ", "カラー"],
    black_dye: ["黒染め", "黒く染め", "染め直"],
    hairstyle: ["髪型", "ツーブロック", "髪の長さ"],
    underwear_color: ["下着"],
    socks_shoes: ["靴下", "靴", "ソックス"],
    cold_wear: ["防寒", "コート", "マフラー", "カーディガン"],
    uniform_choice: ["制服", "スラックス", "スカート", "性別"],
    makeup: ["化粧", "メイク", "リップ"],
    accessories: ["ピアス", "アクセサリー", "ネックレス", "指輪"],
    smartphone: ["スマホ", "スマートフォン", "携帯", "ケータイ"],
    part_time_job: ["アルバイト", "バイト"],
    motorbike: ["バイク", "原付", "二輪", "免許"],
    club_required: ["部活動の全員", "全員加入", "部活に入らなければ"],
    // 学校のデータ（edu.js）
    A14: ["学区", "通学区域"],
    A08: ["課程", "定時制"],
    C05: ["ssh", "スーパーサイエンス"],
    C06: ["重点校", "進学指導重点"],
    B01: ["生徒数", "生徒の数", "何人"],
    B04: ["女子の割合", "女子生徒", "男女比", "男女の割合"],
    B08: ["教員1人", "先生1人", "教員一人", "先生一人"],
    C02: ["募集人員", "募集人数", "定員"],
    C04: ["倍率", "競争率"],
    D03: ["大学進学", "進学率", "大学に"],
    D05: ["専修学校", "専門学校"],
    D06: ["就職"],
    D08: ["加入率", "部活の加入", "部活動の加入", "部活"]
  };

  // ---- 状態 ----------------------------------------------------------------

  function messageOk(m) {
    if (!m || typeof m !== "object") return false;
    if (m.role === "guide") return true;
    if (m.role === "user") return typeof m.text === "string";
    return m.role === "bot" && Array.isArray(m.lines) && (!m.links || Array.isArray(m.links));
  }

  function loadLog() {
    try {
      const list = JSON.parse(sessionStorage.getItem(LOG_KEY) || "null");
      if (Array.isArray(list) && list.length && list.every(messageOk)) return list;
    } catch (error) {
      /* 読めなければ案内から始める */
    }
    return [{ role: "guide" }];
  }

  function saveLog() {
    try {
      sessionStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-60)));
    } catch (error) {
      /* 残せなくても、この画面の間は動く */
    }
  }

  function loadOpen() {
    try {
      return sessionStorage.getItem(OPEN_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function saveOpen() {
    try {
      sessionStorage.setItem(OPEN_KEY, open ? "1" : "0");
    } catch (error) {
      /* 残せなくても動く */
    }
  }

  let log = loadLog();
  let open = loadOpen();
  let busy = false;
  let waitId = 0;

  // ---- 質問を読む（純関数） --------------------------------------------------

  function norm(text) {
    return String(text).normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  }

  function findItems(q) {
    const hits = [];
    ITEMS.forEach((item) => {
      const words = [item.label].concat(ALIASES[item.id] || []);
      let best = -1;
      words.forEach((word) => {
        const at = q.indexOf(norm(word));
        if (at >= 0 && (best < 0 || at < best)) best = at;
      });
      if (best >= 0) hits.push({ item, at: best });
    });
    // 「黒染め」は「染め」も含むので、より長く当たった項目を残すため、黒く染め直す指導を優先する
    if (hits.some((h) => h.item.id === "black_dye")) {
      const rest = hits.filter((h) => h.item.id !== "hair_dye" || /染髪|茶髪|脱色|パーマ|カラー/.test(q));
      return rest.sort((a, b) => a.at - b.at).map((h) => h.item);
    }
    return hits.sort((a, b) => a.at - b.at).map((h) => h.item);
  }

  // 長い名前から見る（「市川東」を「市川」に、「柏の葉」を「柏」に取り違えない）。
  // 「千葉県」「千葉の高校」は県のこととして読み、1文字の学校名は「柏高校」「柏のスマホ」の形だけ拾う
  function findSchools(q) {
    let rest = q.replace(/千葉(?=県|の(学校|高校|校則))/g, "　");
    const hits = SCHOOLS.filter((row) => new RegExp(`(^|\\D)${row.no}(?!\\d)`).test(q));
    SCHOOLS.slice().sort((a, b) => b.short.length - a.short.length).forEach((row) => {
      const short = norm(row.short);
      const found = short.length > 1
        ? rest.includes(short)
        : new RegExp(`(^|[^一-龠])${short}(高校|高等学校|の|は|$)`).test(rest);
      if (!found) return;
      rest = rest.split(short).join("　");
      if (!hits.includes(row)) hits.push(row);
    });
    return hits;
  }

  function findValue(item, q) {
    // 長い値から見る（「一部可」と「一部」、「求めない」と「求める」を取り違えない）
    return item.values.slice().sort((a, b) => b.length - a.length).find((value) => q.includes(norm(value))) || "";
  }

  function itemPath(item) {
    return `#/dist/${item.id}`;
  }

  function findHref(item, value) {
    return `#/${findPath({ [item.id]: [value] }, "")}`;
  }

  function schoolList(rows) {
    const names = rows.slice(0, 10).map(shortName).join("、");
    return rows.length > 10 ? `${names} ほか${rows.length - 10}校` : names;
  }

  function sharesLine(item) {
    const parts = item.values
      .map((value) => ({ value, count: countOf(item.id, value) }))
      .filter((part) => part.count > 0)
      .map((part) => `${part.value} ${part.count}校`);
    return `${SCHOOLS.length}校のうち、${parts.join("・")}です。`;
  }

  function answerItem(item, q) {
    const value = findValue(item, q);
    if (value) {
      const rows = matchingSchools({ [item.id]: [value] });
      return {
        lines: rows.length
          ? [`「${item.label}」が「${value}」の学校は、${SCHOOLS.length}校のうち${rows.length}校です（${schoolList(rows)}）。`]
          : [`「${item.label}」が「${value}」の学校は、${SCHOOLS.length}校の中にはありません。`],
        links: [
          rows.length ? { label: "この条件で探す", href: findHref(item, value) } : null,
          { label: `「${item.label}」の分布を見る`, href: itemPath(item) }
        ].filter(Boolean)
      };
    }
    const lines = [`「${item.label}」は、${sharesLine(item)}`, item.hint];
    if (item.data) lines.push("数値の大きい順の一覧や順位は出していません。分布の画面で、1校ずつの位置を見られます。");
    if (item.values.includes("書いていない")) lines.push("「書いていない」は、自由という意味ではありません。文書に書かれていない、という値です。");
    if (item.standard) lines.push(`外の基準：${item.standard.text}（${item.standard.source}）`);
    return { lines, links: [{ label: "分布を見る", href: itemPath(item) }] };
  }

  function answerSchoolData(row, item) {
    const edu = item.data;
    const marks = eduMarks(edu, row);
    const lines = eduHas(edu, row)
      ? [`${row.name}の「${item.label}」は${eduText(edu, row)}${marks.length ? `（${marks.join("・")}）` : ""}です。`, `出典：${eduSource(edu)}`]
      : [`${row.name}の「${item.label}」は、${eduOtherCourse(edu, row) ? "公表値が定時制のものだけなので、出していません" : "県の資料に値がありません"}。`];
    return {
      lines,
      links: [
        { label: "学校を開く", href: `#/school/${row.id}` },
        { label: `「${item.label}」の分布を見る`, href: `#/dist/${item.id}/${encodeURIComponent(row.values[item.id])}` }
      ]
    };
  }

  function answerSchoolItem(row, item) {
    if (item.data) return answerSchoolData(row, item);
    const value = row.values[item.id];
    const where = row.evidence[item.id];
    const lines = [`${row.name}の「${item.label}」は「${value}」です。`];
    if (!isKnown(value)) lines.push("校則の文書が見つからないか、一部しか読めず、読めた範囲にありませんでした。決まりがないという意味ではありません。");
    else lines.push(where ? `根拠の場所：${row.docTitle} ${where}` : "文書の中に、この項目にあたる箇所はありません。");
    return {
      lines,
      links: [
        { label: "学校を開く", href: `#/school/${row.id}` },
        { label: `「${item.label}」の分布を見る`, href: `#/dist/${item.id}/${encodeURIComponent(value)}` }
      ]
    };
  }

  function answerSchool(row) {
    const revised = /^\d/.test(row.docRevised || "") ? `（${row.docRevised} 改定）` : "（改定日は書いていない）";
    if (!row.docUrls.length) {
      return {
        lines: [`${row.name}は、県の一覧からたどった先に校則の文書が見つかりませんでした（確認日 ${row.checkedOn}）。`],
        links: [{ label: "学校を開く", href: `#/school/${row.id}` }]
      };
    }
    return {
      lines: [
        `${row.name}の文書は「${row.docTitle}」${revised}です。`,
        `校則${RULE_ITEMS.length}項目と、学校のデータ${DATA_ITEMS.length}項目を同じ形で見られます。項目名といっしょに聞くと、その値を答えます（例：「${shortName(row)}のスマホ」「${shortName(row)}の倍率」）。`
      ],
      links: [{ label: "学校を開く", href: `#/school/${row.id}` }]
    };
  }

  const TOPICS = [
    {
      test: /おすすめ|オススメ|いい学校|良い学校|一番|ランキング|順位|ゆるい|厳しい|きびしい|どこがいい|偏差値|入りやすい|難しい|上位|トップ/,
      answer: () => ({
        lines: [
          "学校の順位やおすすめは出していません。校則の良し悪しも決めません。偏差値も扱っていません。",
          "トップの画面で気になる項目から学校を絞るか、「並べる」で最大3校を同じ項目で並べて、自分で見比べてください。"
        ],
        links: [{ label: "条件で探す", href: "#/find" }]
      })
    },
    {
      test: /書いていない|書いてない|あいまい|曖昧|確かめられない|データなし/,
      answer: () => ({
        lines: [
          "「書いていない」は、その項目にあたる決まりが文書に書かれていない、という値です。自由という意味ではありません。書かれていなくても、実際には指導していることがあります。",
          "「あいまい」は、「高校生らしい」など、具体的でない書き方の値です。",
          "「確かめられない」は、文書が見つからないか、一部しか読めず、読めた範囲になかった、という値です。",
          "学校のデータの「データなし」は、県の資料にその学校の値がない、という意味です。"
        ],
        links: [{ label: "項目の一覧を見る", href: "#/items" }]
      })
    },
    {
      test: /並べ|比べ|比較/,
      answer: () => ({
        lines: [
          "学校の画面やトップの学校一覧で「並べる」を押すと、最大3校まで入ります。",
          "ヘッダーの「並べる」から一覧を開き、2校以上で「並べて見る」を押すと、学校を列、項目を行にした表が出ます。校則は、はじめは値が違う項目だけを出します。その下に、生徒数や倍率、進路などの学校のデータも並びます。"
        ],
        links: [{ label: "並べる学校を探す", href: "#/find" }]
      })
    },
    {
      test: /探|条件|絞/,
      answer: () => ({
        lines: [
          "トップの画面で項目と値を選ぶと、選んだ項目をすべて満たす学校が出ます。同じ項目で値を複数選ぶと、どれかに当てはまる学校が出ます。",
          "選んだ条件は画面のアドレスに残るので、そのまま人に送れます。"
        ],
        links: [{ label: "トップを開く", href: "#/find" }]
      })
    },
    {
      test: /反応|このままでいい|見直したい|投票|押す/,
      answer: () => ({
        lines: [
          "「地毛証明＝求める」のような、項目と値の組み合わせに「このままでいい」「見直したい」を押せます。押したあと、その項目の分布の画面で、ほかの人の割合が見られます。",
          "ほかの人の人数と割合は見本で、実際に集めた反応ではありません。学校の校則1つずつには押せません。押した記録は、このブラウザにだけ残ります。"
        ],
        links: [{ label: "項目の一覧を見る", href: "#/items" }]
      })
    },
    {
      test: /実在|本物|本当|データ|出典|どこから|見本|ダミー/,
      answer: () => ({
        lines: [
          `${new Set(SCHOOLS.map((row) => row.pref)).size}都道府県の公立高校（全日制）${SCHOOLS.length}校の、公開されている校則をもとにしたデータです。千葉は校則データ ${SCHOOL_DATA_VERSION}、千葉以外は AI の下書き（人の確認前）です。`,
          "値は、AI の下書きを公開文書と照らし合わせたもので、人がすべてを読み直してはいません。正しくは各校の文書で確かめてください。校則の本文は載せず、掲載先へリンクします。",
          "生徒数・入試・進路などの学校のデータは、千葉県教育委員会の公表値（教育便覧、志願者確定数、地域協議会の基礎資料など）を整理したものです。項目ごとの出典と時点は、分布の画面に書いています。",
          "「このままでいい」「見直したい」の人数と割合は見本です。"
        ],
        links: [{ label: "千葉県の校則一覧", href: LIST_URL, external: true }]
      })
    },
    {
      test: /項目|ジャンル|何を|一覧/,
      answer: () => {
        const groups = [...new Set(ITEMS.map((item) => item.group))];
        return {
          lines: [
            `校則${RULE_ITEMS.length}項目と学校のデータ${DATA_ITEMS.length}項目が、${groups.length}つのジャンルに分かれています。`,
            groups.map((g) => `${g}：${ITEMS.filter((item) => item.group === g).map((item) => item.label).join("、")}`).join("\n")
          ],
          links: [{ label: "項目の一覧を見る", href: "#/items" }]
        };
      }
    },
    {
      test: /何ができ|使い方|どう使|はじめ|初め|このサイト|ヘルプ|help/,
      answer: () => ({
        lines: [
          "全国の公立高校の校則を、同じ項目・同じ言葉にそろえて見比べるサイトです（いまは集まった県だけ）。",
          "「項目」で1つ選ぶと、値ごとの学校数が見えます。生徒数・倍率・進路などの学校のデータも、同じように見られます。トップの画面で条件に合う学校を出し、「並べる」で最大3校を横に並べられます。",
          "ここでは、項目名や学校名を入れると、分布や値をお答えします。"
        ],
        links: [{ label: "項目の一覧を見る", href: "#/items" }]
      })
    },
    {
      test: /^(こんにちは|こんばんは|おはよう|はじめまして|ありがとう|どうも)/,
      answer: () => ({ lines: ["どういたしまして。項目名（地毛証明、スマホ、アルバイトなど）か、学校名を入れてください。"], links: [] })
    }
  ];

  function fallback() {
    const examples = ["地毛証明", "スマホ", "アルバイト", "下着の色"];
    return {
      lines: [
        "すみません、この質問にはお答えできませんでした。ここでは、この画面にあるデータから、項目の分布や学校の値を答えます。",
        `項目名（${examples.join("、")}など）や、学校名（${schoolList(SCHOOLS.slice(0, 3))}など）を入れてみてください。`,
        "入力した質問は、どこにも送っていません。"
      ],
      links: [{ label: "項目の一覧を見る", href: "#/items" }]
    };
  }

  function answer(text) {
    const q = norm(text);
    const items = findItems(q);
    const schools = findSchools(q);
    if (schools.length && items.length) return answerSchoolItem(schools[0], items[0]);
    if (items.length && !/並べ|比べ|比較/.test(q)) {
      const first = answerItem(items[0], q);
      if (items.length > 1) first.lines.push(`ほかに「${items.slice(1, 3).map((item) => item.label).join("」「")}」も見つかりました。1つずつ聞くと、分布を答えます。`);
      return first;
    }
    if (schools.length) return answerSchool(schools[0]);
    const topic = TOPICS.find((t) => t.test.test(text.normalize("NFKC")));
    return topic ? topic.answer() : fallback();
  }

  // ---- 画面 ----------------------------------------------------------------

  const root = document.createElement("div");
  root.className = "chat";
  root.innerHTML = `
    <section class="chat-panel" id="chat-panel" role="dialog" aria-labelledby="chat-title" hidden>
      <header class="chat-head">
        <h2 id="chat-title"><button type="button" class="chat-title" data-chat-guide aria-label="案内をもう一度出す">KOSOKU に聞く</button></h2>
        <button type="button" class="chat-close" data-chat-close aria-label="閉じる">×</button>
      </header>
      <div class="chat-log" role="log" aria-live="polite" aria-relevant="additions"></div>
      <form class="chat-form">
        <label class="sr-only" for="chat-input">質問</label>
        <input id="chat-input" type="text" autocomplete="off" enterkeyhint="send" maxlength="200" placeholder="例：アルバイトが許可制の学校">
        <button type="submit" class="chat-send" aria-label="送る">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 11.5 20.5 4 14 20.5l-3-7.2Z M11 13.3 20.5 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
        </button>
      </form>
    </section>
    <button type="button" class="chat-launcher" aria-controls="chat-panel" aria-expanded="false">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5h16v10H9.5L5 19.5v-4H4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      <span>質問する</span>
    </button>`;
  document.body.appendChild(root);

  const panel = root.querySelector(".chat-panel");
  const logEl = root.querySelector(".chat-log");
  const form = root.querySelector(".chat-form");
  const input = root.querySelector("#chat-input");
  const sendBtn = root.querySelector(".chat-send");
  const launcher = root.querySelector(".chat-launcher");

  function guideHtml() {
    return `
      <div class="chat-msg is-bot chat-guide">
        <p>校則の項目や学校について、この画面のデータからお答えします。</p>
        <p>項目名（地毛証明、スマホなど）や学校名を、下の欄に入れてください。よくある質問は、ここから選べます。</p>
        <div class="chat-quick">
          ${QUICK.map((text) => `<button type="button" data-chat-quick="${esc(text)}">${esc(text)}</button>`).join("")}
        </div>
      </div>`;
  }

  function msgHtml(m) {
    if (m.role === "guide") return guideHtml();
    if (m.role === "user") return `<p class="chat-msg is-user"><span class="sr-only">あなた：</span>${esc(m.text)}</p>`;
    const links = (m.links || []).map((link) => link.external
      ? `<a href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">${esc(link.label)}</a>`
      : `<a href="${esc(link.href)}" data-chat-go>${esc(link.label)}</a>`).join("");
    return `
      <div class="chat-msg is-bot">
        <span class="sr-only">KOSOKU：</span>
        ${m.lines.map((line) => `<p>${esc(line).replace(/\n/g, "<br>")}</p>`).join("")}
        ${links ? `<div class="chat-links">${links}</div>` : ""}
      </div>`;
  }

  function paint() {
    logEl.innerHTML = log.map(msgHtml).join("")
      + (busy ? `<div class="chat-wait" role="status"><span class="chat-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="sr-only">答えを用意しています</span></div>` : "");
    logEl.setAttribute("aria-busy", busy ? "true" : "false");
    input.disabled = busy;
    sendBtn.disabled = busy;
    logEl.querySelectorAll("[data-chat-quick]").forEach((btn) => { btn.disabled = busy; });
  }

  function stick() {
    logEl.scrollTop = logEl.scrollHeight;
  }

  function setOpen(next, focusInput) {
    open = next;
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", open ? "true" : "false");
    root.classList.toggle("is-open", open);
    saveOpen();
    if (open) {
      paint();
      stick();
      if (focusInput) input.focus();
    }
  }

  function ask(text) {
    const q = text.trim();
    if (!q || busy) return;
    log.push({ role: "user", text: q });
    busy = true;
    saveLog();
    paint();
    stick();
    waitId = setTimeout(() => {
      waitId = 0;
      const a = answer(q);
      log.push({ role: "bot", lines: a.lines, links: a.links });
      busy = false;
      saveLog();
      paint();
      stick();
      input.focus();
    }, REDUCED.matches ? 0 : WAIT_MS);
  }

  launcher.addEventListener("click", () => setOpen(!open, true));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value;
    input.value = "";
    ask(text);
  });

  panel.addEventListener("click", (event) => {
    const quick = event.target.closest("[data-chat-quick]");
    if (quick) {
      ask(quick.dataset.chatQuick);
      return;
    }
    if (event.target.closest("[data-chat-close]")) {
      setOpen(false);
      launcher.focus();
      return;
    }
    if (event.target.closest("[data-chat-guide]")) {
      log.push({ role: "guide" });
      saveLog();
      paint();
      const guides = logEl.querySelectorAll(".chat-guide");
      guides[guides.length - 1].scrollIntoView({ block: "start" });
      return;
    }
    // 画面内のリンクは、そのまま移動する。狭い画面ではチャットが画面を隠すので閉じる
    if (event.target.closest("[data-chat-go]") && NARROW.matches) setOpen(false);
  });

  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    setOpen(false);
    launcher.focus();
  });

  window.addEventListener("pagehide", () => {
    if (waitId) clearTimeout(waitId);
  });

  // 読み込みの途中で閉じたなどで、質問だけ残っていたら答えを足す
  if (log.length && log[log.length - 1].role === "user") {
    const a = answer(log[log.length - 1].text);
    log.push({ role: "bot", lines: a.lines, links: a.links });
  }
  saveLog();
  paint();
  setOpen(open, false);
})();
