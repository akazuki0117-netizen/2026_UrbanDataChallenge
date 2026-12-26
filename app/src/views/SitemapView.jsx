/* 利用者向けサイトマップ：画面、学校検索、分析の地域、データの項目を一覧にする。 */
import { Crumbs, PageHead } from "../components/common.jsx";
import { ANA_FAMILIES, GEO_PREFS } from "../lib/analysis.js";
import { PREF_FILTER, REGIONS, findGroups } from "../lib/model.js";
import { TITLES, distPath, findPath, trailHome } from "../lib/route.js";

const GROUPS = findGroups();
const PREF_NAMES = new Map(GEO_PREFS.map(([code, name]) => [code, name]));

export default function SitemapView() {
  return (
    <>
      <Crumbs items={trailHome().concat({ label: TITLES.sitemap, path: "sitemap" })} />
      <PageHead title={TITLES.sitemap} lead="KŌSOKUの画面と項目を一覧にまとめました。目的のリンクから画面を開けます。" />
      <nav className="sitemap" aria-label="サイトマップ">
        <section className="card sitemap-section" aria-labelledby="sitemap-home">
          <h2 id="sitemap-home"><a href="#/">{TITLES.home}</a></h2>
          <p>サイトの紹介と主な機能を確認できます。</p>
        </section>

        <section className="card sitemap-section" aria-labelledby="sitemap-find">
          <h2 id="sitemap-find"><a href="#/find">{TITLES.find}</a></h2>
          <p>都道府県や学校名、校則の項目で学校を探し、検索結果から個別の学校詳細を開けます。</p>
          <ul className="sitemap-groups">
            {REGIONS.map((region) => (
              <li key={region.name}>
                <h3>{region.name}の学校</h3>
                <ul>
                  {region.prefs.map((code) => (
                    <li key={code}><a href={"#/" + findPath({ [PREF_FILTER]: [String(code)] })}>{PREF_NAMES.get(code)}の学校検索</a></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <section className="card sitemap-section" aria-labelledby="sitemap-analysis">
          <h2 id="sitemap-analysis"><a href="#/analysis">{TITLES.analysis}</a></h2>
          <p>校則や学校の基本情報を、全国・都道府県・市区町村などの範囲で分析できます。</p>
          <ul>
            {ANA_FAMILIES.map((family) => {
              const suffix = family.id ? "/f=" + family.id : "";
              const prefs = new Set(family.rows.map((row) => row.pref));
              return (
                <li key={family.id || "rules"}>
                  <a href={"#/analysis" + suffix}>{family.label}の分析</a>
                  <ul className="sitemap-pref-list">
                    {GEO_PREFS.filter(([code]) => prefs.has(code)).map(([code, name]) => (
                      <li key={code}><a href={"#/analysis/" + code + suffix}>{name}の{family.label}の分析</a></li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card sitemap-section" aria-labelledby="sitemap-items">
          <h2 id="sitemap-items"><a href="#/items">{TITLES.items}</a></h2>
          <p>ジャンルごとの項目から、校則や学校の基本情報の分布と該当する学校を確認できます。</p>
          <ul className="sitemap-groups">
            {GROUPS.map((group) => (
              <li key={group.name}>
                <h3><a href={"#/items/" + encodeURIComponent(group.name)}>{group.name}</a></h3>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.id}><a href={"#/" + distPath(item.id)}>{item.label}</a></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <section className="card sitemap-section" aria-labelledby="sitemap-compare">
          <h2 id="sitemap-compare"><a href="#/compare">{TITLES.compare}</a></h2>
          <p>選んだ学校の校則や学校の基本情報を比較できます。</p>
        </section>
        <section className="card sitemap-section" aria-labelledby="sitemap-data">
          <h2 id="sitemap-data"><a href="#/data">{TITLES.data}</a></h2>
        </section>
        <section className="card sitemap-section" aria-labelledby="sitemap-policy">
          <h2 id="sitemap-policy">サイトの利用について</h2>
          <ul>
            <li><a href="#/privacy">{TITLES.privacy}</a></li>
            <li><a href="#/disclaimer">{TITLES.disclaimer}</a></li>
          </ul>
        </section>
      </nav>
    </>
  );
}
