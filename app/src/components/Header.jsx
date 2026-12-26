/* ヘッダー：ロゴ（トップへ）、検索・分析・項目・データのタブ（スマホ幅ではハンバーガーのメニュー）、並べるの一覧 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "../store.jsx";
import { schoolById } from "../lib/model.js";
import { comparePath } from "../lib/route.js";
import { FEATURE_ICONS, Icon } from "./common.jsx";
import Wordmark from "./Wordmark.jsx";

const LOGO = "M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5l6 1.5v9zM10.5 20v-4h3v4";

function CompareMenu({ menuRef, onClose }) {
  const { compareIds, toggleCompare, openSchool, go, findMemo, menuOpen } = useStore();
  const rows = compareIds.map(schoolById);
  // 移る先がいまと同じ画面でも、一覧は閉じる
  const leave = (path) => {
    onClose();
    go(path);
  };
  // 「外す」を押すとそのボタンが消えるので、次の「外す」（なければ一覧の最初のボタン）へフォーカスを移す
  const removedAt = useRef(-1);
  useEffect(() => {
    if (removedAt.current < 0) return;
    const buttons = menuRef.current.querySelectorAll(".menu-remove");
    const target = buttons[Math.min(removedAt.current, buttons.length - 1)] || menuRef.current.querySelector("button");
    removedAt.current = -1;
    if (target) target.focus();
  }, [compareIds, menuRef]);
  return (
    <div id="compare-menu" className="menu" role="region" aria-label="比較する学校" hidden={!menuOpen} ref={menuRef}>
      <p className="menu-head"><span>{rows.length} / 3</span></p>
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

const BURGER = "M4 6.5h16M4 12h16M4 17.5h16";
const CLOSE = "M6 6l12 12M18 6 6 18";
// 画面のタブ。スマホ幅では、ハンバーガーのメニューの中に縦に並べる
const TABS = [
  { path: "find", views: ["find"], label: "検索" },
  { path: "analysis", views: ["analysis"], label: "分析" },
  { path: "items", views: ["items", "dist"], label: "一覧" },
  { path: "data", views: ["data"], label: "データ" }
];

export default function Header({ onHome, onFind }) {
  const { hash, route, go, compareIds, menuOpen, setMenuOpen, pulse, compareFullPulse } = useStore();
  const barRef = useRef(null);
  const menuRef = useRef(null);
  const trayRef = useRef(null);
  const tabsRef = useRef(null);
  const burgerRef = useRef(null);
  const view = route.view;
  // ハンバーガーのメニュー（スマホ幅だけ）。開いたときのアドレスを覚え、画面が変わるか「並べる」を開いたら閉じる
  const [tabsAt, setTabsAt] = useState(null);
  const tabsOpen = tabsAt === hash && !menuOpen;
  const toggleTabs = () => {
    setMenuOpen(false);
    setTabsAt(tabsOpen ? null : hash);
  };
  const openTab = (path) => {
    if (tabsOpen) {
      setTabsAt(null);
      if (burgerRef.current) burgerRef.current.focus();
    }
    if (path === "find") onFind();
    else go(path);
  };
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

  // ハンバーガーのメニューも、開いたら中へフォーカスを移し、外を押すか Esc で閉じる
  useEffect(() => {
    if (!tabsOpen) return undefined;
    const first = tabsRef.current.querySelector("button");
    if (first) first.focus();
    const onClick = (event) => {
      if (!event.target.closest("#nav-tabs, .nav-burger")) setTabsAt(null);
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setTabsAt(null);
      if (burgerRef.current) burgerRef.current.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [tabsOpen]);

  useEffect(() => {
    const button = trayRef.current;
    if (!compareFullPulse || !button) return;
    button.classList.remove("compare-full-alert");
    void button.offsetWidth;
    button.classList.add("compare-full-alert");
    const timer = window.setTimeout(() => button.classList.remove("compare-full-alert"), 1200);
    return () => window.clearTimeout(timer);
  }, [compareFullPulse]);

  // 学校を足したら、一覧は開かずにボタンを光らせる
  useEffect(() => {
    const button = trayRef.current;
    if (!pulse || !button || menuOpen) return;
    button.classList.remove("pulse");
    void button.offsetWidth;
    button.classList.add("pulse");
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = (on) => (on ? "page" : undefined);
  return (
    <header className="bar" ref={barRef}>
      <button type="button" className="logo" id="go-home" aria-label="KŌSOKU（校則） Beta版 ホーム" aria-current={current(view === "home")} onClick={onHome}>
        <Icon d={LOGO} /><span className="logo-text"><Wordmark /><span className="logo-beta">Beta版</span></span>
      </button>
      <nav className="nav" aria-label="画面">
        <div id="nav-tabs" className={`nav-tabs${tabsOpen ? " is-open" : ""}`} ref={tabsRef}>
          {TABS.map((tab) => (
            <button type="button" className="nav-tab" id={`go-${tab.path}`} key={tab.path} aria-current={current(tab.views.includes(view))} onClick={() => openTab(tab.path)}>
              <Icon d={FEATURE_ICONS[tab.path]} /><span>{tab.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="nav-tray"
          id="go-compare"
          ref={trayRef}
          aria-haspopup="true"
          aria-expanded={menuOpen ? "true" : "false"}
          aria-controls="compare-menu"
          aria-current={current(view === "compare")}
          aria-label={`比較する学校（${compareIds.length}校）`}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Icon d={FEATURE_ICONS.compare} /><span>比較</span>
          <span id="compare-count" className={compareIds.length ? "" : "is-zero"}>{compareIds.length}</span>
          <span className="nav-caret" aria-hidden="true"></span>
        </button>
        <button type="button" className="nav-burger" ref={burgerRef} aria-expanded={tabsOpen ? "true" : "false"} aria-controls="nav-tabs" aria-label={tabsOpen ? "メニューを閉じる" : "メニューを開く"} onClick={toggleTabs}>
          <Icon d={tabsOpen ? CLOSE : BURGER} />
        </button>
      </nav>
      <CompareMenu menuRef={menuRef} onClose={closeMenu} />
    </header>
  );
}
