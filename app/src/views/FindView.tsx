/* トップ（探す）：学校名と、項目 × 値の条件で学校を絞る。選んだ条件はアドレスに残す */
import { useEffect, useRef, useState } from "react";
import { useStore } from "../store.tsx";
import { CITY_FILTER, ITEMS, SCHOOLS, SCHOOL_CITIES, cityName, findGroups, isRule, itemById, matchingSchools, revisedText } from "../lib/model.ts";
import { findPath, trailFind } from "../lib/route.ts";
import { Crumbs, EduShort, Pagination, SchoolNameButton, SchoolRowButtons, ValChip, usePages } from "../components/common.tsx";
import type { Filters, FindRoute } from "../types.ts";

export default function FindView({ state }: { state: FindRoute }) {
  const { go, announce, findMemo } = useStore();
  const { filters, q } = state;
  const [focusId, setFocusId] = useState(findMemo.current.focusId);
  const [draft, setDraft] = useState(q);
  const rows = matchingSchools(filters, q);
  const { page, pageCount, pageRows, listRef, pager } = usePages(rows, state.page, (next) => findPath(filters, q, next));
  const focus = itemById(focusId) || ITEMS.find((item) => filters[item.id]) || ITEMS[0];
  const groups = findGroups();
  const active = ITEMS.filter((item) => filters[item.id]);
  const cities = filters[CITY_FILTER] || [];

  const pickFocus = (id: string) => {
    setFocusId(id);
    findMemo.current.focusId = id;
  };
  const replace = (nextFilters: Filters, nextQ = q) => go(findPath(nextFilters, nextQ), { replace: true });

  // 学校名の条件が変わったときだけ、入力欄をそろえる（絞り込む前の入力は、ほかの条件を選んでも残す）
  useEffect(() => { setDraft(q); }, [q]);

  // 条件やページを変えたら、当てはまる学校の数とページを読み上げる
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    announce(`${rows.length} / ${SCHOOLS.length}校${pageCount > 1 ? `、${page} / ${pageCount}ページ` : ""}`);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFilter = (itemId: string, value: string) => {
    pickFocus(itemId);
    const next: Filters = cities.length ? { [CITY_FILTER]: cities } : {};
    ITEMS.forEach((item) => {
      const current = filters[item.id] || [];
      const values = item.id === itemId
        ? item.values.filter((row) => (row === value ? !current.includes(row) : current.includes(row)))
        : current.slice();
      if (values.length) next[item.id] = values;
    });
    replace(next);
  };
  const dropFilter = (itemId: string) => {
    const next: Filters = {};
    Object.keys(filters).forEach((id) => { if (id !== itemId) next[id] = filters[id]; });
    replace(next);
  };

  const pickCities = (codes: string[]) => {
    const next = { ...filters };
    if (codes.length) next[CITY_FILTER] = codes;
    else delete next[CITY_FILTER];
    replace(next);
  };

  const relax = Object.keys(filters).map((id) => {
    const rest = { ...filters };
    delete rest[id];
    const label = id === CITY_FILTER ? "市区町村" : itemById(id)?.label ?? id;
    return { key: id, label: `${label}を外す`, onClick: () => dropFilter(id), count: matchingSchools(rest, q).length };
  });
  if (q) relax.unshift({ key: "q", label: `学校名「${q}」を外す`, onClick: () => replace(filters, ""), count: matchingSchools(filters, "").length });
  const relaxRows = relax.filter((row) => row.count > 0);

  return (
    <>
      <Crumbs items={trailFind(findPath(filters, q, page))} />
      <h1 className="sr-only">トップ</h1>
      {state.missing ? <p className="card" role="alert">このアドレスの画面は見つかりませんでした。トップを表示しています。</p> : null}
      <div className="card find-setup">
        <form className="find-q" role="search" onSubmit={(event) => { event.preventDefault(); replace(filters, draft.trim()); }}>
          <label htmlFor="q" className="field-label">学校名</label>
          <div className="field-row">
            <input id="q" type="search" className="input" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="例：船橋・001" autoComplete="off" />
            <button type="submit" className="btn btn-small">絞り込む</button>
          </div>
        </form>
        <div className="find-city">
          <label htmlFor="find-city" className="field-label">市区町村</label>
          <select id="find-city" className="input select" value={cities.length > 1 ? "many" : cities[0] || ""} onChange={(event) => pickCities(event.target.value ? [event.target.value] : [])}>
            <option value="">すべて</option>
            {cities.length > 1 ? <option value="many" disabled>{cities.length}つの市区町村</option> : null}
            {SCHOOL_CITIES.map((city) => <option key={city.code} value={city.code}>{city.name}（{city.count}校）</option>)}
          </select>
        </div>
        <div className="find-bar">
          <p className="find-total"><strong>{rows.length}</strong> / {SCHOOLS.length}校</p>
          <div className="find-picks">
            {q ? (
              <button type="button" className="find-pick" onClick={() => replace(filters, "")} aria-label={`学校名「${q}」を外す`}>
                学校名「{q}」<span aria-hidden="true"> ×</span>
              </button>
            ) : null}
            {cities.map((code) => (
              <button type="button" className="find-pick" key={code} onClick={() => pickCities(cities.filter((other) => other !== code))} aria-label={`市区町村の${cityName(code)}を外す`}>
                {cityName(code)}<span aria-hidden="true"> ×</span>
              </button>
            ))}
            {active.flatMap((item) => (filters[item.id] || []).map((value) => (
              <button type="button" className="find-pick" key={item.id + value} onClick={() => toggleFilter(item.id, value)} aria-label={`${item.label}の${value}を外す`}>
                {item.label} {value}<span aria-hidden="true"> ×</span>
              </button>
            )))}
            {active.length || cities.length || q ? <button type="button" className="find-clear" onClick={() => { setDraft(""); go("find", { replace: true }); }}>すべて外す</button> : null}
          </div>
        </div>
        <div className="find-item">
          <label htmlFor="find-item" className="field-label">項目</label>
          <select id="find-item" className="input select" value={focus.id} onChange={(event) => pickFocus(event.target.value)}>
            {groups.map((group) => {
              const n = group.items.filter((item) => filters[item.id]).length;
              return (
                <optgroup key={group.name} label={`${isRule(group.items[0]) ? "" : "学校のデータ："}${group.name}${n ? `（条件${n}つ）` : ""}`}>
                  {group.items.map((item) => {
                    const c = (filters[item.id] || []).length;
                    return <option key={item.id} value={item.id}>{item.label}{c ? `（${c}つ選択中）` : ""}</option>;
                  })}
                </optgroup>
              );
            })}
          </select>
          <p className="find-item-hint">{focus.group}｜{focus.hint}</p>
        </div>
        <div className="choices values" role="group" aria-label={`${focus.label}の値`}>
          {focus.values.map((value) => (
            <button type="button" className="choice" key={value} aria-pressed={(filters[focus.id] || []).includes(value) ? "true" : "false"} onClick={() => toggleFilter(focus.id, value)}>
              {value}
            </button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <div className="table-wrap paged" role="region" aria-label="学校の一覧" tabIndex={-1} ref={listRef}>
          <table className="data-table">
            <thead>
              <tr>
                <th className="t-no" scope="col">No</th>
                <th scope="col">学校名</th>
                {active.map((item) => <th scope="col" key={item.id}>{item.label}</th>)}
                <th scope="col">改訂日</th>
                <th className="t-act" scope="col"><span className="sr-only">操作</span></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr className="school-row" key={row.id}>
                  <td className="t-no">{row.no}</td>
                  <td className="t-name"><SchoolNameButton row={row} /><span className="t-sub">{cityName(row.city)}・{row.course}・{row.docTitle}</span></td>
                  {active.map((item) => (
                    <td data-label={item.label} key={item.id}>
                      {item.data ? <EduShort item={item.data} row={row} /> : <ValChip value={row.values[item.id]} />}
                    </td>
                  ))}
                  <td className="t-no" data-label="改訂日">{revisedText(row)}</td>
                  <td className="t-act"><SchoolRowButtons row={row} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty">
          <p className="meta">当てはまる学校はありません。</p>
          {relaxRows.length ? (
            <div className="choices">
              {relaxRows.map((row) => <button type="button" className="choice" key={row.key} onClick={row.onClick}>{row.label} → {row.count}校</button>)}
            </div>
          ) : null}
        </div>
      )}
      <Pagination {...pager} />
    </>
  );
}
