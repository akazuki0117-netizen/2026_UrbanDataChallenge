/* 画面をまたぐ状態：アドレス、並べる学校、反応、学校の画面への入り口、読み上げの文。
 * 並べる学校と反応はこのブラウザ（localStorage）、入り口はこのタブ（sessionStorage）にだけ残す */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { schoolById } from "./lib/model.js";
import { loadReactions, saveReactions, REACTION_KINDS } from "./lib/reactions.js";
import { csvSave } from "./lib/csv.js";
import { parseHash, comparePath, findPath } from "./lib/route.js";
import { anaPath } from "./lib/analysis.js";

const STORAGE_KEY = "kosoku-compare";
const ENTRY_KEY = "kosoku-school-entry";

function loadCompare() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((id) => schoolById(id)).slice(0, 3);
  } catch (error) {
    return [];
  }
}

function saveCompare(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, 3)));
  } catch (error) {
    /* ブラウザが保存を拒んでも、画面の操作は続ける */
  }
}

function loadEntry() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(ENTRY_KEY) || "null");
    return raw && typeof raw.id === "string" ? raw : null;
  } catch (error) {
    return null;
  }
}

function saveEntry(entry) {
  try {
    sessionStorage.setItem(ENTRY_KEY, JSON.stringify(entry));
  } catch (error) {
    /* 保存できなくても、画面の操作は続ける */
  }
}

const Store = createContext(null);

export function useStore() {
  return useContext(Store);
}

export function StoreProvider({ children }) {
  const [hash, setHash] = useState(() => location.hash);
  const [compareIds, setCompareIds] = useState(loadCompare);
  const [reactions, setReactions] = useState(loadReactions);
  const [schoolEntry, setSchoolEntry] = useState(loadEntry);
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [pulse, setPulse] = useState(0);
  const [compareFullPulse, setCompareFullPulse] = useState(0);
  const signalCompareFull = useCallback(() => {
    setCompareFullPulse((n) => n + 1);
    setStatus("比較できる学校は3校までです。上部の比較から学校を外してください。");
  }, []);
  // 並べるの表：違う項目だけか、開いた行（画面を移っても残す）
  const [compareAll, setCompareAll] = useState(false);
  const [compareOpen, setCompareOpen] = useState(() => new Set());
  // 探すの画面で、いま値を出している項目。最後に開いた「探す」のアドレス（並べるの一覧から戻る先）
  const findMemo = useRef({ focusId: "", route: "find" });

  const route = useMemo(() => parseHash(hash), [hash]);

  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener("hashchange", onHash);
    if (!location.hash) location.hash = "#/";
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (route.view === "find") findMemo.current.route = findPath(route.filters, route.q, route.page);
  }, [route]);

  const go = useCallback((path, options) => {
    const next = "#/" + path;
    if (location.hash === next) {
      setHash(next);
      return;
    }
    if (options && options.replace) {
      history.replaceState(null, "", next);
      setHash(next);
      return;
    }
    location.hash = next;
  }, []);

  const announce = useCallback((text) => setStatus(text), []);

  const toggleCompare = useCallback((id) => {
    const row = schoolById(id);
    const adding = !compareIds.includes(id);
    if (adding && compareIds.length >= 3) return;
    const next = adding ? compareIds.concat(id) : compareIds.filter((other) => other !== id);
    setCompareIds(next);
    saveCompare(next);
    // 自分の一覧を並べて見ているときは、アドレスの学校もそろえる（人から届いたアドレスの学校は変えない）
    if (route.view === "compare" && comparePath(route.ids) === comparePath(compareIds)) go(comparePath(next), { replace: true });
    setStatus(adding
      ? `${row.name}を比較に追加しました（${next.length} / 3）`
      : `${row.name}を比較から外しました（${next.length} / 3）`);
    if (adding) setPulse((n) => n + 1);
  }, [compareIds, route, go]);

  // 人から届いたアドレスの学校を、自分の一覧に入れる（いまの一覧と入れかえる）
  const replaceCompare = useCallback((ids) => {
    setCompareIds(ids);
    saveCompare(ids);
    setStatus(`${ids.length}校を比較リストに入れました`);
    setPulse((n) => n + 1);
  }, []);

  // ダウンロードは、利用規約（TermsDialog）に同意してから始める。画面を移ったら取りやめる
  const [pendingCsv, setPendingCsv] = useState(null);
  const downloadCsv = useCallback((rows, name) => setPendingCsv({ rows, name }), []);
  const cancelCsv = useCallback(() => setPendingCsv(null), []);
  const confirmCsv = useCallback(() => {
    if (!pendingCsv) return;
    csvSave(pendingCsv.rows, pendingCsv.name);
    setStatus(`${pendingCsv.rows.length}校の CSV をダウンロードしました`);
    setPendingCsv(null);
  }, [pendingCsv]);
  useEffect(() => setPendingCsv(null), [hash]);

  const toggleReaction = useCallback((id, kind) => {
    const next = { ...reactions };
    if (next[id] === kind) delete next[id];
    else next[id] = kind;
    setReactions(next);
    saveReactions(next);
    const label = REACTION_KINDS.find((row) => row.id === kind).label;
    setStatus(next[id] ? `${label}を押しました` : `${label}を取り消しました`);
  }, [reactions]);

  // 学校の画面を開く。どこから来たかを覚えて、パンくずと「戻る」に使う
  const openSchool = useCallback((id, fromMenu) => {
    let entry;
    if (!fromMenu && route.view === "dist") entry = { id, kind: "dist", itemId: route.itemId, openValue: route.openValue || "", page: route.page, pref: route.pref };
    else if (!fromMenu && route.view === "find") entry = { id, kind: "find", path: findPath(route.filters, route.q, route.page) };
    else if (!fromMenu && route.view === "analysis") entry = { id, kind: "analysis", path: anaPath(route) };
    else entry = { id, kind: "compare", path: comparePath(!fromMenu && route.view === "compare" && route.ids.length ? route.ids : compareIds) };
    setSchoolEntry(entry);
    saveEntry(entry);
    go("school/" + id);
  }, [route, go, compareIds]);

  const toggleCompareRow = useCallback((id, force) => {
    setCompareOpen((current) => {
      const next = new Set(current);
      if (force || !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const value = {
    hash, route, go, announce, status, setStatus,
    compareIds, toggleCompare, replaceCompare, pulse, compareFullPulse, signalCompareFull,
    downloadCsv, pendingCsv, confirmCsv, cancelCsv,
    menuOpen, setMenuOpen,
    reactions, toggleReaction,
    schoolEntry, openSchool,
    compareAll, setCompareAll, compareOpen, toggleCompareRow,
    findMemo
  };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}
