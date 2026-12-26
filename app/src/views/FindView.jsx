/* トップ（探す）：全国の公立高校を、学校名・場所と、項目 × 値の条件で絞る。校則の値があるのは千葉県立高校だけ。選んだ条件はアドレスに残す */
import { useEffect, useRef, useState } from "react";
import { useStore } from "../store.jsx";
import {
  CITY_FILTER, FIND_PREFS, FIND_ROWS, ITEMS, PREF_FILTER, SCHOOLS, findCitiesOf, findCity, findGroups, findPrefName, findSchoolRows, isRule, itemById, revisedText
} from "../lib/model.js";
import { findPath, trailFind } from "../lib/route.js";
import { Crumbs, EduShort, Pagination, SchoolNameButton, SchoolRowButtons, ValChip, usePages } from "../components/common.jsx";

export default function FindView({ state }) {
  const { go, announce, findMemo } = useStore();
  const { filters, q } = state;
  const [focusId, setFocusId] = useState(findMemo.current.focusId);
  const [draft, setDraft] = useState(q);
  const rows = findSchoolRows(filters, q);
  const { page, pageCount, pageRows, listRef, pager } = usePages(rows, state.page, (next) => findPath(filters, q, next));
  const focus = itemById(focusId) || ITEMS.find((item) => filters[item.id]) || ITEMS[0];
  const groups = findGroups();
  const active = ITEMS.filter((item) => filters[item.id]);
  const cities = filters[CITY_FILTER] || [];
  const prefs = filters[PREF_FILTER] || [];
  const cityOptions = findCitiesOf(prefs);

  const pickFocus = (id) => {
    setFocusId(id);
    findMemo.current.focusId = id;
  };
  const replace = (nextFilters, nextQ = q) => go(findPath(nextFilters, nextQ), { replace: true });

  // 学校名の条件が変わったときだけ、入力欄をそろえる（絞り込む前の入力は、ほかの条件を選んでも残す）
  useEffect(() => { setDraft(q); }, [q]);

  // 条件やページを変えたら、当てはまる学校の数とページを読み上げる
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    announce(`${rows.length} / ${FIND_ROWS.length}校${pageCount > 1 ? `、${page} / ${pageCount}ページ` : ""}`);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFilter = (itemId, value) => {
    pickFocus(itemId);
    const next = {};
    [PREF_FILTER, CITY_FILTER].forEach((id) => { if (filters[id]) next[id] = filters[id]; });
    ITEMS.forEach((item) => {
      const current = filters[item.id] || [];
      const values = item.id === itemId
        ? item.values.filter((row) => (row === value ? !current.includes(row) : current.includes(row)))
        : current.slice();
      if (values.length) next[item.id] = values;
    });
    replace(next);
  };
  const dropFilter = (itemId) => {
    const next = {};
    // 都道府県を外すときは、その中の市区町村も外す
    Object.keys(filters).forEach((id) => { if (id !== itemId && !(itemId === PREF_FILTER && id === CITY_FILTER)) next[id] = filters[id]; });
    replace(next);
  };

  // 都道府県を選び直したら、市区町村の条件は外す
  const pickPrefs = (codes) => {
    const next = { ...filters };
    delete next[CITY_FILTER];
    if (codes.length) next[PREF_FILTER] = codes;
    else delete next[PREF_FILTER];
    replace(next);
  };
  const pickCities = (codes) => {
    const next = { ...filters };
    if (codes.length) next[CITY_FILTER] = codes;
    else delete next[CITY_FILTER];
    replace(next);
  };

  const relax = Object.keys(filters).map((id) => {
    const rest = { ...filters };
    delete rest[id];
    if (id === PREF_FILTER) delete rest[CITY_FILTER];
    const label = id === PREF_FILTER ? "都道府県" : id === CITY_FILTER ? "市区町村" : itemById(id).label;
    return { key: id, label: `${label}を外す`, onClick: () => dropFilter(id), count: findSchoolRows(rest, q).length };
  });
  if (q) relax.unshift({ key: "q", label: `学校名「${q}」を外す`, onClick: () => replace(filters, ""), count: findSchoolRows(filters, "").length });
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
            <input id="q" type="search" className="input" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="例：船橋・日比谷・001" autoComplete="off" />
            <button type="submit" className="btn btn-small">絞り込む</button>
          </div>
        </form>
        <div className="find-city">
          <label htmlFor="find-pref" className="field-label">都道府県</label>
          <select id="find-pref" className="input select" value={prefs.length > 1 ? "many" : prefs[0] || ""} onChange={(event) => pickPrefs(event.target.value ? [event.target.value] : [])}>
            <option value="">すべて</option>
            {prefs.length > 1 ? <option value="many" disabled>{prefs.length}つの都道府県</option> : null}
            {FIND_PREFS.map((pref) => <option key={pref.code} value={pref.code}>{pref.name}（{pref.count}校）</option>)}
          </select>
        </div>
        <div className="find-city">
          <label htmlFor="find-city" className="field-label">市区町村</label>
          <select id="find-city" className="input select" disabled={!prefs.length} value={cities.length > 1 ? "many" : cities[0] || ""} onChange={(event) => pickCities(event.target.value ? [event.target.value] : [])}>
            <option value="">{prefs.length ? "すべて" : "先に都道府県を選ぶ"}</option>
            {cities.length > 1 ? <option value="many" disabled>{cities.length}つの市区町村</option> : null}
            {cityOptions.map((city) => <option key={city.code} value={city.code}>{city.name}（{city.count}校）</option>)}
          </select>
        </div>
        <div className="find-bar">
          <p className="find-total"><strong>{rows.length}</strong> / {FIND_ROWS.length}校</p>
          <div className="find-picks">
            {q ? (
              <button type="button" className="find-pick" onClick={() => replace(filters, "")} aria-label={`学校名「${q}」を外す`}>
                学校名「{q}」<span aria-hidden="true"> ×</span>
              </button>
            ) : null}
            {prefs.map((code) => (
              <button type="button" className="find-pick" key={code} onClick={() => (prefs.length > 1 && !cities.length ? pickPrefs(prefs.filter((other) => other !== code)) : dropFilter(PREF_FILTER))} aria-label={`都道府県の${findPrefName(code)}を外す`}>
                {findPrefName(code)}<span aria-hidden="true"> ×</span>
              </button>
            ))}
            {cities.map((code) => (
              <button type="button" className="find-pick" key={code} onClick={() => pickCities(cities.filter((other) => other !== code))} aria-label={`市区町村の${findCity(code).name}を外す`}>
                {findCity(code).name}<span aria-hidden="true"> ×</span>
              </button>
            ))}
            {active.flatMap((item) => filters[item.id].map((value) => (
              <button type="button" className="find-pick" key={item.id + value} onClick={() => toggleFilter(item.id, value)} aria-label={`${item.label}の${value}を外す`}>
                {item.label} {value}<span aria-hidden="true"> ×</span>
              </button>
            )))}
            {active.length || prefs.length || q ? <button type="button" className="find-clear" onClick={() => { setDraft(""); go("find", { replace: true }); }}>すべて外す</button> : null}
          </div>
        </div>
        <p className="find-item-hint">全国の公立高校を探せます。校則の値があるのは、千葉県立高校（全日制）{SCHOOLS.length}校だけです。校則の項目を選ぶと、この中から探します。</p>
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
                  <td className="t-no">{row.no || "—"}</td>
                  <td className="t-name"><SchoolNameButton row={row} /><span className="t-sub">{[row.plain ? findPrefName(row.pref) : "", row.city && findCity(row.city) ? findCity(row.city).name : "", row.plain ? "校則は未収集" : `${row.course}・${row.docTitle}`].filter(Boolean).join("・")}</span></td>
                  {active.map((item) => (
                    <td data-label={item.label} key={item.id}>
                      {row.plain && !(item.data && row.edu) ? "—" : item.data ? <EduShort item={item.data} row={row} /> : <ValChip value={row.values[item.id]} />}
                    </td>
                  ))}
                  <td className="t-no" data-label="改訂日">{row.plain ? "—" : revisedText(row)}</td>
                  <td className="t-act"><SchoolRowButtons row={row} comparable={!row.plain} /></td>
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
