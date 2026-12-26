/* 並べる：最大3校を、学校を列、項目を行にして並べる。上に反応の全体、横に見どころ、下に学校のデータ */
import { useEffect } from "react";
import { useStore } from "../store.jsx";
import {
  EDU_GROUP_NAMES, EDU_SHOWN, NO_DATA, eduHas, eduItemOf, eduMedian, eduNumber, eduOtherCourse, eduSource, eduYear
} from "../lib/edu.js";
import { ANA_CHIBA, EDU_SCHOOLS, RULE_ITEMS, SCHOOLS, findPrefName, UNKNOWN, countOf, differItems, differs, findGroups, pct, schoolById, shortName } from "../lib/model.js";
import { schoolReaction } from "../lib/reactions.js";
import { comparePath, trailHome } from "../lib/route.js";
import { CSV_ICON, Crumbs, EduShort, Icon, PageHead, SchoolNameButton, SecHead, ToneChip, jumpTo } from "../components/common.jsx";

const RULE_GROUPS = findGroups(RULE_ITEMS);

function AggBar({ row }) {
  const { reactions } = useStore();
  const agg = schoolReaction(row, RULE_ITEMS, reactions);
  const text = agg.total
    ? `${row.name}（見本の数）：このままでいい ${agg.keep}%・見直したい ${agg.revisit}%（${agg.rules}項目・${agg.total}人）`
    : `${row.name}：反応の対象になる決まりなし`;
  const seg = (kind, value, label) => (value ? (
    <span className={`agg-seg is-${kind}`} style={{ flex: `${value} ${value} 0` }} title={text}>
      {value >= 10 ? <span>{value >= 32 ? <span className="agg-word">{label} </span> : null}{value}%</span> : null}
    </span>
  ) : null);
  return (
    <div className="agg-row" role="img" aria-label={text}>
      <span className="agg-name" aria-hidden="true">{shortName(row)}</span>
      {agg.total
        ? <div className="agg-bar" aria-hidden="true">{seg("keep", agg.keep, "このままでいい")}{seg("revisit", agg.revisit, "見直したい")}</div>
        : <div className="agg-bar is-empty" aria-hidden="true"><span>対象なし</span></div>}
      <span className="agg-n" aria-hidden="true">{agg.rules}項目・{agg.total.toLocaleString("ja-JP")}人</span>
    </div>
  );
}

// 人数と割合は見本。実在の学校への評価に見えないよう、見出しと説明に見本と書く
function ReactionCompare({ rows }) {
  return (
    <section aria-labelledby="sec-1">
      <SecHead title="反応の全体（見本）" id="sec-1" />
      <div className="card agg-card">
        <div className="agg-head">
          <p className="agg-lead">学校ごとに、書いてある決まりへの反応を足した割合。<strong>人数と割合は見本で、実際に集めた反応ではありません</strong></p>
          <p className="react-legend agg-legend">
            <span className="is-keep"><i className="swatch" aria-hidden="true"></i>このままでいい</span>
            <span className="is-revisit"><i className="swatch" aria-hidden="true"></i>見直したい</span>
          </p>
        </div>
        <div className="agg-block">
          {rows.map((row) => <AggBar key={row.id} row={row} />)}
        </div>
      </div>
    </section>
  );
}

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
  // 1校だけが書いていない決まり。ほかの学校にも「書いていない」「確かめられない」がある項目は数えない
  const written = (row, item) => ![UNKNOWN, "書いていない"].includes(row.values[item.id]);
  const unwritten = rows
    .map((row) => ({ row, items: differ.filter((item) => row.values[item.id] === "書いていない" && rows.every((other) => other === row || written(other, item))) }))
    .reduce((best, entry) => (entry.items.length > (best ? best.items.length : 0) ? entry : best), null);
  // どの見どころも「数字＋単位 / 何のことか / 内訳（あれば） / 移動先」の同じ形にそろえる
  const facts = [{
    head: "決まりが違う項目",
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
      head: rows.length > 2 ? "ほかの学校は書いている決まり" : "片方だけが書いている決まり",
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

function HeadCells({ rows }) {
  return rows.map((row) => (
    <th scope="col" key={row.id}><SchoolNameButton row={row}>{shortName(row)}</SchoolNameButton><span className="t-sub">{findPrefName(row.pref)}</span></th>
  ));
}

function CompareTable({ rows }) {
  const { go, compareAll, setCompareAll, compareOpen, toggleCompareRow } = useStore();
  const differ = (item) => differs(item, rows);
  const differCount = RULE_ITEMS.filter(differ).length;
  const allDiffer = differCount === RULE_ITEMS.length;
  const cell = (item, row, open) => {
    const value = row.values[item.id];
    const count = countOf(item.id, value);
    const place = value === UNKNOWN ? "文書を読めた範囲では確かめられない" : value === "書いていない" ? "校則に書いていない" : (row.evidence[item.id] || "場所の記録なし");
    return (
      <td key={row.id}>
        <span className="sr-only">{row.name}：{value}</span>
        <span aria-hidden="true" className="cmp-cell"><ToneChip value={value} /></span>
        {open ? (
          <span className="cmp-more">
            <span>根拠：{place}</span>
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
          <button type="button" className="cmp-jump" onClick={() => jumpTo("sec-4")}>学校のデータへ<span aria-hidden="true"> ↓</span></button>
          <label className={`cmp-toggle${allDiffer ? " is-off" : ""}`}>
            <input type="checkbox" id="cmp-diff" checked={!compareAll} disabled={allDiffer} onChange={(event) => setCompareAll(!event.target.checked)} /> 違う項目だけ（{differCount} / {RULE_ITEMS.length}）
          </label>
        </div>
        <table className="cmp-table">
          <thead><tr><th scope="col" className="cmp-corner">項目</th><HeadCells rows={rows} /></tr></thead>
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
        {open || other ? <span className="cmp-more"><span>{other ? "元のデータは定時制の値だけ" : row.pref === ANA_CHIBA ? "県の資料に値がない" : "千葉県だけのデータ"}</span></span> : null}
      </td>
    );
  }
  const peers = item.id === "A04" ? SCHOOLS : EDU_SCHOOLS;
  let more = null;
  if (open && item.bins) {
    const median = eduMedian(item, eduYear(item, row));
    more = <span className="cmp-more"><span>千葉県の中央値：{eduNumber(item, median.value)}（{item.year ? `${eduYear(item, row)}の` : ""}{median.n}校）</span></span>;
  } else if (open) {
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
function EduTable({ rows }) {
  const { go, compareOpen, toggleCompareRow } = useStore();
  return (
    <section className="cmp-edu" aria-labelledby="sec-4">
      <SecHead title="学校のデータ" id="sec-4" />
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
                const notes = [
                  years.size > 1 ? "学校によって時点が違います" : "",
                  open && item.note ? item.note : "",
                  open ? `出典：${eduSource(item)}` : ""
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
  const { compareIds, replaceCompare, go, findMemo, downloadCsv } = useStore();
  // アドレスに学校があればその学校、無ければこのブラウザの一覧。一覧で開いたときは、アドレスにも学校を残す
  const own = !state.ids.length && !state.missing;
  const rows = (own ? compareIds : state.ids).map(schoolById);
  useEffect(() => {
    if (own && compareIds.length) go(comparePath(compareIds), { replace: true });
  }, [own, compareIds, go]);
  const shared = state.ids.length > 0 && state.ids.slice().sort().join() !== compareIds.slice().sort().join();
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
  const title = rows.length >= 2 ? `${rows.map(shortName).join("・")}を並べる` : "学校を並べる";
  const trail = trailHome().concat({ label: "並べる", path: comparePath(rows.map((row) => row.id)) });
  const crossNote = <>項目どうしの関係は、<button type="button" className="t-link" onClick={() => go("analysis")}>分析</button>の「項目をかけ合わせる」で見られます。</>;
  if (rows.length < 2) {
    return (
      <>
        <Crumbs items={trail} />
        <PageHead eyebrow={`${rows.length} / 3校`} title={title} />
        {notes}
        <p className="cmp-lead">選んだ学校（3校まで）の校則を、同じ項目ごとに横に並べて見比べます。{crossNote}</p>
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
        <p className="cmp-lead">学校どうしを、同じ項目ごとに横に並べています。{crossNote}</p>
        <button type="button" className="btn btn-small sub cmp-csv" onClick={() => downloadCsv(rows, `並べた${rows.length}校`)}><Icon d={CSV_ICON} /><span>並べた{rows.length}校をダウンロード（CSV）</span></button>
      </div>
      <ReactionCompare rows={rows} />
      <div className="cmp-split">
        <CompareFacts rows={rows} />
        <CompareTable rows={rows} />
        <EduTable rows={rows} />
      </div>
    </>
  );
}
