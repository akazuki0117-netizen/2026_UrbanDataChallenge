/* 学校：1校の学校の基本情報と校則18項目を、同じ形で見る。参照先（根拠の場所）を添える。反応のボタンは分布の画面だけに置く。
 * 校則の無い学校（全国の台帳の学校）も、台帳の値と、あれば北海道の学校の基本情報で画面を作る */
import { useStore } from "../store.jsx";
import { EDU_GROUP_NAMES, EDU_SHOWN, NO_DATA, eduBin, eduHas, eduItemOf, eduSource } from "../lib/edu.js";
import { ANA_CHIBA, RULE_ITEMS, eduPrefsOf, eduSchools, findGroups, insideName, isKnown, revisedText, schoolPageById } from "../lib/model.js";
import { anaCity, anaPath, anaPrefName } from "../lib/analysis.js";
import { linkNote } from "../lib/permission.js";
import { distPath, trailAnalysisBack, trailDist, trailFind, trailHome } from "../lib/route.js";
import { Crumbs, EduShort, PageHead, ToneChip, jumpTo } from "../components/common.jsx";

const RULE_GROUPS = findGroups(RULE_ITEMS);

// 区分が同じ学校は、同じ県の中で数える。その県でまだ集めていない項目は、表に出さず下にまとめて書く
function EduSchoolCard({ row }) {
  const { go } = useStore();
  const peers = eduSchools(row.pref);
  const area = insideName(row.pref);
  const inPref = (item) => row.pref === ANA_CHIBA || (item.id === "A04" ? Boolean(row.edu.A04) : eduPrefsOf(item.id).includes(row.pref));
  const missing = EDU_SHOWN.filter((item) => !inPref(item));
  const sources = row.pref === ANA_CHIBA ? [] : [...new Set(EDU_SHOWN.filter((item) => eduItemOf(item) && eduHas(item, row)).map((item) => eduSource(item, row.pref)).filter(Boolean))];
  return (
    <section className="card rules" aria-labelledby="g-edu">
      <h2 id="g-edu" className="jump-target">学校の基本情報</h2>
      <table className="rule-table edu-table">
        <thead><tr><th scope="col" className="r-item">項目</th><th scope="col" className="r-val">値</th><th scope="col" className="r-where">{area}で同じ区分</th></tr></thead>
        {EDU_GROUP_NAMES.filter((name) => EDU_SHOWN.some((item) => item.group === name && inPref(item))).map((name) => (
          <tbody key={name}>
            <tr className="edu-ghead"><th scope="rowgroup" colSpan={3}>{name}</th></tr>
            {EDU_SHOWN.filter((item) => item.group === name && inPref(item)).map((item) => {
              const listed = eduItemOf(item);
              const bin = eduBin(item, row);
              const same = peers.filter((other) => eduBin(item, other) === bin).length;
              return (
                <tr key={item.id}>
                  <th scope="row" className="r-item">
                    {listed ? <button type="button" className="t-link" onClick={() => go(distPath(item.id, "", 1, row.pref))}>{item.label}</button> : item.label}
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
      {missing.length ? <p className="edu-lead edu-foot">まだ集めていない項目：{missing.map((item) => item.label).join("・")}</p> : null}
      {sources.length ? <p className="edu-lead edu-foot">出典：{sources.map((text) => <span className="edu-src" key={text}>{text}</span>)}</p> : null}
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
    ? trailDist({ itemId: from.itemId, openValue: from.openValue || "", page: from.page, pref: from.pref })
    : from && from.kind === "find"
      ? trailFind(from.path)
      : from && from.kind === "compare"
        ? trailHome().concat({ label: "学校比較", path: from.path || "compare" })
        : from && from.kind === "analysis"
          ? trailAnalysisBack(from.path)
          : trailHome();
  trail.push({ label: row.name, path: "" });
  const back = trail.length > 2 ? trail[trail.length - 2] : null;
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

// 校則を載せていない学校。全国の台帳の値と、あれば学校の基本情報を出す
function PlainSchoolView({ row }) {
  const { go, schoolEntry } = useStore();
  const { trail, back } = schoolTrail(row, schoolEntry);
  const city = anaCity(row.city);
  const ledger = row.ledger;
  const outOfScope = Boolean(ledger) && !ledger.isPublic; // 校則を集める対象は公立だけ
  const place = row.data && row.data.edu.A10;
  const mapPath = anaPath({ pref: row.pref, area: "", city: city ? row.city : "", schoolId: city ? row.id : "", fam: row.data ? "data" : "", group: "", on: null });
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
            <button type="button" className="choice" onClick={() => jumpTo("g-edu")}>学校の基本情報</button>
            <button type="button" className="choice" onClick={() => jumpTo("g-rules")}>校則</button>
          </nav>
        </aside>
        <div className="school-main">
          {row.data ? (
            <EduSchoolCard row={row.data} />
          ) : (
            <section className="card rules" aria-labelledby="g-edu">
              <h2 id="g-edu" className="jump-target">学校の基本情報</h2>
              <p className="edu-lead">この学校の基本情報は、{outOfScope ? "集めていません" : "このサイトにありません"}。</p>
            </section>
          )}
          <section className="card rules" aria-labelledby="g-rules">
            <h2 id="g-rules" className="jump-target">校則</h2>
            <p className="edu-lead">
              {outOfScope
                ? "この学校の校則は掲載しておりません。"
                : "この学校の校則は、このサイトに載せていません。"}
            </p>
          </section>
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
      <PageHead eyebrow={`${anaPrefName(row.pref)}・${row.no}・${row.course}`} title={row.fullName} />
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
            <div className="side-actions">
              <button type="button" className={`btn${selected || full ? " sub" : ""}`} onClick={onCompare}>{compareText}</button>
            </div>
          </section>
          <nav className="jump" aria-label="グループ">
            <button type="button" className="choice" onClick={() => jumpTo("g-edu")}>学校の基本情報</button>
            {RULE_GROUPS.map((group, index) => (
              <button type="button" className="choice" key={group.name} onClick={() => jumpTo(`g-${index}`)}>{group.name}</button>
            ))}
          </nav>
        </aside>
        <div className="school-main">
          {eduSchools(row.pref).includes(row) ? <EduSchoolCard row={row} /> : (
            <section className="card rules" aria-labelledby="g-edu">
              <h2 id="g-edu" className="jump-target">学校の基本情報</h2>
              <p className="edu-lead">この学校の基本情報は、このサイトにありません。</p>
            </section>
          )}
          {RULE_GROUPS.map((group, index) => (
            <section className="card rules" aria-labelledby={`g-${index}`} key={group.name}>
              <h2 id={`g-${index}`} className="jump-target">{group.name} <span className="h-count">{group.items.length}</span></h2>
              <table className="rule-table">
                <thead><tr><th scope="col" className="r-item">項目</th><th scope="col" className="r-val">値</th><th scope="col" className="r-where">参照先</th></tr></thead>
                <tbody>
                  {group.items.map((item) => {
                    const value = row.values[item.id];
                    const none = !isKnown(value);
                    const blank = none || value === "書いていない"; // 根拠の場所が無い値
                    return (
                      <tr className={none ? "is-none" : undefined} key={item.id}>
                        <th scope="row" className="r-item"><button type="button" className="t-link" onClick={() => go("dist/" + item.id)}>{item.label}</button></th>
                        <td className="r-val"><ToneChip value={value} /></td>
                        <td className={`r-where${blank ? " is-blank" : ""}`}>{blank ? "—" : <Where text={row.evidence[item.id] || "記録なし"} />}</td>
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
