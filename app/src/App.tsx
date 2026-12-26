import { useLayoutEffect, useRef } from "react";
import { useStore } from "./store.tsx";
import { viewKey, TITLES } from "./lib/route.ts";
import Header from "./components/Header.tsx";
import Footer from "./components/Footer.tsx";
import Chat from "./components/Chat.tsx";
import FindView from "./views/FindView.tsx";
import ItemsView from "./views/ItemsView.tsx";
import DistView from "./views/DistView.tsx";
import SchoolView from "./views/SchoolView.tsx";
import CompareView from "./views/CompareView.tsx";
import AnalysisView from "./views/AnalysisView.tsx";
import type { Route } from "./types.ts";

function renderView(route: Route, key: string) {
  switch (route.view) {
    case "find": return <FindView key={key} state={route} />;
    case "items": return <ItemsView key={key} state={route} />;
    case "dist": return <DistView key={key} state={route} />;
    case "school": return <SchoolView key={key} state={route} />;
    case "compare": return <CompareView key={key} state={route} />;
    case "analysis": return <AnalysisView key={key} state={route} />;
  }
}

export default function App() {
  const { route, go, status, setStatus, setMenuOpen } = useStore();
  const mainRef = useRef<HTMLElement>(null);
  const lastKey = useRef("");
  const key = viewKey(route);

  // 画面を移ったら：一覧を閉じ、上へ戻し、本文にフォーカスを移す。同じ画面のままなら、スクロールとフォーカスは残す
  useLayoutEffect(() => {
    if (key === lastKey.current) return;
    const first = !lastKey.current;
    lastKey.current = key;
    setMenuOpen(false);
    const app = mainRef.current;
    if (!app) return;
    if (route.view === "items" && route.group) {
      const target = [...document.querySelectorAll<HTMLElement>(".item-group")].find((section) => section.dataset.group === route.group);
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
    document.title = `${heading ? heading.textContent : TITLES[route.view]}｜KOSOKU`;
  });

  // 読み上げた文は、次に同じ文が来ても読まれるように消しておく
  useLayoutEffect(() => {
    if (!status) return undefined;
    const id = setTimeout(() => setStatus(""), 1500);
    return () => clearTimeout(id);
  }, [status, setStatus]);

  // ロゴは、条件を選んだ「探す」の画面からでも、まっさらなトップの先頭へ戻る
  const goHome = () => {
    go("");
    window.scrollTo(0, 0);
    if (mainRef.current) mainRef.current.focus({ preventScroll: true });
  };

  return (
    <>
      <Header onHome={goHome} />
      <div className="shell">
        <main id="app" tabIndex={-1} ref={mainRef}>
          {renderView(route, key)}
        </main>
      </div>
      <Footer />
      <p id="status" className="sr-only" role="status" aria-live="polite">{status}</p>
      <Chat />
    </>
  );
}
