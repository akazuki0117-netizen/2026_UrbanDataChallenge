/* トップ：サイトの紹介。機能ごとに画面の小さな見本（HomePreviews）を付け、お知らせ（lib/news.js）を出す。
 * スマホ幅では、機能をお知らせより先に出す。数は、読み込んだデータから数える（文に直接書かない） */
import { ComparePreview, DataPreview, FindPreview, ItemsPreview, MapPreview } from "../components/HomePreviews.jsx";
import { PREF_FILTER, RULE_ITEMS, RULE_PREFS } from "../lib/model.js";
import { NEWS } from "../lib/news.js";
import { TITLES, findPath } from "../lib/route.js";

const n = (count) => count.toLocaleString("ja-JP");
const GUIDES = [
  { path: "find", Preview: FindPreview },
  { path: "compare", Preview: ComparePreview },
  { path: "analysis", Preview: MapPreview },
  { path: "items", Preview: ItemsPreview },
  { path: "data", Preview: DataPreview }
];

export default function HomeView({ state }) {
  return (
    <>
      {state.missing ? <p className="card" role="alert">このアドレスの画面は見つかりませんでした。トップを表示しています。</p> : null}
      <div className="home">
        <section className="home-copy">
          <h1>校則を、<br />同じ項目で見比べる</h1>
          <p>高校の校則は、学校ごとに書き方がばらばらです。KOSOKU は、公開されている校則を{RULE_ITEMS.length}項目に整理し、学校や県をまたいで調べられるようにしました。</p>
        </section>

        <nav className="home-guides" aria-label="機能">
          <ul>
            {GUIDES.map(({ path, Preview }) => (
              <li className={`home-guide is-${path}`} key={path}>
                <a className="home-guide-name" href={`#/${path}`}>{TITLES[path]}</a>
                <Preview />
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
            <li>校則の値があるのは、{RULE_PREFS.length}県の県立高校です。ほかの都道府県の学校は、学校名と場所を検索できます。</li>
            <li>値は、公開されている文書をもとにした AI の下書きです。大事な判断の前に、各校の文書で確かめてください。</li>
            <li>「書いていない」は、文書に記載が見つからないという意味です。自由とは限りません。</li>
            <li>学校の良し悪しを評価するものではありません。</li>
          </ul>
          <a href="#/disclaimer">免責事項を読む</a>
        </section>
      </div>
    </>
  );
}
