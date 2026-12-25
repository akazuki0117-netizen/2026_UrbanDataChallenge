/* どの画面でも使う小さな部品 */
import { Fragment } from "react";
import { useStore } from "../store.jsx";
import { RULE_PREFS, VALUE_TONES, prefName, schoolsFor, schoolsIn } from "../lib/model.js";
import { eduMarks, eduText } from "../lib/edu.js";

export { Icon } from "./Icon.jsx";

export function PageHead({ eyebrow, title, lead }) {
  return (
    <header className="page-head">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h1>{title}</h1>
      {lead ? <p className="lead">{lead}</p> : null}
    </header>
  );
}

export function Crumbs({ items }) {
  const { go } = useStore();
  return (
    <nav className="crumbs" aria-label="パンくずリスト">
      {items.map((item, index) => {
        const current = index === items.length - 1;
        return (
          <Fragment key={index}>
            {index ? <span className="crumb-sep" aria-hidden="true">/</span> : null}
            {current
              ? <span aria-current="page">{item.label}</span>
              : <button type="button" onClick={() => go(item.path)}>{item.label}</button>}
          </Fragment>
        );
      })}
    </nav>
  );
}

export function ToneChip({ value }) {
  return <span className={`val val-${VALUE_TONES[value] || "mid"}`}>{value}</span>;
}

export function ValChip({ value }) {
  return <span className="val">{value}</span>;
}

// 数える範囲を選ぶ欄（トップ・分布）。校則のある県だけを、校数を添えて出す。item を渡すと、その項目を数える学校の数にする
export function PrefSelect({ value, onChange, item }) {
  const count = (pref) => (item ? schoolsFor(item, pref) : schoolsIn(pref)).length;
  return (
    <label className="map-pref">
      <span>都道府県</span>
      <select className="input select" id="pref" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {[0, ...RULE_PREFS].map((pref) => <option key={pref} value={pref}>{prefName(pref)}　{count(pref).toLocaleString("ja-JP")}校</option>)}
      </select>
    </label>
  );
}

// 一覧や地図の上の短い表示：値と時点
export function EduShort({ item, row }) {
  const marks = eduMarks(item, row);
  return (
    <>
      <span className="edu-val">{eduText(item, row)}</span>
      {marks.length ? <span className="edu-mark">{marks.join("・")}</span> : null}
    </>
  );
}

export function SchoolNameButton({ row, fromMenu, className = "t-link", children }) {
  const { openSchool } = useStore();
  return (
    <button type="button" className={className} onClick={() => openSchool(row.id, fromMenu)}>
      {children || row.name}
    </button>
  );
}

export function CompareButton({ row, extraClass = "" }) {
  const { compareIds, toggleCompare, setMenuOpen } = useStore();
  const selected = compareIds.includes(row.id);
  const full = compareIds.length >= 3 && !selected;
  const text = selected ? "外す" : full ? "3校まで" : "並べる";
  const label = selected ? `${row.name}を並べる対象から外す` : full ? "並べるのは3校まで。並べる一覧を開く" : `${row.name}を並べる`;
  const onClick = (event) => {
    if (full) {
      event.stopPropagation();
      setMenuOpen("remove");
    } else {
      toggleCompare(row.id);
    }
  };
  return (
    <button type="button" className={`btn sub${extraClass}${full ? " is-full" : ""}`} onClick={onClick} aria-label={label}>
      {text}
    </button>
  );
}

export function SchoolRowButtons({ row }) {
  const { openSchool } = useStore();
  return (
    <span className="row">
      <button type="button" className="btn sub" onClick={() => openSchool(row.id)} aria-label={`${row.name}を開く`}>開く</button>
      <CompareButton row={row} />
    </span>
  );
}

// 押すと、同じ画面の中の見出しへ移る
export function jumpTo(id) {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ block: "start" });
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

export function SecHead({ title, id }) {
  return <h2 className="sec-h" id={id}>{title}</h2>;
}
