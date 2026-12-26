/* 画面をまたぐ状態：アドレス、並べる学校、反応、学校の画面への入り口、読み上げの文。
 * 反応の件数は DB の値。並べる学校と、自分がどの反応を押したかはこのブラウザ（localStorage）、入り口はこのタブ（sessionStorage）にだけ残す */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { schoolById } from "./lib/model.js";
import { listReactions, saveReaction } from "./api/reactionsController.ts";
import { REACTION_KEY, REACTION_KINDS, loadReactions, loadVoter, recordReaction, toAllCounts, toCounts } from "./lib/reactions.js";
import { csvSave } from "./lib/csv.js";
import { parseHash, comparePath, findPath, viewKey } from "./lib/route.js";
import { anaPath } from "./lib/analysis.js";

const STORAGE_KEY = "kosoku-compare";
const ENTRY_KEY = "kosoku-school-entry";

function loadCompare() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.map((id) => schoolById(id)?.id).filter(Boolean))].slice(0, 3);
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
  // 反応の件数：status は loading・ready・error。error のときは件数を持たない
  const [reactionData, setReactionData] = useState({ status: "loading", counts: null });
  const [savingReactions, setSavingReactions] = useState([]);
  const [failedReaction, setFailedReaction] = useState("");
  const savingRef = useRef(new Set());
  const [schoolEntry, setSchoolEntry] = useState(loadEntry);
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [pulse, setPulse] = useState(0);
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
      ? `${row.name}を並べる対象に入れました（${next.length} / 3）`
      : `${row.name}を並べる対象から外しました（${next.length} / 3）`);
    if (adding) setPulse((n) => n + 1);
  }, [compareIds, route, go]);

  // 人から届いたアドレスの学校を、自分の一覧に入れる（いまの一覧と入れかえる）
  const replaceCompare = useCallback((ids) => {
    setCompareIds(ids);
    saveCompare(ids);
    setStatus(`${ids.length}校を並べる一覧に入れました`);
    setPulse((n) => n + 1);
  }, []);

  // ダウンロードは、利用規約（TermsDialog）に同意してから始める。画面を移ったら取りやめる
  const [pendingCsv, setPendingCsv] = useState(null);
  const downloadCsv = useCallback((rows, name) => setPendingCsv({ rows, name }), []);
  const cancelCsv = useCallback(() => setPendingCsv(null), []);
  // 文書のリンクを DB から取ってから保存する。csvState は、取っている間が saving、取れなかったら error
  const [csvState, setCsvState] = useState("");
  const pendingRef = useRef(null);
  useEffect(() => {
    pendingRef.current = pendingCsv;
    setCsvState("");
  }, [pendingCsv]);
  const confirmCsv = useCallback(async () => {
    if (!pendingCsv) return;
    setCsvState("saving");
    const still = () => pendingRef.current === pendingCsv; // 待っている間に取りやめたら保存しない
    try {
      if (!(await csvSave(pendingCsv.rows, pendingCsv.name, still))) return;
      setStatus(`${pendingCsv.rows.length}校の CSV をダウンロードしました`);
      setPendingCsv(null);
    } catch (error) {
      console.error(error);
      if (still()) setCsvState("error");
    }
  }, [pendingCsv]);
  useEffect(() => setPendingCsv(null), [hash]);

  // 反応を出す画面を開くたびに、最新の件数を取り直す。取り直す間は、前に取った件数を出したままにする
  const reactionSeq = useRef(0); // 遅れて届いた古い応答で、新しい件数を上書きしない
  const fetchReactions = useCallback(() => {
    const seq = ++reactionSeq.current;
    listReactions().then((rows) => {
      const counts = toAllCounts(rows);
      if (seq === reactionSeq.current) setReactionData({ status: "ready", counts });
    }).catch((error) => {
      console.error(error);
      if (seq === reactionSeq.current) setReactionData({ status: "error", counts: null });
    });
  }, []);

  const reloadReactions = useCallback(() => {
    setReactionData({ status: "loading", counts: null });
    fetchReactions();
  }, [fetchReactions]);

  const reactionView = route.view === "dist" ? viewKey(route) : "";
  useEffect(() => {
    if (reactionView) fetchReactions();
  }, [reactionView, fetchReactions]);

  // 別のタブで押した分を、ボタンに反映する
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === REACTION_KEY || event.key === null) setReactions(loadReactions());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 件数は DB が数える。保存できてから、返ってきた件数と、自分が押した記録を画面に反映する
  const toggleReaction = useCallback(async (id, kind) => {
    if (reactionData.status !== "ready" || savingRef.current.has(id)) return;
    savingRef.current.add(id);
    setSavingReactions([...savingRef.current]);
    setFailedReaction("");
    const voter = loadVoter();
    const to = loadReactions()[id] === kind ? null : kind;
    try {
      const counts = toCounts(await saveReaction(voter, id, to));
      reactionSeq.current++; // 保存の前に始めた取り直しの結果は、もう古い
      setReactions(recordReaction(voter, id, to));
      setReactionData((data) => (data.counts ? { ...data, counts: { ...data.counts, [id]: counts } } : data));
      const label = REACTION_KINDS.find((row) => row.id === kind)?.label ?? "";
      setStatus(to ? `${label}を押しました` : `${label}を取り消しました`);
    } catch (error) {
      console.error(error);
      setFailedReaction(id);
    } finally {
      savingRef.current.delete(id);
      setSavingReactions([...savingRef.current]);
    }
  }, [reactionData.status]);

  // 学校の画面を開く。どこから来たかを覚えて、パンくずと「戻る」に使う
  const openSchool = useCallback((id, fromMenu) => {
    let entry;
    if (!fromMenu && route.view === "dist") entry = { id, kind: "dist", itemId: route.itemId, openValue: route.openValue || "", page: route.page };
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
    compareIds, toggleCompare, replaceCompare, pulse,
    downloadCsv, pendingCsv, confirmCsv, cancelCsv, csvState,
    menuOpen, setMenuOpen,
    reactions, toggleReaction, reactionData, reloadReactions, savingReactions, failedReaction,
    schoolEntry, openSchool,
    compareAll, setCompareAll, compareOpen, toggleCompareRow,
    findMemo
  };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}
