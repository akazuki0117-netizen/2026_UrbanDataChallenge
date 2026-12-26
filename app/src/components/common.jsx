/* どの画面でも使う小さな部品 */
import { Fragment, useEffect, useRef } from "react";
import { useStore } from "../store.jsx";
import { VALUE_TONES } from "../lib/model.js";
import { eduMarks, eduText } from "../lib/edu.js";

export function Icon({ d, className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className}>
      <path d={d} />
    </svg>
  );
}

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

// 機能のアイコン（ヘッダーのタブと、トップの機能カード）
export const SEARCH_ICON = "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.3 15.3 20.5 20.5";
export const MAP_ICON = "m3 6 6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5zM9 3.5V18M15 6v14.5";
export const LIST_ICON = "M9 6h12M9 12h12M9 18h12M3.5 6h1.5M3.5 12h1.5M3.5 18h1.5";
export const TRAY_ICON = "M3 4h5v16H3zM9.5 4h5v16h-5zM16 4h5v16h-5z";
export const CSV_ICON = "M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16.5v3h15v-3";
export function CsvButton({ row }) {
  const { downloadCsv } = useStore();
  return (
    <button type="button" className="btn sub csv-one" onClick={() => downloadCsv([row], row.fullName)} aria-label={`${row.name}をダウンロード（CSV）`} title="ダウンロード（CSV）">
      <Icon d={CSV_ICON} />
    </button>
  );
}

// comparable：並べられるのは、校則のある学校だけ
export function SchoolRowButtons({ row, comparable = true, extra = null }) {
  const { openSchool } = useStore();
  return (
    <span className="row">
      {extra}
      <button type="button" className="btn sub" onClick={() => openSchool(row.id)} aria-label={`${row.name}を開く`}>開く</button>
      {comparable ? <CompareButton row={row} /> : null}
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

// 一覧の1ページに出す学校の数
const PAGE_SIZE = 20;

// 一覧をページに分ける。wanted はアドレスのページ（多すぎるときは最後のページ）、pathOf はページからアドレスを作る。
// ページを移ったら、listRef の一覧の先頭へ戻す（ほかの操作では、スクロールもフォーカスも残す）
export function usePages(rows, wanted, pathOf) {
  const { go } = useStore();
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(wanted, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = rows.slice(start, start + PAGE_SIZE);
  const listRef = useRef(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (!listRef.current) return;
    listRef.current.scrollIntoView({ block: "start" });
    listRef.current.focus({ preventScroll: true });
  }, [page]);
  const onPick = (next) => {
    moved.current = true;
    go(pathOf(next));
  };
  return { page, pageCount, pageRows, listRef, pager: { page, pageCount, from: start + 1, to: start + pageRows.length, total: rows.length, onPick } };
}

// 一覧のページ送り。ページが多いときは、最初・最後・いまの前後だけを出し、間は「…」にする
export function Pagination({ page, pageCount, from, to, total, onPick }) {
  if (pageCount < 2) return null;
  const pages = [];
  for (let n = 1; n <= pageCount; n += 1) {
    if (pageCount <= 7 || n === 1 || n === pageCount || Math.abs(n - page) <= 1) pages.push(n);
    else if (pages[pages.length - 1] > 0) pages.push(-n);
  }
  return (
    <nav className="pages" aria-label="一覧のページ">
      <p className="pages-range">{from}〜{to} / {total}校</p>
      <div className="pages-row">
        <button type="button" className="page-btn" disabled={page === 1} onClick={() => onPick(page - 1)}><span aria-hidden="true">‹ </span>前へ</button>
        {pages.map((n) => (n > 0 ? (
          <button type="button" className="page-btn" key={n} aria-label={`${n}ページ`} aria-current={n === page ? "page" : undefined} onClick={() => { if (n !== page) onPick(n); }}>{n}</button>
        ) : <span className="pages-gap" key={n} aria-hidden="true">…</span>))}
        <button type="button" className="page-btn" disabled={page === pageCount} onClick={() => onPick(page + 1)}>次へ<span aria-hidden="true"> ›</span></button>
      </div>
    </nav>
  );
}
