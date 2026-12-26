/* どの画面でも使う小さな部品 */
import { Fragment, useEffect, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import { useStore } from "../store.tsx";
import { RULE_PREFS, VALUE_TONES, prefName, schoolsFor, schoolsIn } from "../lib/model.ts";
import { eduMarks, eduText } from "../lib/edu.ts";
import type { Crumb, EduItem, EduRow, Item, School } from "../types.ts";

export { Icon } from "./Icon.tsx";

export function PageHead({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string }) {
  return (
    <header className="page-head">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h1>{title}</h1>
      {lead ? <p className="lead">{lead}</p> : null}
    </header>
  );
}

export function Crumbs({ items }: { items: Crumb[] }) {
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

export function ToneChip({ value }: { value: string }) {
  return <span className={`val val-${VALUE_TONES[value] || "mid"}`}>{value}</span>;
}

export function ValChip({ value }: { value: string }) {
  return <span className="val">{value}</span>;
}

// 数える範囲を選ぶ欄（トップ・分布）。校則のある県だけを、校数を添えて出す。item を渡すと、その項目を数える学校の数にする
export function PrefSelect({ value, onChange, item }: { value: number; onChange: (pref: number) => void; item?: Item }) {
  const count = (pref: number) => (item ? schoolsFor(item, pref) : schoolsIn(pref)).length;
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
export function EduShort({ item, row }: { item: EduItem; row: EduRow }) {
  const marks = eduMarks(item, row);
  return (
    <>
      <span className="edu-val">{eduText(item, row)}</span>
      {marks.length ? <span className="edu-mark">{marks.join("・")}</span> : null}
    </>
  );
}

interface SchoolNameButtonProps {
  row: School;
  fromMenu?: boolean;
  className?: string;
  children?: ReactNode;
}
export function SchoolNameButton({ row, fromMenu, className = "t-link", children }: SchoolNameButtonProps) {
  const { openSchool } = useStore();
  return (
    <button type="button" className={className} onClick={() => openSchool(row.id, fromMenu)}>
      {children || row.name}
    </button>
  );
}

export function CompareButton({ row, extraClass = "" }: { row: School; extraClass?: string }) {
  const { compareIds, toggleCompare, setMenuOpen } = useStore();
  const selected = compareIds.includes(row.id);
  const full = compareIds.length >= 3 && !selected;
  const text = selected ? "外す" : full ? "3校まで" : "並べる";
  const label = selected ? `${row.name}を並べる対象から外す` : full ? "並べるのは3校まで。並べる一覧を開く" : `${row.name}を並べる`;
  const onClick = (event: MouseEvent) => {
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

export function SchoolRowButtons({ row }: { row: School }) {
  const { openSchool } = useStore();
  return (
    <span className="row">
      <button type="button" className="btn sub" onClick={() => openSchool(row.id)} aria-label={`${row.name}を開く`}>開く</button>
      <CompareButton row={row} />
    </span>
  );
}

// 押すと、同じ画面の中の見出しへ移る
export function jumpTo(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ block: "start" });
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

export function SecHead({ title, id }: { title: string; id: string }) {
  return <h2 className="sec-h" id={id}>{title}</h2>;
}

// 一覧の1ページに出す学校の数
const PAGE_SIZE = 20;

interface PagerProps {
  page: number;
  pageCount: number;
  from: number;
  to: number;
  total: number;
  onPick: (page: number) => void;
}

// 一覧をページに分ける。wanted はアドレスのページ（多すぎるときは最後のページ）、pathOf はページからアドレスを作る。
// ページを移ったら、listRef の一覧の先頭へ戻す（ほかの操作では、スクロールもフォーカスも残す）
export function usePages<T>(rows: T[], wanted: number, pathOf: (page: number) => string) {
  const { go } = useStore();
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(wanted, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = rows.slice(start, start + PAGE_SIZE);
  const listRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (!listRef.current) return;
    listRef.current.scrollIntoView({ block: "start" });
    listRef.current.focus({ preventScroll: true });
  }, [page]);
  const onPick = (next: number) => {
    moved.current = true;
    go(pathOf(next));
  };
  const pager: PagerProps = { page, pageCount, from: start + 1, to: start + pageRows.length, total: rows.length, onPick };
  return { page, pageCount, pageRows, listRef, pager };
}

// 一覧のページ送り。ページが多いときは、最初・最後・いまの前後だけを出し、間は「…」にする
export function Pagination({ page, pageCount, from, to, total, onPick }: PagerProps) {
  if (pageCount < 2) return null;
  const pages: number[] = [];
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
