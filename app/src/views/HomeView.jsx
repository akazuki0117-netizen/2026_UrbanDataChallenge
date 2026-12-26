/* トップ：サイトの紹介。機能は、分析と一覧だけに画面の小さな見本（HomePreviews）を付け、ほかは短い文で説明する。お知らせ（lib/news.js）を出す。
 * スマホ幅では、機能をお知らせより先に出す。数は、読み込んだデータから数える（文に直接書かない） */
import { ItemsPreview, MapPreview } from "../components/HomePreviews.jsx";
import { CSV_ICON, Icon, LIST_ICON, MAP_ICON, SEARCH_ICON, TRAY_ICON } from "../components/common.jsx";
import { PREF_FILTER, RULE_PREFS } from "../lib/model.js";
import { NEWS } from "../lib/news.js";
import { TITLES, findPath } from "../lib/route.js";

const n = (count) => count.toLocaleString("ja-JP");
const GUIDES = [
  { path: "find", icon: SEARCH_ICON, text: "学校名や場所、校則の条件から、高校を探せます。" },
  { path: "compare", icon: TRAY_ICON, text: "2〜3校の校則と基本情報を、項目ごとに並べて見比べられます。" },
  { path: "data", icon: CSV_ICON, text: "校則のデータを、表計算ソフトで開ける CSV で保存できます。" },
  { path: "analysis", icon: MAP_ICON, Preview: MapPreview },
  { path: "items", icon: LIST_ICON, Preview: ItemsPreview }
];

export default function HomeView({ state }) {
  return (
    <>
      {state.missing ? <p className="card" role="alert">このアドレスの画面は見つかりませんでした。トップを表示しています。</p> : null}
      <div className="home">
        <section className="home-copy">
          <h1>校則を、<br />同じ項目で見比べる</h1>
          <p>KŌSOKU（校則）は、高校の公開校則を横並びで比較できるデータベースです。</p>
          <p>「生徒指導提要」や若者の意識調査を踏まえ、「見直しの手続き」「頭髪」「服装・身だしなみ」「生活」の4分野で項目を設計。学校ごとに異なる書式の校則を共通フォーマットに整えることで、学校や地域を越えた可視化を目指しています。</p>
        </section>

        <nav className="home-guides" aria-label="機能">
          <ul>
            {GUIDES.map(({ path, icon, text, Preview }) => (
              <li className={`home-guide is-${path}`} key={path}>
                <a className="home-guide-name" href={`#/${path}`}><span className="home-guide-icon"><Icon d={icon} /></span>{TITLES[path]}</a>
                {Preview ? <Preview /> : <p className="home-guide-text">{text}</p>}
                {path === "find" ? (
                  <ul className="home-prefs" aria-label="校則データのある県">
                    {RULE_PREFS.map((pref) => <li key={pref.code}><a className="choice" href={`#/${findPath({ [PREF_FILTER]: [String(pref.code)] })}`}>{pref.name} {n(pref.count)}校</a></li>)}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>

        <section className="card home-news" aria-labelledby="home-news">
          <h2 id="home-news">お知らせ</h2>
          <ul>
            {NEWS.map((row) => (
              <li key={row.date + row.text}>
                <time dateTime={row.date}>{row.date.replaceAll("-", ".")}</time>
                {row.path ? <a href={`#/${row.path}`}>{row.text}</a> : <span>{row.text}</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="home-care" aria-label="注意">
          <ul>
            <li>校則の各項目における「書いていない」は、参照先の文書から判別できなかったことを示します。詳細は、各学校の画面に記載の参照先をご確認ください。</li>
            <li>当サイトは、学校の優劣を評価するものではありません。</li>
          </ul>
          <a href="#/disclaimer">免責事項を読む</a>
        </section>
      </div>
    </>
  );
}
