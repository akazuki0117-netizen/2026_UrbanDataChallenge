/* 学校のデータを待っている間の画面：ヘッダーとフッターを先に出し、本文の場所にくるくるを出す。
 * lib/model.js は読み込まれたときに学校の一覧を作るので、ここからは（store.jsx・route.js・common.jsx なども含めて）読み込まない */
import { useEffect, useState } from "react";
import { Icon, LOGO_ICON, TABS, TRAY_ICON } from "./Icon.jsx";
import Footer from "./Footer.jsx";
import Wordmark from "./Wordmark.jsx";

const go = (path) => { location.hash = "#/" + path; };
const readView = () => location.hash.replace(/^#\/?/, "").split("/")[0];

export default function Loading() {
  // 押したタブを強調する。画面は、データが届いたあとにアドレスから開く
  const [view, setView] = useState(readView);
  useEffect(() => {
    const onHash = () => setView(readView());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <>
      <header className="bar">
        <button type="button" className="logo" aria-label="KŌSOKU（校則） Beta版 トップ" onClick={() => go("")}>
          <Icon d={LOGO_ICON} /><span className="logo-text"><Wordmark /><span className="logo-beta">Beta版</span></span>
        </button>
        <nav className="nav" aria-label="画面">
          <div className="nav-tabs">
            {TABS.map((tab) => (
              <button type="button" className="nav-tab" key={tab.path} aria-current={tab.views.includes(view) ? "page" : undefined} onClick={() => go(tab.path)}>
                <Icon d={tab.icon} /><span>{tab.label}</span>
              </button>
            ))}
          </div>
          {/* 並べるの一覧は学校名が要るので、読み込むまで押せない */}
          <button type="button" className="nav-tray" disabled aria-label="学校を並べる（読み込み中）">
            <Icon d={TRAY_ICON} /><span>学校を並べる</span>
          </button>
        </nav>
      </header>
      <div className="shell">
        <main id="app" className="loading">
          <span className="spinner" aria-hidden="true"></span>
          <p role="status">学校のデータを読み込んでいます</p>
        </main>
      </div>
      <Footer />
    </>
  );
}
