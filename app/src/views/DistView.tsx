/* 分布：1つの項目の値ごとの学校数を帯で出す。帯か値を押すと、その値の学校を出す */
import { useStore } from "../store.tsx";
import { DATA_ITEMS, eduBin, eduBinLabels, eduHas, eduMedian, eduNumber, eduSource, eduText, eduYear, eduYears } from "../lib/edu.ts";
import { RULE_ITEMS, SCHOOLS, isRule, itemById, pct, segTone } from "../lib/model.ts";
import { distPath, trailDist } from "../lib/route.ts";
import { Crumbs, EduShort, PageHead, Pagination, SchoolRowButtons, ValChip, usePages } from "../components/common.tsx";
import { ReactionCard } from "../components/Reactions.tsx";
import type { DistRoute, Item } from "../types.ts";

// 1校を1つの点にして、数値の位置に並べる。点の色は区分の色。同じ位置の点は上に積む。
// 時点が違う学校は、時点ごとに段を分ける（混ぜて比べない）
function EduStrip({ item, openValue }: { item: Item; openValue: string }) {
  const { openSchool } = useStore();
  const edu = item.data;
  if (!edu || !edu.bins) return null;
  const all = SCHOOLS.filter((row) => eduHas(edu, row));
  const nums = all.map((row) => Number(row.edu[edu.id]));
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const x = (n: number) => (hi > lo ? ((n - lo) / (hi - lo)) * 100 : 50);
  const labels = eduBinLabels(edu);
  const years = edu.year ? eduYears(edu) : [""];
  const summary = years.map((year) => {
    const median = eduMedian(edu, year);
    return `${year ? `${year}の` : ""}${median.n}校の中央値は${eduNumber(edu, median.value)}`;
  }).join("、");
  return (
    <section className="card strip-card" aria-labelledby="strip-h">
      <h2 id="strip-h">数値の並び</h2>
      <p className="strip-lead">1つの点が1校です。点を押すと学校を開きます。{summary}です。</p>
      <div className="strip" aria-hidden="true">
        {years.map((year) => {
          const list = all.filter((row) => eduYear(edu, row) === year)
            .sort((a, b) => Number(a.edu[edu.id]) - Number(b.edu[edu.id]) || a.no.localeCompare(b.no));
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
          const median = eduMedian(edu, year);
          return (
            <div className="strip-row" key={year}>
              {year ? <p className="strip-year">{year}（{list.length}校）</p> : null}
              <div className="strip-plot" style={{ height: `${top * 9 + 22}px` }}>
                <span className="strip-median" style={{ left: `${x(median.value).toFixed(2)}%` }}><span>中央値 {eduNumber(edu, median.value)}</span></span>
                {dots}
              </div>
            </div>
          );
        })}
        <div className="strip-axis"><span>{eduNumber(edu, lo)}</span><span>{eduNumber(edu, hi)}</span></div>
      </div>
      <p className="strip-source">出典：{eduSource(edu)}</p>
    </section>
  );
}

export default function DistView({ state }: { state: DistRoute }) {
  const item = itemById(state.itemId);
  return item ? <ItemDist item={item} state={state} /> : null;
}

function ItemDist({ item, state }: { item: Item; state: DistRoute }) {
  const { go } = useStore();
  const total = SCHOOLS.length;
  const parts = item.values.map((value, index) => ({
    value,
    tone: segTone(value, index, item),
    rows: SCHOOLS.filter((row) => row.values[item.id] === value)
      .slice()
      .sort((a, b) => a.no.localeCompare(b.no, "ja"))
  }));
  const openPart = parts.find((part) => part.value === state.openValue && part.rows.length);
  const pick = (value: string) => {
    go(distPath(state.itemId, state.openValue === value ? "" : value), { replace: true });
  };
  const { pageRows, listRef, pager } = usePages(openPart ? openPart.rows : [], state.page, (page) => distPath(state.itemId, state.openValue, page));
  // 前後の項目は、校則なら校則、学校のデータなら学校のデータの中で動く
  const family = isRule(item) ? RULE_ITEMS : DATA_ITEMS;
  const index = family.findIndex((row) => row.id === item.id);
  const prev = family[index - 1];
  const next = family[index + 1];
  return (
    <>
      <Crumbs items={trailDist(state)} />
      <PageHead eyebrow={item.group} title={item.label} lead={item.hint} />
      <div className="card dist-chart">
        <p className="dist-total">千葉県立高校{total}校の内訳</p>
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
                  <span className="no">{row.no}・{row.course}</span><br /><strong>{row.name}</strong>
                  {item.data && item.data.bins ? <><br /><EduShort item={item.data} row={row} /></> : null}
                </p>
                <SchoolRowButtons row={row} />
              </li>
            ))}
          </ul>
          <Pagination {...pager} />
        </section>
      ) : <p className="dist-guide">帯か下の値を押すと、その値の学校を表示します。</p>}
      {isRule(item) ? <ReactionCard item={item} /> : <EduStrip item={item} openValue={openPart ? openPart.value : ""} />}
      <nav className="pager" aria-label="ほかの項目">
        {prev ? <button type="button" className="btn sub" onClick={() => go("dist/" + prev.id)}><span aria-hidden="true">‹ </span>{prev.label}</button> : <span></span>}
        {next ? <button type="button" className="btn sub" onClick={() => go("dist/" + next.id)}>{next.label}<span aria-hidden="true"> ›</span></button> : <span></span>}
      </nav>
    </>
  );
}
