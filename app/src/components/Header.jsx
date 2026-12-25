/* ヘッダー：ロゴ、分析・項目のタブ、並べるの一覧 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { useStore } from "../store.jsx";
import { schoolById } from "../lib/model.js";
import HeaderBar from "./HeaderBar.jsx";

function CompareMenu({ menuRef }) {
  const { compareIds, toggleCompare, openSchool, go, findMemo, menuOpen } = useStore();
  const rows = compareIds.map(schoolById);
  return (
    <div id="compare-menu" className="menu" role="region" aria-label="並べる学校" hidden={!menuOpen} ref={menuRef}>
      <p className="menu-head"><span>並べる</span><span>{rows.length} / 3</span></p>
      {rows.length ? (
        <ul className="menu-list">
          {rows.map((row) => (
            <li className="menu-row" key={row.id}>
              <button type="button" className="menu-name" onClick={() => openSchool(row.id, true)}>{row.name}</button>
              <button type="button" className="menu-remove" onClick={() => toggleCompare(row.id)} aria-label={`${row.name}を外す`}>外す</button>
            </li>
          ))}
        </ul>
      ) : <p className="menu-empty">0校</p>}
      <div className="menu-foot">
        {rows.length >= 2 ? <button type="button" className="btn" onClick={() => go("compare")}>並べて見る</button> : null}
        {rows.length < 3 ? (
          <div className="row">
            <button type="button" className="btn sub" onClick={() => go("items")}>項目から選ぶ</button>
            <button type="button" className="btn sub" onClick={() => go(findMemo.current.route)}>条件で探す</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function Header({ onHome }) {
  const { route, go, compareIds, menuOpen, setMenuOpen, pulse } = useStore();
  const barRef = useRef(null);
  const menuRef = useRef(null);
  const trayRef = useRef(null);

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
    const target = (menuOpen === "remove" && menuRef.current.querySelector(".menu-remove")) || menuRef.current.querySelector("button");
    if (target) target.focus();
  }, [menuOpen]);

  // 一覧の外を押す、Esc で閉じる
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onClick = (event) => {
      if (event.target.closest("#compare-menu, #go-compare")) return;
      if (!document.contains(event.target)) return;
      setMenuOpen(false);
    };
    const onKey = (event) => {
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
      <CompareMenu menuRef={menuRef} />
    </HeaderBar>
  );
}
