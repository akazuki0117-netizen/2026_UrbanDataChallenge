/* トップ：サイトの紹介。機能は、分析と一覧だけに画面の小さな見本（HomePreviews）を付け、ほかは短い文で説明する。お知らせ（lib/news.js）を出す。
 * スマホ幅では、お知らせを機能の前に出す。 */
import { ItemsPreview, MapPreview } from "../components/HomePreviews.jsx";
import { FEATURE_ICONS, Icon } from "../components/common.jsx";
import HomeNews from "../components/HomeNews.jsx";
import SiteIntro from "../components/SiteIntro.jsx";
import { useStore } from "../store.jsx";
import { REGION_FILTER, REGIONS, schoolById } from "../lib/model.js";
import { findPath } from "../lib/route.js";

const HOME_REGIONS = REGIONS;
// 機能に合わせた線画。色だけに頼らず形でも見分けられるようにする。
const GUIDES = [
  { path: "find", label: "学校検索" },
  { path: "compare", label: "学校データ比較" },
  { path: "data", label: "校則ダウンロード" },
  { path: "analysis", label: "校則データ分析", Preview: MapPreview },
  { path: "items", label: "学校データ一覧", Preview: ItemsPreview }

];

export default function HomeView({ state }) {
  const { compareIds, toggleCompare } = useStore();
  return (
    <>
      {state.missing ? <p className="card" role="alert">このアドレスの画面は見つかりませんでした。トップを表示しています。</p> : null}
      <div className="home">
        <section className="home-copy">
          <SiteIntro />
          <p><a href="#/disclaimer/about">このサイトについて</a></p>
        </section>

        <HomeNews />

        <nav className="home-guides" aria-label="機能">
          <ul>
            {GUIDES.map(({ path, label, Preview }) => (
              <li className={`home-guide is-${path}`} key={path}>
                <a className="home-guide-name" href={`#/${path}`}><span className="home-guide-icon"><Icon d={FEATURE_ICONS[path]} /></span>{label}</a>
                {Preview ? <Preview /> : null}
                {path === "compare" ? <div className="home-compare" aria-label="比較する学校">
                  <p className={compareIds.length ? "home-guide-meta" : "home-compare-empty"}>選択中 <strong>{compareIds.length} / 3校</strong></p>
                  {compareIds.length ? <ul>{compareIds.map((id) => { const row = schoolById(id); return row ? <li key={id}><span>{row.name}</span><button type="button" aria-label={`${row.name}を比較から外す`} onClick={() => toggleCompare(id)}>×</button></li> : null; })}</ul> : null}
                </div> : null}
                {path === "data" ? <div className="home-csv" aria-label="CSV形式"><svg viewBox="0 0 64 72" aria-hidden="true" focusable="false"><path d="M9 3h30l16 16v50H9zM39 3v16h16" /><text x="32" y="48" textAnchor="middle">CSV</text></svg></div> : null}
                {path === "find" ? (
                  <>
                  <p className="home-guide-caption">地方から探す</p>
                  <ul className="home-prefs" aria-label="地方から学校を探す">
                    {HOME_REGIONS.map((region) => <li key={region.name}><a className="choice" href={`#/${findPath({ [REGION_FILTER]: [region.name] })}`}>{region.name}</a></li>)}
                  </ul>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>



      </div>
    </>
  );
}
