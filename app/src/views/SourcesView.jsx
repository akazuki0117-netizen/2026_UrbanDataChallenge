/* 出典：サイトで使っている資料の一覧。中身は lib/sources.js。番号は分類をまたいで通しで付ける */
import { Crumbs, PageHead } from "../components/common.jsx";
import { linkNote } from "../lib/permission.js";
import { TITLES, trailHome } from "../lib/route.js";
import { SOURCE_GROUPS } from "../lib/sources.js";

function Source({ row }) {
  const note = row.pref ? linkNote(row.pref) : "";
  if (row.href && !note) return <a href={row.href} target="_blank" rel="noopener noreferrer">{row.label}</a>;
  return <>{row.label}{note ? <span className="source-note">（リンクは{note}）</span> : null}</>;
}

export default function SourcesView() {
  const starts = SOURCE_GROUPS.map((_, index) => 1 + SOURCE_GROUPS.slice(0, index).reduce((sum, group) => sum + group.sources.length, 0));
  return (
    <div className="policy-page">
      <Crumbs items={trailHome().concat({ label: TITLES.sources, path: "sources" })} />
      <PageHead title={TITLES.sources} lead="当サイトのデータと説明のもとにした資料です。" />
      <article className="card policy">
        {SOURCE_GROUPS.map((group, index) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ol className="source-list" start={starts[index]}>
              {group.sources.map((row) => <li key={row.label}><Source row={row} /></li>)}
            </ol>
          </section>
        ))}
      </article>
    </div>
  );
}
