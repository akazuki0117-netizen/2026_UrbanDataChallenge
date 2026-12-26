/* ヘッダー：ロゴ、分析・項目のタブ、並べるの一覧 */
import { useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { useStore } from "../store.tsx";
import { schoolsByIds } from "../lib/model.ts";
import { comparePath } from "../lib/route.ts";
import HeaderBar from "./HeaderBar.tsx";

function CompareMenu({ menuRef, onClose }: { menuRef: RefObject<HTMLDivElement | null>; onClose: () => void }) {
  const { compareIds, toggleCompare, openSchool, go, findMemo, menuOpen } = useStore();
  const rows = schoolsByIds(compareIds);
  // 移る先がいまと同じ画面でも、一覧は閉じる
  const leave = (path: string) => {
    onClose();
    go(path);
  };
  // 「外す」を押すとそのボタンが消えるので、次の「外す」（なければ一覧の最初のボタン）へフォーカスを移す
  const removedAt = useRef(-1);
  useEffect(() => {
    const menu = menuRef.current;
    if (removedAt.current < 0 || !menu) return;
    const buttons = menu.querySelectorAll<HTMLElement>(".menu-remove");
    const target = buttons[Math.min(removedAt.current, buttons.length - 1)] || menu.querySelector("button");
    removedAt.current = -1;
    if (target) target.focus();
  }, [compareIds, menuRef]);
  return (
    <div id="compare-menu" className="menu" role="region" aria-label="並べる学校" hidden={!menuOpen} ref={menuRef}>
      <p className="menu-head"><span>並べる</span><span>{rows.length} / 3</span></p>
      {rows.length ? (
        <ul className="menu-list">
          {rows.map((row, index) => (
            <li className="menu-row" key={row.id}>
              <button type="button" className="menu-name" onClick={() => { onClose(); openSchool(row.id, true); }}>{row.name}</button>
              <button type="button" className="menu-remove" onClick={() => { removedAt.current = index; toggleCompare(row.id); }} aria-label={`${row.name}を外す`}>外す</button>
            </li>
          ))}
        </ul>
      ) : <p className="menu-empty">0校</p>}
      <div className="menu-foot">
        {rows.length >= 2 ? <button type="button" className="btn" onClick={() => leave(comparePath(compareIds))}>並べて見る</button> : null}
        {rows.length < 3 ? (
          <div className="row">
            <button type="button" className="btn sub" onClick={() => leave("items")}>項目から選ぶ</button>
            <button type="button" className="btn sub" onClick={() => leave(findMemo.current.route)}>条件で探す</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function Header({ onHome }: { onHome: () => void }) {
  const { route, go, compareIds, menuOpen, setMenuOpen, pulse } = useStore();
  const barRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLButtonElement>(null);
  // 閉じたら「並べる」のボタンへフォーカスを戻す（画面が変わるときは、そのあと本文へ移る）
  const closeMenu = () => {
    setMenuOpen(false);
    if (trayRef.current) trayRef.current.focus();
  };

  // ヘッダーの高さ（一覧を開くと伸びる）を CSS に渡す。見出しへ移るときの余白に使う
  useLayoutEffect(() => {
    const measure = () => {
      if (barRef.current) document.documentElement.style.setProperty("--bar-h", barRef.current.offsetHeight + "px");
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [menuOpen, compareIds.length]);

  // 開いたら一覧の中へフォーカスを移す
  useEffect(() => {
    if (!menuOpen || !menuRef.current) return;
    const target = (menuOpen === "remove" && menuRef.current.querySelector<HTMLElement>(".menu-remove")) || menuRef.current.querySelector("button");
    if (target) target.focus();
  }, [menuOpen]);

  // 一覧の外を押す、Esc で閉じる
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest("#compare-menu, #go-compare")) return;
      if (!document.contains(event.target)) return;
      setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      if (trayRef.current) trayRef.current.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, setMenuOpen]);

  // 学校を足したら、一覧は開かずにボタンを光らせる
  useEffect(() => {
    const button = trayRef.current;
    if (!pulse || !button || menuOpen) return;
    button.classList.remove("pulse");
    void button.offsetWidth;
    button.classList.add("pulse");
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <HeaderBar
      view={route.view}
      go={go}
      onHome={onHome}
      count={compareIds.length}
      menuOpen={!!menuOpen}
      onToggleMenu={() => setMenuOpen(!menuOpen)}
      barRef={barRef}
      trayRef={trayRef}
    >
      <CompareMenu menuRef={menuRef} onClose={closeMenu} />
    </HeaderBar>
  );
}
