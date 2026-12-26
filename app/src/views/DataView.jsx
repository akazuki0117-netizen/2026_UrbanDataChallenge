/* データ：校則のある学校のデータを CSV で落とす。すべて、地方 → 都道府県、都道府県 → 学校 で選べる */
import { useState } from "react";
import { useStore } from "../store.jsx";
import { DATA_ITEMS } from "../lib/edu.js";
import { REGIONS, RULE_ITEMS, SCHOOLS, findPrefName, foldText } from "../lib/model.js";
import { csvSave } from "../lib/csv.js";
import { trailHome } from "../lib/route.js";
import { Crumbs, PageHead } from "../components/common.jsx";

const n = (count) => count.toLocaleString("ja-JP");
const PREFS = [...new Set(SCHOOLS.map((row) => row.pref))].sort((a, b) => a - b)
  .map((pref) => ({ pref, name: findPrefName(pref), rows: SCHOOLS.filter((row) => row.pref === pref) }));
const DATA_REGIONS = REGIONS.map((region) => ({ name: region.name, prefs: PREFS.filter((row) => region.prefs.includes(row.pref)) }))
  .filter((region) => region.prefs.length)
  .map((region) => ({ ...region, count: region.prefs.reduce((sum, row) => sum + row.rows.length, 0) }));

function Check({ checked, onChange, children }) {
  return <label className="csv-check"><input type="checkbox" checked={checked} onChange={onChange} /><span>{children}</span></label>;
}

function toggled(set, key) {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

function RegionStep({ save }) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const region = DATA_REGIONS.find((row) => row.name === name);
  const chosen = region ? region.prefs.filter((row) => picked.has(row.pref)) : [];
  const rows = chosen.flatMap((row) => row.rows);
  const all = Boolean(region) && chosen.length === region.prefs.length;
  // 地方を選んだら、その地方の都道府県をはじめから全部選んでおく
  const pick = (next) => {
    const found = DATA_REGIONS.find((row) => row.name === next);
    setName(next);
    setPicked(new Set(found ? found.prefs.map((row) => row.pref) : []));
  };
  return (
    <div className="csv-step">
      <label className="csv-label" htmlFor="csv-region">地方から選択</label>
      <select id="csv-region" className="input select csv-select" value={name} onChange={(event) => pick(event.target.value)}>
        <option value="">地方を選ぶ</option>
        {DATA_REGIONS.map((row) => <option key={row.name} value={row.name}>{row.name}（{row.count}校）</option>)}
      </select>
      {region ? (
        <>
          <div className="csv-checks" role="group" aria-label={`${region.name}の都道府県`}>
            {region.prefs.map((row) => (
              <Check key={row.pref} checked={picked.has(row.pref)} onChange={() => setPicked(toggled(picked, row.pref))}>{row.name}<small>{row.rows.length}校</small></Check>
            ))}
          </div>
          <div className="csv-row">
            <button type="button" className="btn btn-small" disabled={!rows.length} onClick={() => save(rows, chosen.length === 1 ? chosen[0].name : region.name)}>選んだ都道府県をダウンロード（{rows.length}校）</button>
            <button type="button" className="find-clear" onClick={() => setPicked(new Set(all ? [] : region.prefs.map((row) => row.pref)))}>{all ? "すべて外す" : "すべて選ぶ"}</button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function SchoolStep({ save }) {
  const [code, setCode] = useState("");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const pref = PREFS.find((row) => String(row.pref) === code);
  const words = foldText(q).split(/\s+/).filter(Boolean);
  const shown = pref ? pref.rows.filter((row) => words.every((word) => foldText(`${row.no} ${row.name}`).includes(word))) : [];
  const rows = pref ? pref.rows.filter((row) => picked.has(row.id)) : [];
  const all = shown.length > 0 && shown.every((row) => picked.has(row.id));
  // 「すべて選ぶ」は、いま出ている学校（検索で当てはまる学校）が対象。出ていない学校の選択は残す
  const onAll = () => {
    const next = new Set(picked);
    shown.forEach((row) => { if (all) next.delete(row.id); else next.add(row.id); });
    setPicked(next);
  };
  return (
    <div className="csv-step">
      <label className="csv-label" htmlFor="csv-pref">都道府県から選択</label>
      <select id="csv-pref" className="input select csv-select" value={code} onChange={(event) => { setCode(event.target.value); setPicked(new Set()); setQ(""); }}>
        <option value="">都道府県を選ぶ</option>
        {PREFS.map((row) => <option key={row.pref} value={row.pref}>{row.name}（{row.rows.length}校）</option>)}
      </select>
      {pref ? (
        <>
          <input type="search" className="input csv-school-q" value={q} onChange={(event) => setQ(event.target.value)} placeholder="学校名で探す（例：船橋）" aria-label={`${pref.name}の学校を学校名で探す`} autoComplete="off" />
          <div className="csv-checks is-schools" role="group" aria-label={`${pref.name}の学校`}>
            {shown.map((row) => <Check key={row.id} checked={picked.has(row.id)} onChange={() => setPicked(toggled(picked, row.id))}>{row.name}</Check>)}
            {shown.length ? null : <p className="csv-none">当てはまる学校はありません</p>}
          </div>
          <div className="csv-row">
            <button type="button" className="btn btn-small" disabled={!rows.length} onClick={() => save(rows, rows.length === 1 ? rows[0].fullName : `${pref.name}_${rows.length}校`)}>選んだ学校をダウンロード（{rows.length}校）</button>
            {shown.length ? <button type="button" className="find-clear" onClick={onAll}>{q ? "出ている学校を" : ""}{all ? "すべて外す" : "すべて選ぶ"}</button> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function DataView() {
  const { downloadCsv } = useStore();
  return (
    <>
      <Crumbs items={trailHome().concat({ label: "データ", path: "data" })} />
      <PageHead eyebrow={`${PREFS.map((row) => row.name).join("・")}${n(SCHOOLS.length)}校・校則${RULE_ITEMS.length}項目・学校のデータ${DATA_ITEMS.length}項目`} title="データ" />
      <section className="card csv-panel" aria-labelledby="csv-h">
        <h2 id="csv-h" className="csv-h">データセットダウンロード（CSV）</h2>
        <div className="csv-row">
          <button type="button" className="btn btn-small" onClick={() => downloadCsv(SCHOOLS, "すべて")}>すべて（{n(SCHOOLS.length)}校）</button>
        </div>
        <div className="csv-steps"><RegionStep save={downloadCsv} /><SchoolStep save={downloadCsv} /></div>
        <p className="csv-note">項目ごとの値だけで、校則の本文は入っていません。値は AI の下書きです。千葉県の分は文書と照らし合わせていますが、人がすべてを読み直してはいません。学校のデータ（生徒数・入試など）は、千葉県だけです。文書の URL は、許諾を得た都道府県だけ入れています。</p>
      </section>
    </>
  );
}
