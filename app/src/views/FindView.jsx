/* 検索：全国のすべての高校を、場所（地方 → 都道府県 → 市区町村）・学校名と、項目 × 値の条件で絞る。
 * 校則の値があるのは、校則を載せている県（RULE_PREFS）だけ。選んだ条件はアドレスに残す。
 * 一覧は都道府県ごとに分ける。都道府県も学校名も絞っていないときは畳んでおき、絞ったあとは20校ずつのページにする */
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useStore } from "../store.jsx";
import {
  CITY_FILTER, FIND_PREFS, FIND_ROWS, ITEMS, PREF_FILTER, REGIONS, REGION_FILTER, SCHOOLS,
  findCitiesOf, findCity, findGroups, findPrefName, findSchoolRows, isRule, itemById, regionOf, revisedText
} from "../lib/model.js";
import { FIND_LIMIT, comparePath, countPicks, findPath, trailFind } from "../lib/route.js";
import { CsvButton, Crumbs, EduShort, Pagination, SchoolNameButton, SchoolRowButtons, ValChip, usePages } from "../components/common.jsx";

const n = (count) => count.toLocaleString("ja-JP");
const PLACE_FILTERS = [REGION_FILTER, PREF_FILTER, CITY_FILTER];
const PLACE_LABELS = { [REGION_FILTER]: "地方", [PREF_FILTER]: "都道府県", [CITY_FILTER]: "市区町村" };
const labelOf = (id) => PLACE_LABELS[id] || itemById(id).label;

// 場所の条件を外す・変えるときは、その中のせまい場所の条件も外す
function withoutPlace(filters, id) {
  const next = { ...filters };
  PLACE_FILTERS.slice(PLACE_FILTERS.indexOf(id)).forEach((key) => { delete next[key]; });
  return next;
}
function without(filters, id) {
  if (PLACE_LABELS[id]) return withoutPlace(filters, id);
  const next = { ...filters };
  delete next[id];
  return next;
}

// 改訂日を並べ替え用の数にする（2025-04 → 202504、2026年度 → 202604、日付の無いものは null）
function revisedKey(row) {
  const found = (row.docRevised || "").match(/^(\d{4})(?:[-/年](\d{1,2}))?/);
  return found ? Number(found[1]) * 100 + Number(found[2] || 4) : null;
}
// 並べ替えは都道府県の中だけで行う。順位を作らないので、値の大きさでは並べ替えない
function sortRows(rows, sort) {
  if (sort === "no") return rows;
  if (sort === "name") return rows.slice().sort((a, b) => a.name.localeCompare(b.name, "ja"));
  const dir = sort === "new" ? -1 : 1;
  return rows.slice().sort((a, b) => {
    const ka = revisedKey(a);
    const kb = revisedKey(b);
    if (ka === null || kb === null) return (ka === null) - (kb === null);
    return (ka - kb) * dir;
  });
}
function groupRows(rows, sort) {
  const groups = new Map();
  rows.forEach((row) => {
    if (!groups.has(row.pref)) groups.set(row.pref, []);
    groups.get(row.pref).push(row);
  });
  return [...groups].sort((a, b) => a[0] - b[0]).map(([pref, list]) => ({ pref, rows: sortRows(list, sort) }));
}

function SortHead({ kind, label, className, sort, onSort }) {
  const on = kind === "revised" ? sort === "new" || sort === "old" : sort === kind;
  const down = sort === "new";
  const note = on && kind === "revised" ? (down ? "（新しい順）" : "（古い順）") : "";
  return (
    <th scope="col" className={className} aria-sort={!on ? "none" : down ? "descending" : "ascending"}>
      <button type="button" className={`sort-btn${on ? " is-on" : ""}`} onClick={() => onSort(kind)}>
        {label}{note}<span aria-hidden="true">{on ? (down ? " ↓" : " ↑") : " ↕"}</span>
      </button>
    </th>
  );
}

// rows のうち選べる学校（校則のある学校）をまとめて選ぶ。一部だけ選んでいるときは、横線の印にする
function PickBox({ rows, label, picked, onPick }) {
  const ref = useRef(null);
  const ids = rows.filter((row) => !row.plain).map((row) => row.id);
  const on = ids.filter((id) => picked.has(id)).length;
  useEffect(() => { if (ref.current) ref.current.indeterminate = on > 0 && on < ids.length; });
  if (!ids.length) return null;
  return <input type="checkbox" className="pick-box" ref={ref} aria-label={label} checked={on === ids.length} onChange={(event) => onPick(ids, event.target.checked)} />;
}

function SchoolRow({ row, active, picked, onPick }) {
  const city = row.city && findCity(row.city);
  const about = row.plain ? [row.est, row.est === "公立" ? "校則は掲載なし" : "校則は対象外"] : [row.course, row.docTitle];
  return (
    <tr className={`school-row${picked.has(row.id) ? " is-picked" : ""}`}>
      <td className="t-pick"><PickBox rows={[row]} label={`${row.name}を選ぶ`} picked={picked} onPick={onPick} /></td>
      <td className="t-no">{row.no || "—"}</td>
      <td className="t-name"><SchoolNameButton row={row} /><span className="t-sub">{[city && city.name, ...about].filter(Boolean).join("・")}</span></td>
      {active.map((item) => (
        <td data-label={item.label} key={item.id}>
          {row.plain && !(item.data && row.edu) ? "—" : item.data ? <EduShort item={item.data} row={row} /> : <ValChip value={row.values[item.id]} />}
        </td>
      ))}
      <td className="t-no" data-label="改訂日">{row.plain ? "—" : revisedText(row)}</td>
      <td className="t-act"><SchoolRowButtons row={row} comparable={!row.plain} extra={row.plain ? null : <CsvButton row={row} />} /></td>
    </tr>
  );
}

// 列の幅は、開いた学校の中身によらず固定する。外の表と、都道府県ごとの表で同じ幅を使い、列をそろえる
function Columns({ active }) {
  return (
    <colgroup>
      <col className="c-pick" /><col className="c-num" /><col />
      {active.map((item) => <col className="c-item" key={item.id} />)}
      <col className="c-no" /><col className="c-act" />
    </colgroup>
  );
}

// 開いた都道府県の学校。都道府県ごとの枠の中だけでスクロールする。枠の中の位置は、ほかの画面から戻っても残す
function PrefSchools({ name, rows, active, picked, onPick, memo }) {
  const ref = useRef(null);
  useLayoutEffect(() => { ref.current.scrollTop = memo.current.listTop || 0; }, [memo]);
  return (
    <div className="pref-scroll" role="region" aria-label={`${name}の学校`} tabIndex={0} ref={ref} onScroll={(event) => { memo.current.listTop = event.currentTarget.scrollTop; }}>
      <table className="data-table">
        <Columns active={active} />
        <thead className="sr-only">
          <tr>
            <th scope="col">選択</th><th scope="col">No</th><th scope="col">学校名</th>
            {active.map((item) => <th scope="col" key={item.id}>{item.label}</th>)}
            <th scope="col">改訂日</th><th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>{rows.map((row) => <SchoolRow key={row.id} row={row} active={active} picked={picked} onPick={onPick} />)}</tbody>
      </table>
    </div>
  );
}

export default function FindView({ state }) {
  const { go, announce, findMemo, replaceCompare, downloadCsv } = useStore();
  const memo = findMemo.current;
  const { filters, q } = state;
  const [focusId, setFocusId] = useState(memo.focusId);
  const [draft, setDraft] = useState(q);
  // 並べ替え・開いた都道府県・選んだ学校は、ほかの画面から戻っても残す（読み直すと消える）
  const [sort, setSort] = useState(memo.sort || "no");
  const [openPref, setOpenPref] = useState(memo.openPref || 0);
  const [picked, setPicked] = useState(memo.picked || (() => new Set()));
  useEffect(() => { Object.assign(findMemo.current, { sort, openPref, picked }); }, [findMemo, sort, openPref, picked]);

  const rows = findSchoolRows(filters, q);
  const groups = groupRows(rows, sort);
  const foldable = !filters[PREF_FILTER] && groups.length > 1 && (!q || rows.length > 100);
  const sorted = groups.flatMap((group) => group.rows);
  const { page, pageCount, pageRows, listRef, pager } = usePages(sorted, state.page, (next) => findPath(filters, q, next));
  const onPage = new Set(pageRows);
  const shownGroups = foldable ? groups : groups.filter((group) => group.rows.some((row) => onPage.has(row)));
  const regionCount = new Map();
  groups.forEach((group) => {
    const name = regionOf(group.pref);
    const count = regionCount.get(name) || { prefs: 0, schools: 0 };
    regionCount.set(name, { prefs: count.prefs + 1, schools: count.schools + group.rows.length });
  });

  const focus = itemById(focusId) || ITEMS.find((item) => filters[item.id]) || ITEMS[0];
  const active = ITEMS.filter((item) => filters[item.id]);
  const full = countPicks(filters) >= FIND_LIMIT;
  const region = (filters[REGION_FILTER] || [])[0] || "";
  const prefs = filters[PREF_FILTER] || [];
  const cities = filters[CITY_FILTER] || [];
  const placed = PLACE_FILTERS.some((id) => filters[id]);
  // 場所の欄に出す校数：ほかの条件に当てはまる学校だけを数える
  const prefCount = new Map();
  findSchoolRows(withoutPlace(filters, REGION_FILTER), q).forEach((row) => prefCount.set(row.pref, (prefCount.get(row.pref) || 0) + 1));
  const countOf = (codes) => codes.reduce((sum, code) => sum + (prefCount.get(code) || 0), 0);
  const inRegion = region ? REGIONS.find((row) => row.name === region).prefs : null;

  const pickFocus = (id) => {
    setFocusId(id);
    findMemo.current.focusId = id;
  };
  const replace = (nextFilters, nextQ = q) => go(findPath(nextFilters, nextQ), { replace: true });
  const pickPlace = (id, values) => {
    const next = withoutPlace(filters, id);
    if (values.length) next[id] = values;
    replace(next);
  };

  // 学校名の条件が変わったときだけ、入力欄をそろえる（絞り込む前の入力は、ほかの条件を選んでも残す）
  useEffect(() => { setDraft(q); }, [q]);

  // 条件やページを変えたら、当てはまる学校の数とページを読み上げる
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    announce(`${rows.length} / ${FIND_ROWS.length}校${!foldable && pageCount > 1 ? `、${page} / ${pageCount}ページ` : ""}${full ? `、条件は上限の${FIND_LIMIT}個です` : ""}`);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFilter = (itemId, value) => {
    pickFocus(itemId);
    const current = filters[itemId] || [];
    if (full && !current.includes(value)) return;
    const values = itemById(itemId).values.filter((row) => (row === value ? !current.includes(row) : current.includes(row)));
    const next = without(filters, itemId);
    if (values.length) next[itemId] = values;
    replace(next);
  };

  const onSort = (kind) => setSort(kind === "revised" ? (sort === "new" ? "old" : "new") : kind);
  // 開いておく都道府県は1つだけ。一覧が閉じて高さが変わっても、押した見出しが画面の同じ高さに残るようにスクロールを合わせる
  // （見出しは上に残る指定（sticky）なので、変わったあとの位置は tbody で測る）
  const togglePref = (pref, button) => {
    const top = button.closest("th").getBoundingClientRect().top;
    findMemo.current.listTop = 0;
    flushSync(() => setOpenPref(openPref === pref ? 0 : pref));
    window.scrollBy({ top: button.closest("tbody").getBoundingClientRect().top - top, behavior: "instant" });
  };
  const onPick = (ids, on) => {
    const next = new Set(picked);
    ids.forEach((id) => { if (on) next.add(id); else next.delete(id); });
    setPicked(next);
    announce(`${next.size}校を選択中`);
  };
  const pickedRows = SCHOOLS.filter((row) => picked.has(row.id));
  const comparePicked = () => {
    const ids = pickedRows.map((row) => row.id);
    replaceCompare(ids);
    go(comparePath(ids));
  };

  const relax = Object.keys(filters).map((id) => {
    const rest = without(filters, id);
    return { key: id, label: `${labelOf(id)}を外す`, onClick: () => replace(rest), count: findSchoolRows(rest, q).length };
  });
  if (q) relax.unshift({ key: "q", label: `学校名「${q}」を外す`, onClick: () => replace(filters, ""), count: findSchoolRows(filters, "").length });
  const relaxRows = relax.filter((row) => row.count > 0);
  const columns = 5 + active.length;

  return (
    <>
      <Crumbs items={trailFind(findPath(filters, q, page))} />
      <h1 className="sr-only">学校検索</h1>
      <section className="card find-setup" aria-labelledby="find-h">
        <h2 id="find-h" className="csv-h find-h">学校検索</h2>
        <div className="find-place is-three">
          <label className="find-place-pick">
            <span className="field-label">地方</span>
            <select id="find-region" className="input select" value={region} onChange={(event) => pickPlace(REGION_FILTER, event.target.value ? [event.target.value] : [])}>
              <option value="">すべての地方</option>
              {REGIONS.map((row) => <option key={row.name} value={row.name}>{row.name}（{n(countOf(row.prefs))}校）</option>)}
            </select>
          </label>
          <label className="find-place-pick">
            <span className="field-label">都道府県</span>
            <select id="find-pref" className="input select" value={prefs.length > 1 ? "many" : prefs[0] || ""} onChange={(event) => pickPlace(PREF_FILTER, event.target.value ? [event.target.value] : [])}>
              <option value="">{region ? `${region}のすべて` : "すべての都道府県"}</option>
              {prefs.length > 1 ? <option value="many" disabled>{prefs.length}つの都道府県</option> : null}
              {FIND_PREFS.filter((row) => !inRegion || inRegion.includes(Number(row.code))).map((row) => <option key={row.code} value={row.code}>{row.name}（{n(countOf([Number(row.code)]))}校）</option>)}
            </select>
          </label>
          <label className="find-place-pick">
            <span className="field-label">市区町村</span>
            <select id="find-city" className="input select" disabled={!prefs.length} value={cities.length > 1 ? "many" : cities[0] || ""} onChange={(event) => pickPlace(CITY_FILTER, event.target.value ? [event.target.value] : [])}>
              <option value="">{prefs.length ? "すべての市区町村" : "先に都道府県を選ぶ"}</option>
              {cities.length > 1 ? <option value="many" disabled>{cities.length}つの市区町村</option> : null}
              {findCitiesOf(prefs).map((city) => <option key={city.code} value={city.code}>{city.name}</option>)}
            </select>
          </label>
        </div>
        <form className="find-q" role="search" onSubmit={(event) => { event.preventDefault(); replace(filters, draft.trim()); }}>
          <label htmlFor="q" className="field-label">学校名</label>
          <div className="field-row">
            <input id="q" type="search" className="input" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="例：船橋・日比谷・12-001" autoComplete="off" />
            <button type="submit" className="btn btn-small">絞り込む</button>
          </div>
        </form>
        <div className="find-bar">
          <p className="find-total">検索結果 <strong>{n(rows.length)}</strong> / {n(FIND_ROWS.length)}校</p>
          <div className="find-picks">
            {q ? (
              <button type="button" className="find-pick" onClick={() => replace(filters, "")} aria-label={`学校名「${q}」を外す`}>
                学校名「{q}」<span aria-hidden="true"> ×</span>
              </button>
            ) : null}
            {PLACE_FILTERS.filter((id) => filters[id]).map((id) => {
              const names = filters[id].map((value) => (id === PREF_FILTER ? findPrefName(value) : id === CITY_FILTER ? findCity(value).name : value)).join("・");
              return (
                <button type="button" className="find-pick" key={id} onClick={() => replace(without(filters, id))} aria-label={`${labelOf(id)}「${names}」を外す`}>
                  {labelOf(id)} {names}<span aria-hidden="true"> ×</span>
                </button>
              );
            })}
            {active.flatMap((item) => filters[item.id].map((value) => (
              <button type="button" className="find-pick" key={item.id + value} onClick={() => toggleFilter(item.id, value)} aria-label={`${item.label}の${value}を外す`}>
                {item.label} {value}<span aria-hidden="true"> ×</span>
              </button>
            )))}
            {active.length || placed || q ? <button type="button" className="find-clear" onClick={() => { setDraft(""); go("find", { replace: true }); }}>すべて外す</button> : null}
          </div>
        </div>
        <div className="find-item">
          <label htmlFor="find-item" className="field-label">項目</label>
          <select id="find-item" className="input select" value={focus.id} onChange={(event) => pickFocus(event.target.value)}>
            {findGroups().map((group) => {
              const count = group.items.filter((item) => filters[item.id]).length;
              return (
                <optgroup key={group.name} label={`${isRule(group.items[0]) ? "" : "学校の基本情報："}${group.name}${count ? `（条件${count}つ）` : ""}`}>
                  {group.items.map((item) => {
                    const c = (filters[item.id] || []).length;
                    return <option key={item.id} value={item.id}>{item.label}{c ? `（${c}つ選択中）` : ""}</option>;
                  })}
                </optgroup>
              );
            })}
          </select>
        </div>
        <div className="choices values" role="group" aria-label={`${focus.label}の値`}>
          {focus.values.map((value) => {
            const on = (filters[focus.id] || []).includes(value);
            return (
              <button type="button" className="choice" key={value} aria-pressed={on ? "true" : "false"} disabled={full && !on} onClick={() => toggleFilter(focus.id, value)}>
                {value}
              </button>
            );
          })}
        </div>
        {full ? <p className="find-item-hint">選べる条件は{FIND_LIMIT}個までです。ほかの条件を選ぶには、どれかを外してください。</p> : null}
      </section>
      {rows.length ? (
        <div className="table-wrap find-list paged" role="region" aria-label="学校の一覧" tabIndex={-1} ref={listRef}>
          <table className="data-table" style={{ "--items": active.length, "--item-w": active.length > 4 ? "76px" : "120px" }}>
            <Columns active={active} />
            <thead>
              <tr>
                <th className="t-pick" scope="col"><PickBox rows={rows} label="検索結果の、校則のある学校をすべて選ぶ" picked={picked} onPick={onPick} /></th>
                <SortHead kind="no" label="No" className="t-no" sort={sort} onSort={onSort} />
                <SortHead kind="name" label="学校名" sort={sort} onSort={onSort} />
                {active.map((item) => <th scope="col" key={item.id}>{item.label}</th>)}
                <SortHead kind="revised" label="改訂日" sort={sort} onSort={onSort} />
                <th className="t-act" scope="col"><span className="sr-only">操作</span></th>
              </tr>
            </thead>
            {shownGroups.map((group, index) => {
              const regionName = regionOf(group.pref);
              const count = regionCount.get(regionName);
              const open = !foldable || openPref === group.pref;
              const ruled = group.rows.filter((row) => !row.plain).length;
              const note = `${n(group.rows.length)}校・${ruled === group.rows.length ? "校則データあり" : ruled ? `うち${ruled}校に校則データあり` : "校則データなし"}`;
              const name = findPrefName(group.pref);
              return (
                <Fragment key={group.pref}>
                  {index === 0 || regionOf(shownGroups[index - 1].pref) !== regionName ? (
                    <tbody className="region-group"><tr className="region-row"><th scope="rowgroup" colSpan={columns}>{regionName}<span>{count.prefs}都道府県・{n(count.schools)}校</span></th></tr></tbody>
                  ) : null}
                  <tbody className="pref-group">
                    <tr className="pref-row">
                      <th scope="rowgroup" colSpan={columns}>
                        <PickBox rows={group.rows} label={`${name}の、校則のある学校をすべて選ぶ`} picked={picked} onPick={onPick} />
                        {foldable ? (
                          <button type="button" className="pref-toggle" aria-expanded={open ? "true" : "false"} onClick={(event) => togglePref(group.pref, event.currentTarget)}>
                            <span className="pref-caret" aria-hidden="true"></span>{name}<span>{note}</span>
                          </button>
                        ) : <>{name}<span>{note}</span></>}
                      </th>
                    </tr>
                    {foldable ? (open ? (
                      <tr className="pref-list"><td colSpan={columns}><PrefSchools name={name} rows={group.rows} active={active} picked={picked} onPick={onPick} memo={findMemo} /></td></tr>
                    ) : null) : group.rows.filter((row) => onPage.has(row)).map((row) => <SchoolRow key={row.id} row={row} active={active} picked={picked} onPick={onPick} />)}
                  </tbody>
                </Fragment>
              );
            })}
          </table>
        </div>
      ) : (
        <div className="card empty">
          <p className="meta">当てはまる学校はありません。</p>
          {relaxRows.length ? (
            <div className="choices">
              {relaxRows.map((row) => <button type="button" className="choice" key={row.key} onClick={row.onClick}>{row.label} → {n(row.count)}校</button>)}
            </div>
          ) : null}
        </div>
      )}
      {foldable ? null : <Pagination {...pager} />}
      {pickedRows.length ? (
        <div className="pick-bar" role="region" aria-label="選んだ学校">
          <p className="pick-n"><b>{pickedRows.length}</b>校を選択中</p>
          <div className="pick-act">
            <button type="button" className="btn btn-small" onClick={() => downloadCsv(pickedRows, pickedRows.length === 1 ? pickedRows[0].fullName : `選んだ${pickedRows.length}校`)}>ダウンロード（CSV）</button>
            <button type="button" className="btn btn-small sub" disabled={pickedRows.length < 2 || pickedRows.length > 3} onClick={comparePicked}>並べて比較（2〜3校）</button>
            <button type="button" className="find-clear" onClick={() => { setPicked(new Set()); announce("選択を外しました"); }}>選択解除</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
