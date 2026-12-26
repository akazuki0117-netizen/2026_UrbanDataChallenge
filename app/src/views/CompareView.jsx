/* 並べる：最大3校を、学校を列、項目を行にして並べる。横に見どころ、下に学校の基本情報。
 * 校則の無い学校（plain）も並べられる。見どころは、校則のある学校だけで出す */
import { useEffect, useRef } from "react";
import { useStore } from "../store.jsx";
import {
  EDU_GROUP_NAMES, EDU_SHOWN, NO_DATA, eduHas, eduItemOf, eduMedian, eduNumber, eduOtherCourse, eduSourceRows, eduYear
} from "../lib/edu.js";
import { ANA_CHIBA, EDU_SCHOOLS, HOKKAIDO_ROWS, NO_RULE, RULE_ITEMS, SCHOOLS, compareRowById, findPrefName, UNKNOWN, countOf, differItems, differs, findGroups, pct, shortName } from "../lib/model.js";
import { comparePath, trailHome } from "../lib/route.js";
import { CSV_ICON, Crumbs, EduShort, Icon, PageHead, SchoolNameButton, SecHead, ToneChip, jumpTo } from "../components/common.jsx";

const RULE_GROUPS = findGroups(RULE_ITEMS);

// 表の行へ移り、その行の開閉ボタンにフォーカスを置く
function jumpToRow(id) {
  requestAnimationFrame(() => {
    const target = document.getElementById("cmp-r-" + id);
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    const toggle = target.querySelector(".cmp-item");
    if (toggle) toggle.focus({ preventScroll: true });
  });
}

// 見どころ：並べた学校の違いから、見出しを2つまで作る。押すと隣の「項目ごとの比較」の表の行へ移る。
function CompareFacts({ rows }) {
  const { toggleCompareRow } = useStore();
  const differ = differItems(rows);
  const groups = RULE_GROUPS.map((group, index) => ({ ...group, index, n: group.items.filter((item) => differ.includes(item)).length }));
  const most = Math.max(...groups.map((group) => group.n));
  const tops = groups.filter((group) => group.n === most);
  const topText = tops.length === groups.length
    ? "どのジャンルも同じ数"
    : tops.length > 1
      ? `多いのは${tops.map((group) => group.name).join("と")}`
      : `いちばん多いのは${tops[0].name}`;
  // 1校だけが書いていない校則。ほかの学校にも「書いていない」「確かめられない」がある項目は数えない
  const written = (row, item) => ![UNKNOWN, "書いていない"].includes(row.values[item.id]);
  const unwritten = rows
    .map((row) => ({ row, items: differ.filter((item) => row.values[item.id] === "書いていない" && rows.every((other) => other === row || written(other, item))) }))
    .reduce((best, entry) => (entry.items.length > (best ? best.items.length : 0) ? entry : best), null);
  // どの見どころも「数字＋単位 / 何のことか / 内訳（あれば） / 移動先」の同じ形にそろえる
  const facts = [{
    head: "校則が違う項目",
    num: differ.length,
    unit: `項目 / ${RULE_ITEMS.length}`,
    what: differ.length ? topText : "違いが分かる項目はありません",
    lines: [],
    onClick: () => jumpTo(tops.length === 1 ? `cmp-g-${tops[0].index}` : "sec-3"),
    go: tops.length === 1 ? `表の「${tops[0].name}」へ` : "表の先頭へ"
  }];
  if (unwritten) {
    const others = rows.filter((row) => row !== unwritten.row);
    const shown = unwritten.items.slice(0, 3);
    const firstId = unwritten.items[0].id;
    facts.push({
      head: rows.length > 2 ? "ほかの学校は書いている校則" : "片方だけが書いている校則",
      num: unwritten.items.length,
      unit: "項目",
      what: `${shortName(unwritten.row)}は書いていない`,
      lines: shown.map((item) => [item.label, others.map((row) => row.values[item.id]).join("・")])
        .concat(unwritten.items.length > shown.length ? [[`ほか${unwritten.items.length - shown.length}項目`, ""]] : []),
      onClick: () => {
        toggleCompareRow(firstId, true);
        jumpToRow(firstId);
      },
      go: `表の「${unwritten.items[0].label}」へ`
    });
  }
  return (
    <section className="cmp-side" aria-labelledby="sec-2">
      <SecHead title="見どころ" id="sec-2" />
      <div className="facts">
        {facts.map((fact) => (
          <button type="button" className="fact" key={fact.head} onClick={fact.onClick}>
            <span className="fact-head">{fact.head}</span>
            <span className="fact-big">{fact.num}<small>{fact.unit}</small></span>
            <span className="fact-what">{fact.what}</span>
            {fact.lines.length ? (
              <span className="fact-lines">
                {fact.lines.map(([name, value]) => <span className="fact-line" key={name}><span>{name}</span><b>{value}</b></span>)}
              </span>
            ) : null}
            <span className="fact-go">{fact.go}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// 「外す」は校則の比較の見出しだけに出す（onRemove を渡した表）。校則の表が無いときは、学校の基本情報の表に出す
function HeadCells({ rows, onRemove }) {
  return rows.map((row, index) => (
    <th scope="col" key={row.id}>
      <SchoolNameButton row={row}>{shortName(row)}</SchoolNameButton>
      <span className="cmp-head-sub">
        <span className="t-sub">{findPrefName(row.pref)}</span>
        {onRemove ? <button type="button" className="menu-remove cmp-remove" onClick={() => onRemove(row, index)} aria-label={`${row.name}を外す`}>外す</button> : null}
      </span>
    </th>
  ));
}

function CompareTable({ rows, onRemove }) {
  const { go, compareAll, setCompareAll, compareOpen, toggleCompareRow } = useStore();
  const differ = (item) => differs(item, rows);
  const differCount = RULE_ITEMS.filter(differ).length;
  const allDiffer = differCount === RULE_ITEMS.length;
  // 校則のある学校が1校だけのときは、違いを比べられないので、すべての項目を出す
  const comparable = rows.filter((row) => !row.plain).length > 1;
  const showAll = compareAll || !comparable;
  const cell = (item, row, open) => {
    const value = row.values[item.id];
    const count = countOf(item.id, value);
    const place = value === NO_RULE ? "校則は、このサイトに載せていない" : value === UNKNOWN ? "文書を読めた範囲では確かめられない" : value === "書いていない" ? "校則に書いていない" : (row.evidence[item.id] || "場所の記録なし");
    return (
      <td key={row.id}>
        <span className="sr-only">{row.name}：{value}</span>
        <span aria-hidden="true" className="cmp-cell"><ToneChip value={value} /></span>
        {open ? (
          <span className="cmp-more">
            <span>{row.plain ? place : `参照先：${place}`}</span>
            {row.plain ? null : <span>全体：{pct(count, SCHOOLS.length)}%（{count} / {SCHOOLS.length}校）</span>}
          </span>
        ) : null}
      </td>
    );
  };
  const bodies = RULE_GROUPS.map((group, index) => {
    const items = group.items.filter((item) => showAll || differ(item));
    // 出す行がないジャンルは、見出しごと出さない
    if (!items.length) return null;
    return (
      <tbody className="cmp-group" key={group.name}>
        <tr className="cmp-ghead">
          <th scope="rowgroup" colSpan={rows.length + 1} id={`cmp-g-${index}`} className="jump-target">{group.name}</th>
        </tr>
        {items.flatMap((item) => {
          const open = compareOpen.has(item.id);
          const same = comparable && !differ(item);
          const lines = [
            <tr className={`cmp-row${same ? " is-same" : ""}${open ? " is-open" : ""}`} id={`cmp-r-${item.id}`} key={item.id}>
              <th scope="row">
                <button type="button" className="cmp-item" aria-expanded={open ? "true" : "false"} onClick={() => toggleCompareRow(item.id)}><span>{item.label}</span></button>
              </th>
              {rows.map((row) => cell(item, row, open))}
            </tr>
          ];
          if (open) {
            lines.push(
              <tr className="cmp-detail" key={item.id + "-more"}>
                <td colSpan={rows.length + 1}>
                  <button type="button" className="btn sub btn-small" onClick={() => go("dist/" + item.id)}>{item.label}の分布と反応を見る<span aria-hidden="true"> ›</span></button>
                </td>
              </tr>
            );
          }
          return lines;
        })}
      </tbody>
    );
  }).filter(Boolean);
  return (
    <section className="cmp-main" aria-labelledby="sec-3">
      <SecHead title="校則の比較" id="sec-3" />
      <div className="card cmp" style={{ "--cmp-cols": rows.length }}>
        <div className="cmp-tools">
          <button type="button" className="cmp-jump" onClick={() => jumpTo("sec-4")}>学校の基本情報へ<span aria-hidden="true"> ↓</span></button>
          {comparable ? (
            <label className={`cmp-toggle${allDiffer ? " is-off" : ""}`}>
              <input type="checkbox" id="cmp-diff" checked={!compareAll} disabled={allDiffer} onChange={(event) => setCompareAll(!event.target.checked)} /> 違う項目だけ（{differCount} / {RULE_ITEMS.length}）
            </label>
          ) : null}
        </div>
        <table className="cmp-table">
          <thead><tr><th scope="col" className="cmp-corner">項目</th><HeadCells rows={rows} onRemove={onRemove} /></tr></thead>
          {bodies.length ? bodies : <tbody><tr className="cmp-row is-empty"><td colSpan={rows.length + 1}>違いが分かる項目はありません</td></tr></tbody>}
        </table>
      </div>
    </section>
  );
}

// 校則のある学校が1校も無いとき
function NoRules() {
  return (
    <section className="cmp-main" aria-labelledby="sec-3">
      <SecHead title="校則の比較" id="sec-3" />
      <p className="card meta">並べた学校の校則は、このサイトに載せていません。</p>
    </section>
  );
}

function EduCell({ item, row, open }) {
  if (!eduHas(item, row)) {
    const other = eduOtherCourse(item, row);
    const missing = !row.plain ? (row.pref === ANA_CHIBA ? "県の資料に値がない" : "千葉県だけのデータ")
      : !row.data ? "この学校の値は集めていない"
        : HOKKAIDO_ROWS.some((peer) => eduHas(item, peer)) ? "道の資料に値がない" : "北海道では集めていない";
    return (
      <td>
        <span className="sr-only">{row.name}：</span>
        <span className="val val-none">{NO_DATA}</span>
        {open || other ? <span className="cmp-more"><span>{other ? "元のデータは定時制の値だけ" : missing}</span></span> : null}
      </td>
    );
  }
  const peers = item.id === "A04" ? SCHOOLS : EDU_SCHOOLS;
  let more = null;
  if (open && item.bins) {
    const median = eduMedian(item, eduYear(item, row), row.data ? HOKKAIDO_ROWS : undefined);
    more = <span className="cmp-more"><span>{row.data ? "北海道" : "千葉県"}の中央値：{eduNumber(item, median.value)}（{item.year ? `${eduYear(item, row)}の` : ""}{median.n}校）</span></span>;
  } else if (open && !row.plain) {
    const same = peers.filter((other) => eduHas(item, other) && other.edu[item.id] === row.edu[item.id]).length;
    more = <span className="cmp-more"><span>{item.id === "A04" ? "全体" : "千葉県"}：{same} / {peers.length}校</span></span>;
  }
  return (
    <td>
      <span className="sr-only">{row.name}：</span>
      <EduShort item={item} row={row} />
      {more}
    </td>
  );
}

// 数値はほぼ必ず違うので「違う項目だけ」は効かせない。大小の色分け・並べ替え・点数は付けない
function EduTable({ rows, onRemove }) {
  const { go, compareOpen, toggleCompareRow } = useStore();
  return (
    <section className="cmp-edu" aria-labelledby="sec-4">
      <SecHead title="学校の基本情報" id="sec-4" />
      <div className="card cmp" style={{ "--cmp-cols": rows.length }}>
        <table className="cmp-table">
          <thead><tr><th scope="col" className="cmp-corner">項目</th><HeadCells rows={rows} onRemove={onRemove} /></tr></thead>
          {EDU_GROUP_NAMES.map((name) => (
            <tbody className="cmp-group" key={name}>
              <tr className="cmp-ghead"><th scope="rowgroup" colSpan={rows.length + 1}>{name}</th></tr>
              {EDU_SHOWN.filter((item) => item.group === name).map((item) => {
                const key = "edu-" + item.id;
                const open = compareOpen.has(key);
                const years = new Set(rows.filter((row) => eduHas(item, row)).map((row) => eduYear(item, row)));
                const source = open ? eduSourceRows(item, rows) : "";
                const notes = [
                  years.size > 1 ? "学校によって時点が違います" : "",
                  open && item.note ? item.note : "",
                  source ? `出典：${source}` : ""
                ].filter(Boolean);
                return (
                  <tr className={`cmp-row${open ? " is-open" : ""}`} id={`cmp-r-${key}`} key={key}>
                    <th scope="row">
                      <button type="button" className="cmp-item" aria-expanded={open ? "true" : "false"} onClick={() => toggleCompareRow(key)}><span>{item.label}</span></button>
                      {notes.map((note) => <span className="edu-note" key={note}>{note}</span>)}
                      {open && eduItemOf(item) ? (
                        <button type="button" className="t-link edu-note" onClick={() => go("dist/" + item.id)}>{item.label}の分布を見る<span aria-hidden="true"> ›</span></button>
                      ) : null}
                    </th>
                    {rows.map((row) => <EduCell key={row.id} item={item} row={row} open={open} />)}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

export default function CompareView({ state }) {
  const { compareIds, toggleCompare, replaceCompare, go, announce, findMemo, downloadCsv } = useStore();
  // アドレスに学校があればその学校、無ければこのブラウザの一覧。一覧で開いたときは、アドレスにも学校を残す
  const own = !state.ids.length && !state.missing;
  const rows = (own ? compareIds : state.ids).map(compareRowById);
  useEffect(() => {
    if (own && compareIds.length) go(comparePath(compareIds), { replace: true });
  }, [own, compareIds, go]);
  const shared = state.ids.length > 0 && state.ids.slice().sort().join() !== compareIds.slice().sort().join();
  // 表から学校を外す。自分の一覧を見ているときは一覧からも外し、人から届いたアドレスのときはこの画面だけ外す
  const removedAt = useRef(-1);
  const remove = (row, index) => {
    removedAt.current = index;
    const rest = rows.filter((other) => other !== row);
    if (shared) announce(`${row.name}をこの画面から外しました（${rest.length}校）`);
    else toggleCompare(row.id);
    go(comparePath(rest.map((other) => other.id)), { replace: true });
  };
  // 押した「外す」は消えるので、次の「外す」（表がなくなったら本文）へフォーカスを移す
  const shownKey = rows.map((row) => row.id).join();
  useEffect(() => {
    if (removedAt.current < 0) return;
    const buttons = document.querySelectorAll(".cmp-remove");
    const target = buttons[Math.min(removedAt.current, buttons.length - 1)] || document.getElementById("app");
    removedAt.current = -1;
    if (target) target.focus({ preventScroll: true });
  }, [shownKey]);
  const notes = (
    <>
      {state.missing ? <p className="card" role="alert">このアドレスの学校のうち、見つからないものがありました。</p> : null}
      {shared ? (
        <div className="card cmp-shared">
          <p>アドレスで開いた{rows.length}校です。あなたの「並べる」の一覧（{compareIds.length}校）は変わっていません。</p>
          <button type="button" className="btn sub btn-small" onClick={() => replaceCompare(state.ids)}>{compareIds.length ? "一覧をこの学校に入れかえる" : "この学校を一覧に入れる"}</button>
        </div>
      ) : null}
    </>
  );
  const title = rows.length >= 2 ? `${rows.map(shortName).join("・")}を並べる` : "学校比較";
  const trail = trailHome().concat({ label: "学校比較", path: comparePath(rows.map((row) => row.id)) });
  if (rows.length < 2) {
    return (
      <>
        <Crumbs items={trail} />
        <PageHead eyebrow={`${rows.length} / 3校`} title={title} />
        {notes}
        <div className="card">
          <p className="meta"><strong>{rows.length}</strong> / 3</p>
          <div className="row">
            <button type="button" className="btn sub" onClick={() => go("items")}>項目から選ぶ</button>
            <button type="button" className="btn sub" onClick={() => go(findMemo.current.route)}>条件で探す</button>
          </div>
        </div>
      </>
    );
  }
  const ruled = rows.filter((row) => !row.plain);
  // 反応の割合は上部の「反応の全体」だけに出す。比較表の学校の列には、項目ごとの割合を出さない
  return (
    <>
      <Crumbs items={trail} />
      <h1 className="sr-only">{title}</h1>
      {notes}
      <div className="cmp-top">
        <button type="button" className="btn btn-small sub cmp-csv" onClick={() => downloadCsv(rows, `並べた${rows.length}校`)}><Icon d={CSV_ICON} /><span>並べた{rows.length}校をダウンロード（CSV）</span></button>
      </div>
      <div className={`cmp-split${ruled.length > 1 ? "" : " is-single"}`}>
        {ruled.length > 1 ? <CompareFacts rows={ruled} /> : null}
        {ruled.length ? <CompareTable rows={rows} onRemove={remove} /> : <NoRules />}
        <EduTable rows={rows} onRemove={ruled.length ? undefined : remove} />
      </div>
    </>
  );
}
