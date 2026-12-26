/* 分布：1つの項目の値ごとの学校数を帯で出す。帯か値を押すと、その値の学校を出す */
import { useStore } from "../store.tsx";
import { DATA_ITEMS, eduBin, eduBinLabels, eduHas, eduHint, eduMedian, eduNumber, eduSource, eduText, eduYear, eduYears } from "../lib/edu.ts";
import { RULE_ITEMS, bySchool, isRule, itemById, pct, prefName, schoolsFor, segTone } from "../lib/model.ts";
import { distPath, trailDist } from "../lib/route.ts";
import { Crumbs, EduShort, PageHead, Pagination, PrefSelect, SchoolRowButtons, ValChip, usePages } from "../components/common.tsx";
import { ReactionCard } from "../components/Reactions.tsx";
import type { DistRoute, Item, School } from "../types.ts";

// 1校を1つの点にして、数値の位置に並べる。点の色は区分の色。同じ位置の点は上に積む。
// 県や時点が違う学校は、段を分ける（混ぜて比べない）。rows は数える範囲の学校
function EduStrip({ item, openValue, rows }: { item: Item; openValue: string; rows: School[] }) {
  const { openSchool } = useStore();
  const edu = item.data;
  if (!edu || !edu.bins) return null;
  const all = rows.filter((row) => eduHas(edu, row));
  if (!all.length) return null;
  const nums = all.map((row) => Number(row.edu[edu.id]));
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const x = (n: number) => (hi > lo ? ((n - lo) / (hi - lo)) * 100 : 50);
  const labels = eduBinLabels(edu);
  const prefs = [...new Set(all.map((row) => row.pref))].sort((a, b) => a - b);
  const lanes = prefs.flatMap((pref) => {
    const own = all.filter((row) => row.pref === pref);
    return (edu.year ? eduYears(edu, own) : [""]).map((year) => ({
      year, own, key: `${pref}-${year}`, name: [prefs.length > 1 ? prefName(pref) : "", year].filter(Boolean).join(" ")
    }));
  });
  const summary = lanes.map(({ year, own, name }) => {
    const median = eduMedian(edu, year, own);
    return `${name ? `${name}の` : ""}${median.n}校の中央値は${eduNumber(edu, median.value)}`;
  }).join("、");
  return (
    <section className="card strip-card" aria-labelledby="strip-h">
      <h2 id="strip-h">数値の並び</h2>
      <p className="strip-lead">1つの点が1校です。点を押すと学校を開きます。{summary}です。</p>
      <div className="strip" aria-hidden="true">
        {lanes.map(({ year, own, key, name }) => {
          const list = own.filter((row) => eduYear(edu, row) === year)
            .sort((a, b) => Number(a.edu[edu.id]) - Number(b.edu[edu.id]) || bySchool(a, b));
          const stack: Record<number, number> = {};
          let top = 0;
          const dots = list.map((row) => {
            const at = x(Number(row.edu[edu.id]));
            const cell = Math.round(at / 1.6);
            const level = (stack[cell] = (stack[cell] || 0) + 1) - 1;
            top = Math.max(top, level);
            const bin = eduBin(edu, row);
            const tone = segTone(bin, labels.indexOf(bin), item);
            const dim = openValue && openValue !== bin;
            return (
              <button
                type="button"
                key={row.id}
                className={`strip-dot ${tone}${dim ? " is-dim" : ""}`}
                style={{ left: `${at.toFixed(2)}%`, bottom: `${level * 9}px` }}
                tabIndex={-1}
                title={`${row.name}　${eduText(edu, row)}`}
                onClick={() => openSchool(row.id)}
              ></button>
            );
          });
          const median = eduMedian(edu, year, own);
          return (
            <div className="strip-row" key={key}>
              {name ? <p className="strip-year">{name}（{list.length}校）</p> : null}
              <div className="strip-plot" style={{ height: `${top * 9 + 22}px` }}>
                <span className="strip-median" style={{ left: `${x(median.value).toFixed(2)}%` }}><span>中央値 {eduNumber(edu, median.value)}</span></span>
                {dots}
              </div>
            </div>
          );
        })}
        <div className="strip-axis"><span>{eduNumber(edu, lo)}</span><span>{eduNumber(edu, hi)}</span></div>
      </div>
      <p className="strip-source">出典：{eduSource(edu, rows)}</p>
    </section>
  );
}

export default function DistView({ state }: { state: DistRoute }) {
  const item = itemById(state.itemId);
  return item ? <ItemDist item={item} state={state} /> : null;
}

function ItemDist({ item, state }: { item: Item; state: DistRoute }) {
  const { go } = useStore();
  const { pref } = state;
  const scope = schoolsFor(item, pref);
  const total = scope.length;
  const parts = item.values.map((value, index) => ({
    value,
    tone: segTone(value, index, item),
    rows: scope.filter((row) => row.values[item.id] === value).sort(bySchool)
  // 学区のような名前の項目は、県ごとに値が違うので、この範囲に無い値を出さない
  })).filter((part) => part.rows.length || !(item.data && item.data.kind === "text"));
  const openPart = parts.find((part) => part.value === state.openValue && part.rows.length);
  const pick = (value: string) => {
    go(distPath(item.id, { pref, openValue: state.openValue === value ? "" : value }), { replace: true });
  };
  const { pageRows, listRef, pager } = usePages(openPart ? openPart.rows : [], state.page, (page) => distPath(item.id, { pref, openValue: state.openValue, page }));
  // 前後の項目は、校則なら校則、学校のデータなら学校のデータの中で動く
  const family = isRule(item) ? RULE_ITEMS : DATA_ITEMS;
  const index = family.findIndex((row) => row.id === item.id);
  const prev = family[index - 1];
  const next = family[index + 1];
  return (
    <>
      <Crumbs items={trailDist(state)} />
      <PageHead eyebrow={item.group} title={item.label} lead={item.data ? eduHint(item.data, scope) : item.hint} />
      <div className="card dist-chart">
        <PrefSelect value={pref} item={item} onChange={(next) => go(distPath(item.id, { pref: next, openValue: state.openValue }), { replace: true })} />
        <p className="dist-total">{total}校の内訳</p>
        <div className="dist-bar" role="group" aria-label={`${item.label}の内訳`}>
          {parts.filter((part) => part.rows.length).map((part) => {
            const n = part.rows.length;
            const on = openPart && openPart.value === part.value;
            return (
              <button
                type="button"
                key={part.value}
                className={`dist-seg ${part.tone}${openPart && !on ? " is-dim" : ""}`}
                style={{ flex: `${n} ${n} 0` }}
                aria-pressed={on ? "true" : "false"}
                aria-label={`${part.value} ${pct(n, total)}%（${n}校）`}
                onClick={() => pick(part.value)}
              >
                {n / total >= 0.12 ? <><span className="dist-seg-name">{part.value}</span><span className="dist-seg-pct">{pct(n, total)}%</span></> : null}
              </button>
            );
          })}
        </div>
        <div className="dist-keys" role="group" aria-label="値を選ぶ">
          {parts.map((part) => {
            const n = part.rows.length;
            const on = openPart && openPart.value === part.value;
            return (
              <button type="button" key={part.value} className={`dist-key ${part.tone}`} aria-pressed={on ? "true" : "false"} disabled={!n} onClick={() => pick(part.value)}>
                <i className="swatch" aria-hidden="true"></i>{part.value} <b>{pct(n, total)}%</b><span className="dist-key-n">（{n}校）</span>
              </button>
            );
          })}
        </div>
      </div>
      {openPart ? (
        <section className="card dist-list paged" aria-labelledby="dist-list-h" tabIndex={-1} ref={listRef}>
          <h2 id="dist-list-h"><ValChip value={openPart.value} />の学校 <span className="h-count">{openPart.rows.length}</span></h2>
          <ul className="school-list">
            {pageRows.map((row) => (
              <li className="school-row" key={row.id}>
                <p>
                  <span className="no">{[row.no || prefName(row.pref), row.course].filter(Boolean).join("・")}</span><br /><strong>{row.name}</strong>
                  {item.data && item.data.bins ? <><br /><EduShort item={item.data} row={row} /></> : null}
                </p>
                <SchoolRowButtons row={row} />
              </li>
            ))}
          </ul>
          <Pagination {...pager} />
        </section>
      ) : <p className="dist-guide">帯か下の値を押すと、その値の学校を表示します。</p>}
      {isRule(item) ? <ReactionCard item={item} /> : <EduStrip item={item} openValue={openPart ? openPart.value : ""} rows={scope} />}
      <nav className="pager" aria-label="ほかの項目">
        {prev ? <button type="button" className="btn sub" onClick={() => go(distPath(prev.id, { pref }))}><span aria-hidden="true">‹ </span>{prev.label}</button> : <span></span>}
        {next ? <button type="button" className="btn sub" onClick={() => go(distPath(next.id, { pref }))}>{next.label}<span aria-hidden="true"> ›</span></button> : <span></span>}
      </nav>
    </>
  );
}
