/* トップ：サイトの紹介。何が分かるかを実際の内訳で見せ、検索・並べる・分析・項目・データの画面へ案内する。
 * 数はすべて読み込んだデータから数える（文に直接書かない） */
import { useStore } from "../store.jsx";
import { FIND_ROWS, PREF_FILTER, RULE_ITEMS, RULE_PREFS, SCHOOLS, countOf, itemById, segTone } from "../lib/model.js";
import { findPath } from "../lib/route.js";

const n = (count) => count.toLocaleString("ja-JP");
const SAMPLES = ["hair_dye", "smartphone", "part_time_job", "uniform_choice"].map((id) => {
  const item = itemById(id);
  return {
    item,
    parts: item.values.map((value, index) => ({ value, count: countOf(id, value), tone: segTone(value, index, item) })).filter((part) => part.count)
  };
});
const GUIDES = [
  { path: "find", title: "学校を検索する", text: `全国${n(FIND_ROWS.length)}校を、地域・学校名・校則の項目で絞り込めます。` },
  { path: "compare", title: "学校を並べる", text: "気になる学校を3校まで選び、同じ項目を横に並べて違いを見られます。" },
  { path: "analysis", title: "地図で分析する", text: "都道府県から市区町村、学校へと範囲を変えて、内訳の違いを見られます。" },
  { path: "items", title: "項目から調べる", text: "頭髪、服装、スマホ、見直しの手続きなど、項目ごとに学校数を確かめられます。" },
  { path: "data", title: "データをダウンロードする", text: "整理したデータを、利用規約を確かめたうえで CSV で保存できます。" }
];

export default function HomeView({ state }) {
  const { compareIds } = useStore();
  return (
    <div className="home">
      {state.missing ? <p className="card" role="alert">このアドレスの画面は見つかりませんでした。トップを表示しています。</p> : null}
      <section className="home-hero">
        <div className="home-copy">
          <h1>校則を、<br />同じ項目で見比べる</h1>
          <p>高校の校則は、学校ごとに書き方がばらばらです。KOSOKU は、公開されている校則を{RULE_ITEMS.length}項目に整理し、学校や県をまたいで調べられるようにしました。</p>
          <div className="home-cta">
            <a className="btn" href="#/find">学校を検索する</a>
            <a className="btn sub" href="#/analysis">地図で見る</a>
          </div>
        </div>
        <div className="card home-sample">
          <h2>{RULE_PREFS.length}県{n(SCHOOLS.length)}校の校則の内訳</h2>
          {SAMPLES.map(({ item, parts }) => (
            <div className="home-row" key={item.id}>
              <h3 id={`home-${item.id}`}>{item.label}</h3>
              <div className="home-strip" aria-hidden="true">
                {parts.map((part) => <span key={part.value} className={part.tone} style={{ flex: `${part.count} ${part.count} 0` }}></span>)}
              </div>
              <ul className="home-keys" aria-labelledby={`home-${item.id}`}>
                {parts.map((part) => (
                  <li key={part.value}>
                    <a href={`#/${findPath({ [item.id]: [part.value] })}`}><i className={part.tone} aria-hidden="true"></i>{part.value}<span>{n(part.count)}校</span></a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="meta">値を押すと、当てはまる学校を検索します。</p>
        </div>
      </section>

      <section aria-labelledby="home-guide">
        <h2 id="home-guide">できること</h2>
        <ul className="home-guides">
          {GUIDES.map((row) => (
            <li key={row.path}>
              <a href={`#/${row.path}`}>{row.title}</a>
              <p>{row.text}{row.path === "compare" && compareIds.length ? `（いま${compareIds.length}校を選んでいます）` : ""}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="home-notes">
        <section aria-labelledby="home-scope">
          <h2 id="home-scope">校則を調べられる県</h2>
          <p>校則の値があるのは、次の{RULE_PREFS.length}県の県立高校です。ほかの都道府県の学校は、学校名と場所を検索できます。</p>
          <ul className="home-prefs">
            {RULE_PREFS.map((pref) => <li key={pref.code}><a className="choice" href={`#/${findPath({ [PREF_FILTER]: [String(pref.code)] })}`}>{pref.name} {n(pref.count)}校</a></li>)}
          </ul>
        </section>
        <section aria-labelledby="home-care">
          <h2 id="home-care">見るときの注意</h2>
          <ul className="home-care">
            <li>値は、公開されている文書をもとにした AI の下書きです。大事な判断の前に、各校の文書で確かめてください。</li>
            <li>「書いていない」は、文書に記載が見つからないという意味です。自由とは限りません。</li>
            <li>学校の良し悪しを評価するものではありません。</li>
          </ul>
          <p><a href="#/disclaimer">免責事項を読む</a></p>
        </section>
      </div>
    </div>
  );
}
