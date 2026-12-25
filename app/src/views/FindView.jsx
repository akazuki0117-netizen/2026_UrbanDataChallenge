/* トップ（探す）：学校名と、項目 × 値の条件で学校を絞る。選んだ条件はアドレスに残す */
import { useEffect, useRef, useState } from "react";
import { useStore } from "../store.jsx";
import { ITEMS, findGroups, isRule, itemById, matchingSchools, prefName, revisedText, schoolsIn } from "../lib/model.js";
import { findPath, trailFind } from "../lib/route.js";
import { Crumbs, EduShort, PrefSelect, SchoolNameButton, SchoolRowButtons, ValChip } from "../components/common.jsx";

export default function FindView({ state }) {
  const { go, announce, findMemo } = useStore();
  const { filters, q, pref } = state;
  const [focusId, setFocusId] = useState(findMemo.current.focusId);
  const [draft, setDraft] = useState(q);
  const rows = matchingSchools(filters, q, pref);
  const total = schoolsIn(pref).length;
  const focus = itemById(focusId) || ITEMS.find((item) => filters[item.id]) || ITEMS[0];
  const groups = findGroups();
  const active = ITEMS.filter((item) => filters[item.id]);

  const pickFocus = (id) => {
    setFocusId(id);
    findMemo.current.focusId = id;
  };
  const replace = (nextFilters, nextQ = q, nextPref = pref) => go(findPath(nextFilters, nextQ, nextPref), { replace: true });

  // 条件を変えたら、当てはまる学校の数を読み上げる
  const first = useRef(true);
  useEffect(() => {
    setDraft(q);
    if (first.current) {
      first.current = false;
      return;
    }
    announce(`${prefName(pref)} ${rows.length} / ${total}校`);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFilter = (itemId, value) => {
    pickFocus(itemId);
    const next = {};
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
    Object.keys(filters).forEach((id) => { if (id !== itemId) next[id] = filters[id]; });
    replace(next);
  };

  const relax = active.map((item) => {
    const rest = {};
    active.forEach((other) => { if (other.id !== item.id) rest[other.id] = filters[other.id]; });
    return { key: item.id, label: `${item.label}を外す`, onClick: () => dropFilter(item.id), count: matchingSchools(rest, q, pref).length };
  });
  if (q) relax.unshift({ key: "q", label: `学校名「${q}」を外す`, onClick: () => replace(filters, ""), count: matchingSchools(filters, "", pref).length });
  if (pref) relax.unshift({ key: "pref", label: `${prefName(pref)}を外す`, onClick: () => replace(filters, q, 0), count: matchingSchools(filters, q).length });
  const relaxRows = relax.filter((row) => row.count > 0);

  return (
    <>
      <Crumbs items={trailFind(findPath(filters, q, pref))} />
      <h1 className="sr-only">トップ</h1>
      <div className="card find-setup">
        <PrefSelect value={pref} onChange={(next) => replace(filters, q, next)} />
        <form className="find-q" role="search" onSubmit={(event) => { event.preventDefault(); replace(filters, draft.trim()); }}>
          <label htmlFor="q" className="field-label">学校名</label>
          <div className="field-row">
            <input id="q" type="search" className="input" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="例：船橋・001" autoComplete="off" />
            <button type="submit" className="btn btn-small">絞り込む</button>
          </div>
        </form>
        <div className="find-bar">
          <p className="find-total"><strong>{rows.length}</strong> / {total}校</p>
          <div className="find-picks">
            {q ? (
              <button type="button" className="find-pick" onClick={() => replace(filters, "")} aria-label={`学校名「${q}」を外す`}>
                学校名「{q}」<span aria-hidden="true"> ×</span>
              </button>
            ) : null}
            {active.flatMap((item) => filters[item.id].map((value) => (
              <button type="button" className="find-pick" key={item.id + value} onClick={() => toggleFilter(item.id, value)} aria-label={`${item.label}の${value}を外す`}>
                {item.label} {value}<span aria-hidden="true"> ×</span>
              </button>
            )))}
            {active.length || q || pref ? <button type="button" className="find-clear" onClick={() => go("find", { replace: true })}>すべて外す</button> : null}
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
        <div className="table-wrap">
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
              {rows.map((row) => (
                <tr className="school-row" key={row.id}>
                  <td className="t-no">{row.no}</td>
                  <td className="t-name"><SchoolNameButton row={row} /><span className="t-sub">{[prefName(row.pref), row.course, row.docTitle].filter(Boolean).join("・")}</span></td>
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
    </>
  );
}
