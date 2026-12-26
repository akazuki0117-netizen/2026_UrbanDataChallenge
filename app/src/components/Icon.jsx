/* 線のアイコン。読み込み中の画面（Loading.jsx）でも使うので、store.jsx と lib/model.js は読み込まない */
export function Icon({ d, className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className}>
      <path d={d} />
    </svg>
  );
}

export const LOGO_ICON = "M12 2v3M12 2.5h4v2h-4M3 20V11l6-1.5V7l3-2 3 2v2.5l6 1.5v9zM10.5 20v-4h3v4";
export const SEARCH_ICON = "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.3 15.3 20.5 20.5";
export const MAP_ICON = "m3 6 6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5zM9 3.5V18M15 6v14.5";
export const LIST_ICON = "M9 6h12M9 12h12M9 18h12M3.5 6h1.5M3.5 12h1.5M3.5 18h1.5";
export const TRAY_ICON = "M3 4h5v16H3zM9.5 4h5v16h-5zM16 4h5v16h-5z";
export const CSV_ICON = "M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16.5v3h15v-3";

// 画面のタブ。スマホ幅では、ハンバーガーのメニューの中に縦に並べる
export const TABS = [
  { path: "find", views: ["find"], icon: SEARCH_ICON, label: "検索" },
  { path: "analysis", views: ["analysis"], icon: MAP_ICON, label: "分析" },
  { path: "items", views: ["items", "dist"], icon: LIST_ICON, label: "項目" },
  { path: "data", views: ["data"], icon: CSV_ICON, label: "データ" }
];
