/* 学校：1校の学校のデータと校則18項目を、同じ形で見る。根拠の場所と、決まりへの反応のボタンを添える。
 * 校則の無い学校（全国の台帳の学校）も、台帳の値と、あれば北海道の学校のデータで画面を作る */
import { useStore } from "../store.jsx";
import { EDU_GROUP_NAMES, EDU_SHOWN, NO_DATA, eduBin, eduHas, eduItemOf, eduOtherCourse } from "../lib/edu.js";
import { ANA_CHIBA, EDU_SCHOOLS, HOKKAIDO_ROWS, RULE_ITEMS, RULE_SCOPE, findGroups, revisedText, schoolPageById } from "../lib/model.js";
import { anaCity, anaPath, anaPrefName } from "../lib/analysis.js";
import { linkNote } from "../lib/permission.js";
import { reactable } from "../lib/reactions.js";
import { trailAnalysisBack, trailDist, trailFind, trailHome } from "../lib/route.js";
import { Crumbs, EduShort, PageHead, ToneChip, jumpTo } from "../components/common.jsx";
import { ReactionButtons, ReactionNote } from "../components/Reactions.jsx";

const RULE_GROUPS = findGroups(RULE_ITEMS);

// peers：区分が同じ学校を数える範囲。linked：項目名から分布の画面へ行けるか（分布は千葉県立高校だけ）
function EduSchoolCard({ row, peers = EDU_SCHOOLS, area = "県内", linked = true, source }) {
  const { go } = useStore();
  return (
    <section className="card rules" aria-labelledby="g-edu">
      <h2 id="g-edu" className="jump-target">学校のデータ</h2>
      {eduOtherCourse({}, row)
        ? <p className="edu-lead">この学校の生徒数・入試・進路の公表値は定時制のものだけなので、{NO_DATA}にしています。</p>
        : null}
      <table className="rule-table edu-table">
        <thead><tr><th scope="col" className="r-item">項目</th><th scope="col" className="r-val">この学校の値</th><th scope="col" className="r-where">{area}で同じ区分</th></tr></thead>
        {EDU_GROUP_NAMES.map((name) => (
          <tbody key={name}>
            <tr className="edu-ghead"><th scope="rowgroup" colSpan={3}>{name}</th></tr>
            {EDU_SHOWN.filter((item) => item.group === name).map((item) => {
              const listed = eduItemOf(item);
              const bin = eduBin(item, row);
              const same = peers.filter((other) => eduBin(item, other) === bin).length;
              return (
                <tr key={item.id}>
                  <th scope="row" className="r-item">
                    {listed && linked ? <button type="button" className="t-link" onClick={() => go("dist/" + item.id)}>{item.label}</button> : item.label}
                  </th>
                  <td className="r-val">{eduHas(item, row) ? <EduShort item={item} row={row} /> : <span className="val val-none">{NO_DATA}</span>}</td>
                  <td className="r-where">
                    {listed && eduHas(item, row) ? <>{item.bins ? <>{bin}の区分に<br /></> : null}{area}{same}校</> : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
      <p className="edu-lead">{source || "千葉県教育委員会の公表値をもとにしています。項目名を押すと、県内の分布と出典を見られます。"}</p>
    </section>
  );
}

// 根拠の場所は「／」で区切って複数ある
function Where({ text }) {
  const parts = text.split("／");
  return parts.map((part, index) => <span key={index}>{index ? <br /> : null}{part}</span>);
}

// 来た画面からパンくずを作る
function schoolTrail(row, schoolEntry) {
  const from = schoolEntry && schoolEntry.id === row.id ? schoolEntry : null;
  const trail = from && from.kind === "dist"
    ? trailDist({ itemId: from.itemId, openValue: from.openValue || "", page: from.page })
    : from && from.kind === "find"
      ? trailFind(from.path)
      : from && from.kind === "compare"
        ? trailHome().concat({ label: "並べる", path: from.path || "compare" })
        : from && from.kind === "analysis"
          ? trailAnalysisBack(from.path)
          : trailHome();
  trail.push({ label: row.name, path: "" });
  const back = trail.length > 2 || (from && from.kind === "find") ? trail[trail.length - 2] : null;
  return { trail, back };
}

function BackButton({ back }) {
  const { go } = useStore();
  return back ? (
    <p className="back">
      <button type="button" className="btn sub" onClick={() => go(back.path)}><span aria-hidden="true">← </span>{back.label}に戻る</button>
    </p>
  ) : null;
}

// 校則も千葉県の学校のデータも無い学校。全国の台帳の値と、あれば北海道の学校のデータを出す
function PlainSchoolView({ row }) {
  const { go, schoolEntry } = useStore();
  const { trail, back } = schoolTrail(row, schoolEntry);
  const city = anaCity(row.city);
  const ledger = row.ledger;
  const outOfScope = Boolean(ledger) && !ledger.isPublic; // 校則を集める対象は公立だけ
  const place = row.data && row.data.edu.A10;
  const mapPath = anaPath({ pref: row.pref, area: "", city: city ? row.city : "", schoolId: city ? row.id : "", fam: row.data ? "data" : "ledger", group: "", on: null });
  return (
    <>
      <Crumbs items={trail} />
      <PageHead eyebrow={[anaPrefName(row.pref), ledger ? ledger.values.branch : ""].filter(Boolean).join("・")} title={row.fullName} />
      <div className="school-layout">
        <aside className="school-side">
          <section className="card">
            <h2 className="side-h">基本情報</h2>
            <dl className="info">
              <div><dt>都道府県</dt><dd>{anaPrefName(row.pref)}</dd></div>
              {city ? <div><dt>市区町村</dt><dd>{city[1]}</dd></div> : null}
              {place ? <div><dt>所在地</dt><dd>{place}</dd></div> : null}
              {ledger ? <div><dt>本校・分校</dt><dd>{ledger.values.branch}</dd></div> : null}
              <div><dt>学校コード</dt><dd>{row.code}</dd></div>
            </dl>
            <div className="side-actions">
              <button type="button" className="btn sub" onClick={() => go(mapPath)}>分析の地図で見る</button>
            </div>
          </section>
          <nav className="jump" aria-label="グループ">
            <button type="button" className="choice" onClick={() => jumpTo("g-edu")}>学校のデータ</button>
            <button type="button" className="choice" onClick={() => jumpTo("g-rules")}>校則</button>
          </nav>
        </aside>
        <div className="school-main">
          {row.data ? (
            <EduSchoolCard row={row.data} peers={HOKKAIDO_ROWS} area="道内" linked={false}
              source="北海道教育委員会 Kitapath の値（たたき台）をもとにしています。県によって時点と数え方が違います。" />
          ) : (
            <section className="card rules" aria-labelledby="g-edu">
              <h2 id="g-edu" className="jump-target">学校のデータ</h2>
              <p className="edu-lead">この学校の学校のデータ（生徒数・入試・進路など）は、{outOfScope ? "" : "まだ"}集めていません。学校のデータは、千葉県立高校と北海道立高校（全日制）だけです。</p>
            </section>
          )}
          <section className="card rules" aria-labelledby="g-rules">
            <h2 id="g-rules" className="jump-target">校則</h2>
            <p className="edu-lead">
              {outOfScope
                ? "この学校の校則は掲載しておりません。"
                : `この学校の校則は、このサイトに載せていません。学校のサイトで確かめてください。校則を載せているのは、${RULE_SCOPE}です。`}
            </p>
          </section>
          <p className="edu-lead">学校の名前と種類は、文部科学省『学校コード一覧』をもとにしています。</p>
          <BackButton back={back} />
        </div>
      </div>
    </>
  );
}

export default function SchoolView({ state }) {
  const row = schoolPageById(state.schoolId);
  return row.plain ? <PlainSchoolView row={row} /> : <RuleSchoolView row={row} />;
}

function RuleSchoolView({ row }) {
  const { go, compareIds, toggleCompare, setMenuOpen, schoolEntry } = useStore();
  const selected = compareIds.includes(row.id);
  const full = compareIds.length >= 3 && !selected;
  const { trail, back } = schoolTrail(row, schoolEntry);
  const note = linkNote(row.pref); // 許諾を得ていない県は、リンクの代わりに理由を出す
  const compareText = selected ? "並べる対象から外す" : full ? "並べるのは3校まで（一覧を開く）" : "この学校を並べる";
  const onCompare = (event) => {
    if (full) {
      event.stopPropagation();
      setMenuOpen("remove");
    } else {
      toggleCompare(row.id);
    }
  };
  return (
    <>
      <Crumbs items={trail} />
      <PageHead eyebrow={`${anaPrefName(row.pref)}・${row.no}・${row.course}${row.draft ? "・AI の下書き（人の確認前）" : ""}`} title={row.fullName} />
      <div className="school-layout">
        <aside className="school-side">
          <section className="card">
            <h2 className="side-h">基本情報</h2>
            <dl className="info">
              <div><dt>所在地</dt><dd>{anaPrefName(row.pref)}{anaCity(row.city)[1]}</dd></div>
              <div><dt>文書の種類</dt><dd>{row.docTitle}</dd></div>
              <div><dt>改訂日</dt><dd>{revisedText(row)}</dd></div>
              <div><dt>確認日</dt><dd>{row.checkedOn}</dd></div>
              {row.coverage === "全部" ? null : <div><dt>読めた範囲</dt><dd>{row.coverage}</dd></div>}
              {row.docUrls.length ? (
                <div><dt>校則の文書</dt><dd>
                  {note || row.docUrls.map((url, index) => (
                    <span key={url}>
                      {index ? <br /> : null}
                      <a href={url} target="_blank" rel="noopener noreferrer">{row.docUrls.length > 1 ? `文書${index + 1}` : "校則の文書"}</a>
                    </span>
                  ))}
                </dd></div>
              ) : null}
              <div><dt>掲載先</dt><dd>{note || <a href={row.listUrl} target="_blank" rel="noopener noreferrer">学校の掲載ページ</a>}</dd></div>
            </dl>
            <p className="edu-lead">条件や理由は、元の文書で確かめてください。公開されている文書の記載で、実際の運用とは違う場合があります。</p>
            <div className="side-actions">
              <button type="button" className={`btn${selected || full ? " sub" : ""}`} onClick={onCompare}>{compareText}</button>
            </div>
          </section>
          <nav className="jump" aria-label="グループ">
            <button type="button" className="choice" onClick={() => jumpTo("g-edu")}>学校のデータ</button>
            {RULE_GROUPS.map((group, index) => (
              <button type="button" className="choice" key={group.name} onClick={() => jumpTo(`g-${index}`)}>{group.name}</button>
            ))}
          </nav>
        </aside>
        <div className="school-main">
          {row.pref === ANA_CHIBA ? <EduSchoolCard row={row} /> : (
            <section className="card rules" aria-labelledby="g-edu">
              <h2 id="g-edu" className="jump-target">学校のデータ</h2>
              <p className="edu-lead">この学校の学校のデータ（生徒数・入試・進路など）は、まだ集めていません。学校のデータは、千葉県立高校と北海道立高校（全日制）だけです。</p>
            </section>
          )}
          <ReactionNote />
          {RULE_GROUPS.map((group, index) => (
            <section className="card rules" aria-labelledby={`g-${index}`} key={group.name}>
              <h2 id={`g-${index}`} className="jump-target">{group.name} <span className="h-count">{group.items.length}</span></h2>
              <table className="rule-table">
                <thead><tr><th scope="col" className="r-item">項目</th><th scope="col" className="r-val">この学校の値</th><th scope="col" className="r-where">根拠の場所</th><th scope="col" className="r-react">この決まりへの反応</th></tr></thead>
                <tbody>
                  {group.items.map((item) => {
                    const value = row.values[item.id];
                    const none = !reactable(value);
                    const blank = none || value === "書いていない"; // 根拠の場所が無い値
                    return (
                      <tr className={none ? "is-none" : undefined} key={item.id}>
                        <th scope="row" className="r-item"><button type="button" className="t-link" onClick={() => go("dist/" + item.id)}>{item.label}</button></th>
                        <td className="r-val"><ToneChip value={value} /></td>
                        <td className={`r-where${blank ? " is-blank" : ""}`}>{blank ? "—" : <Where text={row.evidence[item.id] || "記録なし"} />}</td>
                        <td className="r-react">{none ? <span className="r-none">—</span> : <ReactionButtons item={item} value={value} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
          <BackButton back={back} />
        </div>
      </div>
    </>
  );
}
