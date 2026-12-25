import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { listSchools } from "./api/schoolsController.js";
import { applySchools } from "./lib/schoolData.js";
import Loading from "./components/Loading.jsx";
import "./styles/style.css";
import "./styles/chat.css";

const LOAD_TIMEOUT_MS = 10000;
const root = createRoot(document.getElementById("root"));

function LoadError() {
  return (
    <main role="alert" style={{ padding: "48px 24px", textAlign: "center" }}>
      <h1>学校のデータを読み込めませんでした</h1>
      <p>時間をおいて、もう一度読み込んでください。</p>
      <button type="button" className="btn" onClick={() => location.reload()}>もう一度読み込む</button>
    </main>
  );
}

// 学校の一覧は model.js が読み込まれたときに作られるので、バックエンドの値がそろってから画面のコードを読み込む。
// それまでは、データの要らないヘッダーとフッターだけを先に出す（Loading）。
// 取れないときは、手元のデータでは代用せず、エラーを出す
async function start() {
  try {
    applySchools(await listSchools({ signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) }));
    const [{ StoreProvider }, { default: App }] = await Promise.all([import("./store.jsx"), import("./App.jsx")]);
    root.render(
      <StrictMode>
        <StoreProvider>
          <App />
        </StoreProvider>
      </StrictMode>
    );
  } catch (error) {
    console.error(error);
    root.render(<LoadError />);
  }
}

root.render(<Loading />);
start();
