/* 学校のデータを待っている間の画面：ヘッダーとフッターを先に出し、本文の場所にくるくるを出す。
 * lib/model.ts は読み込まれたときに学校の一覧を作るので、ここからは（route.ts・common.tsx なども含めて）読み込まない */
import { useEffect, useState } from "react";
import HeaderBar from "./HeaderBar.tsx";
import Footer from "./Footer.tsx";

const go = (path: string) => { location.hash = "#/" + path; };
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
      <HeaderBar view={view} go={go} onHome={() => go("")} loading />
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
