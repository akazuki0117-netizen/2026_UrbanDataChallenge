/* ヘッダーの見た目。読み込み中の画面（Loading.tsx）でも使うので、store.tsx と lib/model.ts は読み込まない */
import type { ReactNode, Ref } from "react";
import { Icon } from "./Icon.tsx";

const LOGO = "M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5l6 1.5v9zM10.5 20v-4h3v4";
const MAP = "m3 6 6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5zM9 3.5V18M15 6v14.5";
const LIST = "M9 6h12M9 12h12M9 18h12M3.5 6h1.5M3.5 12h1.5M3.5 18h1.5";
const TRAY = "M3 4h5v16H3zM9.5 4h5v16h-5zM16 4h5v16h-5z";

interface HeaderBarProps {
  view: string;
  go: (path: string) => void;
  onHome: () => void;
  count?: number;
  loading?: boolean;
  menuOpen?: boolean;
  onToggleMenu?: () => void;
  barRef?: Ref<HTMLElement>;
  trayRef?: Ref<HTMLButtonElement>;
  children?: ReactNode;
}

// loading：学校のデータを待っている間。学校名が要る「並べる」は押せず、校数も出さない
export default function HeaderBar({ view, go, onHome, count = 0, loading = false, menuOpen = false, onToggleMenu, barRef, trayRef, children }: HeaderBarProps) {
  const current = (on: boolean) => (on ? "page" : undefined);
  return (
    <header className="bar" ref={barRef}>
      <button type="button" className="logo" id="go-home" aria-label="KOSOKU トップ" onClick={onHome}>
        <Icon d={LOGO} /><span>KOSOKU</span>
      </button>
      <nav className="nav" aria-label="画面">
        <button type="button" className="nav-tab" id="go-analysis" aria-current={current(view === "analysis")} onClick={() => go("analysis")}>
          <Icon d={MAP} /><span>分析</span>
        </button>
        <button type="button" className="nav-tab" id="go-items" aria-current={current(view === "items" || view === "dist")} onClick={() => go("items")}>
          <Icon d={LIST} /><span>項目</span>
        </button>
        <button
          type="button"
          className="nav-tray"
          id="go-compare"
          ref={trayRef}
          disabled={loading}
          aria-haspopup="true"
          aria-expanded={menuOpen ? "true" : "false"}
          aria-controls={loading ? undefined : "compare-menu"}
          aria-current={current(view === "compare")}
          aria-label={loading ? "並べる（読み込み中）" : `並べる（${count}校）`}
          onClick={onToggleMenu}
        >
          <Icon d={TRAY} /><span>並べる</span>
          <span id="compare-count" className={count ? "" : "is-zero"}>{loading ? "\u00a0" : count}</span>
          <span className="nav-caret" aria-hidden="true"></span>
        </button>
      </nav>
      {children}
    </header>
  );
}
