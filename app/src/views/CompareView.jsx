import { displayValue } from "../lib/display.js";
/* 並べる：最大3校を、学校を列、項目を行にして並べる。横に見どころ、下に学校の基本情報 */
import { useEffect, useRef } from "react";
import { useStore } from "../store.jsx";
import {
  EDU_GROUP_NAMES, EDU_SHOWN, NO_DATA, eduHas, eduItemOf, eduLocal, eduMedian, eduNumber, eduOtherCourse, eduSource, eduYear
} from "../lib/edu.js";
import { RULE_ITEMS, SCHOOLS, UNKNOWN, countOf, differItems, differs, eduPrefsOf, eduSchools, findGroups, findPrefName, pct, schoolById, shortName } from "../lib/model.js";
import { comparePath, distPath, trailHome } from "../lib/route.js";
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

// 校則の差が多い分野と、一部の学校だけで記載を確認できる項目。
function CompareFacts({ rows }) {
  const { toggleCompareRow } = useStore();
  const differ = differItems(rows);
  const groups = RULE_GROUPS.map((group, index) => ({ ...group, index, n: group.items.filter((item) => differ.includes(item)).length }));
  const most = Math.max(...groups.map((group) => group.n));
  const tops = most ? groups.filter((group) => group.n === most) : [];
  // 「記載なし」と確認できる値を分け、元の集計条件を保つ。
  const written = (row, item) => ![UNKNOWN, "書いていない"].includes(row.values[item.id]);
  const unwritten = rows
    .map((row) => ({ row, items: differ.filter((item) => row.values[item.id] === "書いていない" && rows.every((other) => other === row || written(other, item))) }))
    .reduce((best, entry) => (entry.items.length > (best ? best.items.length : 0) ? entry : best), null);
  const openRow = (item) => { toggleCompareRow(item.id, true); jumpToRow(item.id); };
  return (
    <section className="cmp-side" aria-label="比較の概要">
      <div className="facts">
        <div className="fact">
          <span className="fact-head">内容に差異あり</span>
          <span className="fact-big">{differ.length}<small>項目 / {RULE_ITEMS.length}</small></span>
          {tops.length ? <p className="fact-what">顕著な差異：{tops.map((group, index) => <span key={group.name}>{index ? "・" : ""}<button type="button" className="fact-link" onClick={() => jumpTo(`cmp-g-${group.index}`)}>{group.name}</button></span>)}</p> : <p className="fact-what">差異を確認できる項目はありません</p>}
        </div>
        {unwritten ? <div className="fact">
          <span className="fact-head">一部学校にのみ存在</span>
          <p className="fact-what"><strong>{unwritten.items.length}項目：</strong>{unwritten.items.map((item, index) => <span key={item.id}>{index ? "・" : ""}<button type="button" className="fact-link" onClick={() => openRow(item)}>{item.label === "髪型の制限" ? "髪型" : item.label}</button></span>)}</p>
        </div> : null}
      </div>
    </section>
  );
}

// 「外す」は校則の比較の見出しだけに出す（onRemove を渡した表）
function HeadCells({ rows, onRemove }) {
  return rows.map((row, index) => (
    <th scope="col" key={row.id}>
      <SchoolNameButton row={row}>{shortName(row)}</SchoolNameButton>
      <span className="cmp-head-sub">
        <span className="t-sub">{findPrefName(row.pref)}</span>
        {onRemove ? <button type="button" className="menu-remove cmp-remove" onClick={() => onRemove(row, index)} aria-label={`${row.name}を比較から外す`} title={`${row.name}を比較から外す`}>×</button> : null}
      </span>
    </th>
  ));
}

function CompareTable({ rows, onRemove }) {
  const { go, compareAll, setCompareAll, compareOpen, toggleCompareRow } = useStore();
  const differ = (item) => differs(item, rows);
  const differCount = RULE_ITEMS.filter(differ).length;
  const allDiffer = differCount === RULE_ITEMS.length;
  const cell = (item, row, open) => {
    const value = row.values[item.id];
    const count = countOf(item.id, value);
    const place = value === UNKNOWN ? "文書を読めた範囲では確かめられない" : value === "書いていない" ? "記載なし" : (row.evidence[item.id] || "場所の記録なし");
    return (
      <td key={row.id}>
        <span className="sr-only">{row.name}：{displayValue(value)}</span>
        <span aria-hidden="true" className="cmp-cell"><ToneChip value={value} /></span>
        {open ? (
          <span className="cmp-more">
            <span>参照先：{place}</span>
            <span>全体：{pct(count, SCHOOLS.length)}%（{count} / {SCHOOLS.length}校）</span>
          </span>
        ) : null}
      </td>
    );
  };
  const bodies = RULE_GROUPS.map((group, index) => {
    const items = group.items.filter((item) => compareAll || differ(item));
    // 出す行がないジャンルは、見出しごと出さない
    if (!items.length) return null;
    return (
      <tbody className="cmp-group" key={group.name}>
        <tr className="cmp-ghead">
          <th scope="rowgroup" colSpan={rows.length + 1} id={`cmp-g-${index}`} className="jump-target">{group.name}</th>
        </tr>
        {items.flatMap((item) => {
          const open = compareOpen.has(item.id);
          const same = !differ(item);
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
          <label className={`cmp-toggle${allDiffer ? " is-off" : ""}`}>
            <input type="checkbox" id="cmp-diff" checked={!compareAll} disabled={allDiffer} onChange={(event) => setCompareAll(!event.target.checked)} /> 異なる項目のみ表示（{differCount} / {RULE_ITEMS.length}）
          </label>
        </div>
        <table className="cmp-table">
          <thead><tr><th scope="col" className="cmp-corner">項目</th><HeadCells rows={rows} onRemove={onRemove} /></tr></thead>
          {bodies.length ? bodies : <tbody><tr className="cmp-row is-empty"><td colSpan={rows.length + 1}>違いが分かる項目はありません</td></tr></tbody>}
        </table>
      </div>
    </section>
  );
}

function EduCell({ item, row, open }) {
  if (!eduHas(item, row)) {
    const other = eduOtherCourse(item, row);
    return (
      <td>
        <span className="sr-only">{row.name}：</span>
        <span className="val val-none">{NO_DATA}</span>
        {open || other ? <span className="cmp-more"><span>{other ? "元のデータは定時制の値だけ" : item.id === "A04" || eduPrefsOf(item.id).includes(row.pref) ? "資料に値がない" : `${findPrefName(row.pref)}はまだ集めていません`}</span></span> : null}
      </td>
    );
  }
  const peers = item.id === "A04" ? SCHOOLS : eduSchools(row.pref);
  let more = null;
  if (open && item.bins) {
    const median = eduMedian(item, eduYear(item, row), peers);
    more = <span className="cmp-more"><span>{findPrefName(row.pref)}の中央値：{eduNumber(item, median.value)}（{item.year ? `${eduYear(item, row) || "時点不明"}の` : ""}{median.n}校）</span></span>;
  } else if (open) {
    const same = peers.filter((other) => eduHas(item, other) && other.edu[item.id] === row.edu[item.id]).length;
    more = <span className="cmp-more"><span>{item.id === "A04" ? "全体" : findPrefName(row.pref)}：{same} / {peers.length}校</span></span>;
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
function EduTable({ rows }) {
  const { go, compareOpen, toggleCompareRow } = useStore();
  return (
    <section className="cmp-edu" aria-labelledby="sec-4">
      <SecHead title="学校の基本情報" id="sec-4" />
      <div className="card cmp" style={{ "--cmp-cols": rows.length }}>
        <table className="cmp-table">
          <thead><tr><th scope="col" className="cmp-corner">項目</th><HeadCells rows={rows} /></tr></thead>
          {EDU_GROUP_NAMES.map((name) => (
            <tbody className="cmp-group" key={name}>
              <tr className="cmp-ghead"><th scope="rowgroup" colSpan={rows.length + 1}>{name}</th></tr>
              {EDU_SHOWN.filter((item) => item.group === name).map((item) => {
                const key = "edu-" + item.id;
                const open = compareOpen.has(key);
                const years = new Set(rows.filter((row) => eduHas(item, row)).map((row) => eduYear(item, row)));
                const prefs = [...new Set(rows.filter((row) => eduHas(item, row)).map((row) => row.pref))];
                const notes = [
                  prefs.length > 1 && item.kind !== "text" && eduLocal(item) ? "県によって数え方が違います" : "",
                  years.size > 1 ? "学校によって時点が違います" : "",
                  open && item.note ? item.note : "",
                  ...(open && item.id !== "A04" ? prefs.map((pref) => `出典：${eduSource(item, pref)}`) : [])
                ].filter(Boolean);
                return (
                  <tr className={`cmp-row${open ? " is-open" : ""}`} id={`cmp-r-${key}`} key={key}>
                    <th scope="row">
                      <button type="button" className="cmp-item" aria-expanded={open ? "true" : "false"} onClick={() => toggleCompareRow(key)}><span>{item.label}</span></button>
                      {notes.map((note) => <span className="edu-note" key={note}>{note}</span>)}
                      {open && eduItemOf(item) ? (
                        <button type="button" className="t-link edu-note" onClick={() => go(distPath(item.id, "", 1, prefs[0]))}>{item.label}の分布を見る<span aria-hidden="true"> ›</span></button>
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
  const rows = (own ? compareIds : state.ids).map(schoolById);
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
          <p>アドレスで開いた{rows.length}校です。あなたの比較リスト（{compareIds.length}校）は変わっていません。</p>
          <button type="button" className="btn sub btn-small" onClick={() => replaceCompare(state.ids)}>{compareIds.length ? "一覧をこの学校に入れかえる" : "この学校を一覧に入れる"}</button>
        </div>
      ) : null}
    </>
  );
  const title = rows.length >= 2 ? `${rows.map(shortName).join("・")}を比較` : "学校比較";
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
  // 反応の割合は上部の「反応の全体」だけに出す。比較表の学校の列には、項目ごとの割合を出さない
  return (
    <>
      <Crumbs items={trail} />
      <h1 className="sr-only">{title}</h1>
      {notes}
      <div className="cmp-top">
        <button type="button" className="btn btn-small sub cmp-csv" onClick={() => downloadCsv(rows, `並べた${rows.length}校`)}><Icon d={CSV_ICON} /><span>並べた{rows.length}校をダウンロード（CSV）</span></button>
      </div>
      <div className="cmp-split">
        <CompareFacts rows={rows} />
        <CompareTable rows={rows} onRemove={remove} />
        <EduTable rows={rows} />
      </div>
    </>
  );
}
