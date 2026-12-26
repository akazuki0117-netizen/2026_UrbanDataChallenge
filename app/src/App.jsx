import { useLayoutEffect, useRef } from "react";
import { useStore } from "./store.jsx";
import { viewKey, TITLES } from "./lib/route.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import Chat from "./components/Chat.jsx";
import TermsDialog from "./components/TermsDialog.jsx";
import ToTop from "./components/ToTop.jsx";
import HomeView from "./views/HomeView.jsx";
import FindView from "./views/FindView.jsx";
import ItemsView from "./views/ItemsView.jsx";
import DistView from "./views/DistView.jsx";
import SchoolView from "./views/SchoolView.jsx";
import CompareView from "./views/CompareView.jsx";
import DataView from "./views/DataView.jsx";
import { DisclaimerView, PrivacyView } from "./views/PolicyView.jsx";
import AnalysisView from "./views/AnalysisView.jsx";
import SitemapView from "./views/SitemapView.jsx";

const VIEWS = {
  home: HomeView,
  find: FindView,
  items: ItemsView,
  dist: DistView,
  school: SchoolView,
  compare: CompareView,
  analysis: AnalysisView,
  data: DataView,
  privacy: PrivacyView,
  disclaimer: DisclaimerView,
  sitemap: SitemapView
};

export default function App() {
  const { route, go, status, setStatus, setMenuOpen } = useStore();
  const mainRef = useRef(null);
  const lastKey = useRef("");
  const key = viewKey(route);
  const View = VIEWS[route.view];

  // 画面を移ったら：一覧を閉じ、上へ戻し、本文にフォーカスを移す。同じ画面のままなら、スクロールとフォーカスは残す
  useLayoutEffect(() => {
    if (key === lastKey.current) return;
    const first = !lastKey.current;
    lastKey.current = key;
    setMenuOpen(false);
    const app = mainRef.current;
    if (route.view === "items" && route.group) {
      const target = [...document.querySelectorAll(".item-group")].find((section) => section.dataset.group === route.group);
      if (target) target.scrollIntoView({ block: "start" });
      app.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, 0);
      if (!first) app.focus({ preventScroll: true });
    }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // タブの名前は、画面の見出しから作る
  useLayoutEffect(() => {
    const heading = mainRef.current && mainRef.current.querySelector("h1");
    document.title = `${heading ? heading.textContent : TITLES[route.view]}｜KŌSOKU（校則）`;
  });

  // 読み上げた文は、次に同じ文が来ても読まれるように消しておく
  useLayoutEffect(() => {
    if (!status) return undefined;
    const id = setTimeout(() => setStatus(""), 1500);
    return () => clearTimeout(id);
  }, [status, setStatus]);

  // ロゴはトップ、「検索」のタブは条件の無い検索の画面へ。すでにその画面にいても、先頭へ戻る
  const goTop = (path) => {
    go(path);
    window.scrollTo(0, 0);
    if (mainRef.current) mainRef.current.focus({ preventScroll: true });
  };

  return (
    <>
      <Header onHome={() => goTop("")} onFind={() => goTop("find")} />
      <TermsDialog />
      <div className="shell">
        <main id="app" tabIndex={-1} ref={mainRef}>
          <View key={key} state={route} />
        </main>
      </div>
      <Footer />
      <p id="status" className="sr-only" role="status" aria-live="polite">{status}</p>
      <ToTop onFind={route.view === "find"} />
      <Chat />
    </>
  );
}
