/* 画面をまたぐ状態：アドレス、並べる学校、反応、学校の画面への入り口、読み上げの文。
 * 並べる学校と反応はこのブラウザ（localStorage）、入り口はこのタブ（sessionStorage）にだけ残す */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import { schoolById } from "./lib/model.ts";
import { loadReactions, saveReactions, REACTION_KINDS } from "./lib/reactions.ts";
import { parseHash, comparePath, findPath } from "./lib/route.ts";
import { anaPath } from "./lib/analysis.ts";
import type { ReactionKind, Reactions, Route, SchoolEntry } from "./types.ts";

const STORAGE_KEY = "kosoku-compare";
const ENTRY_KEY = "kosoku-school-entry";

function loadCompare(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((id) => schoolById(id)).slice(0, 3);
  } catch (error) {
    return [];
  }
}

function saveCompare(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, 3)));
  } catch (error) {
    /* ブラウザが保存を拒んでも、画面の操作は続ける */
  }
}

function loadEntry(): SchoolEntry | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(ENTRY_KEY) || "null");
    return raw && typeof raw.id === "string" ? raw : null;
  } catch (error) {
    return null;
  }
}

function saveEntry(entry: SchoolEntry): void {
  try {
    sessionStorage.setItem(ENTRY_KEY, JSON.stringify(entry));
  } catch (error) {
    /* 保存できなくても、画面の操作は続ける */
  }
}

// 並べるの一覧：閉じている・開いている・「外す」を選ぶために開いている（3校そろっているとき）
type MenuOpen = boolean | "remove";

export interface StoreValue {
  hash: string;
  route: Route;
  go: (path: string, options?: { replace?: boolean }) => void;
  announce: (text: string) => void;
  status: string;
  setStatus: Dispatch<SetStateAction<string>>;
  compareIds: string[];
  toggleCompare: (id: string) => void;
  replaceCompare: (ids: string[]) => void;
  pulse: number;
  menuOpen: MenuOpen;
  setMenuOpen: Dispatch<SetStateAction<MenuOpen>>;
  reactions: Reactions;
  toggleReaction: (id: string, kind: ReactionKind) => void;
  schoolEntry: SchoolEntry | null;
  openSchool: (id: string, fromMenu?: boolean) => void;
  compareAll: boolean;
  setCompareAll: Dispatch<SetStateAction<boolean>>;
  compareOpen: Set<string>;
  toggleCompareRow: (id: string, force?: boolean) => void;
  findMemo: RefObject<{ focusId: string; route: string }>;
}

const Store = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const store = useContext(Store);
  if (!store) throw new Error("useStore は StoreProvider の中で使います");
  return store;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hash, setHash] = useState(() => location.hash);
  const [compareIds, setCompareIds] = useState(loadCompare);
  const [reactions, setReactions] = useState(loadReactions);
  const [schoolEntry, setSchoolEntry] = useState(loadEntry);
  const [menuOpen, setMenuOpen] = useState<MenuOpen>(false);
  const [status, setStatus] = useState("");
  const [pulse, setPulse] = useState(0);
  // 並べるの表：違う項目だけか、開いた行（画面を移っても残す）
  const [compareAll, setCompareAll] = useState(false);
  const [compareOpen, setCompareOpen] = useState(() => new Set<string>());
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

  const go = useCallback((path: string, options?: { replace?: boolean }) => {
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

  const announce = useCallback((text: string) => setStatus(text), []);

  const toggleCompare = useCallback((id: string) => {
    const row = schoolById(id);
    if (!row) return;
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
  const replaceCompare = useCallback((ids: string[]) => {
    setCompareIds(ids);
    saveCompare(ids);
    setStatus(`${ids.length}校を並べる一覧に入れました`);
    setPulse((n) => n + 1);
  }, []);

  const toggleReaction = useCallback((id: string, kind: ReactionKind) => {
    const next = { ...reactions };
    if (next[id] === kind) delete next[id];
    else next[id] = kind;
    setReactions(next);
    saveReactions(next);
    const label = REACTION_KINDS.find((row) => row.id === kind)?.label ?? "";
    setStatus(next[id] ? `${label}を押しました` : `${label}を取り消しました`);
  }, [reactions]);

  // 学校の画面を開く。どこから来たかを覚えて、パンくずと「戻る」に使う
  const openSchool = useCallback((id: string, fromMenu?: boolean) => {
    let entry: SchoolEntry;
    if (!fromMenu && route.view === "dist") entry = { id, kind: "dist", itemId: route.itemId, openValue: route.openValue || "", page: route.page };
    else if (!fromMenu && route.view === "find") entry = { id, kind: "find", path: findPath(route.filters, route.q, route.page) };
    else if (!fromMenu && route.view === "analysis") entry = { id, kind: "analysis", path: anaPath(route) };
    else entry = { id, kind: "compare", path: comparePath(!fromMenu && route.view === "compare" && route.ids.length ? route.ids : compareIds) };
    setSchoolEntry(entry);
    saveEntry(entry);
    go("school/" + id);
  }, [route, go, compareIds]);

  const toggleCompareRow = useCallback((id: string, force?: boolean) => {
    setCompareOpen((current) => {
      const next = new Set(current);
      if (force || !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const value: StoreValue = {
    hash, route, go, announce, status, setStatus,
    compareIds, toggleCompare, replaceCompare, pulse,
    menuOpen, setMenuOpen,
    reactions, toggleReaction,
    schoolEntry, openSchool,
    compareAll, setCompareAll, compareOpen, toggleCompareRow,
    findMemo
  };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}
