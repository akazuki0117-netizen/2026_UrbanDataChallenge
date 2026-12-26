/* トップの機能ボタンに入れる、各画面の小さな見本。
 * 学校が出る見本（検索・比較・CSV）は、特定の学校を目立たせないよう、実在しない学校名と値を使う。
 * 地図と帯グラフは、読み込んだデータから数える */
import { GEO_PREFS } from "../data/geo.js";
import { RULE_PREFS, SCHOOLS, countOf, itemById, pct, segTone } from "../lib/model.js";
import { ToneChip } from "./common.jsx";

const SAMPLE_ITEMS = [["hair_dye", "染髪"], ["smartphone", "スマホ"], ["part_time_job", "アルバイト"]];
const SAMPLE_SCHOOLS = [
  { name: "見本第一高校", values: ["禁止", "一部可", "許可制"] },
  { name: "見本第二高校", values: ["一部可", "禁止", "届出制"] },
  { name: "見本第三高校", values: ["禁止", "自由", "許可制"] }
];

export function FindPreview() {
  return (
    <div className="pv pv-find" aria-hidden="true">
      <p className="pv-q"><span>見本</span><svg viewBox="0 0 24 24"><path d="M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.3 15.3 20.5 20.5" /></svg></p>
      {SAMPLE_SCHOOLS.map((school) => (
        <p className="pv-hit" key={school.name}><b>{school.name}</b>{school.values.slice(0, 2).map((value, index) => <span key={index}><small>{SAMPLE_ITEMS[index][1]}</small><ToneChip value={value} /></span>)}</p>
      ))}
    </div>
  );
}

export function ComparePreview() {
  const schools = SAMPLE_SCHOOLS.slice(0, 2);
  return (
    <div className="pv pv-compare" aria-hidden="true">
      <span></span>{schools.map((school) => <b key={school.name}>{school.name}</b>)}
      {SAMPLE_ITEMS.flatMap(([id, label], index) => [
        <span key={id}>{label}</span>,
        ...schools.map((school) => <span key={id + school.name}><ToneChip value={school.values[index]} /></span>)
      ])}
    </div>
  );
}

// 校則データのある県のまわりだけを切り出し、「アルバイトが届出制」の割合で濃さを変える
const MAP_ITEM = "part_time_job";
const MAP_VALUE = "届出制";
const RATES = new Map(RULE_PREFS.map((pref) => {
  const rows = SCHOOLS.filter((row) => row.pref === pref.code);
  return [pref.code, pct(rows.filter((row) => row.values[MAP_ITEM] === MAP_VALUE).length, rows.length)];
}));
const BOX = RULE_PREFS.map((pref) => GEO_PREFS[pref.code - 1][3]).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const PAD = 150;

export function MapPreview() {
  return (
    <div className="pv pv-map" aria-hidden="true">
      <svg viewBox={`${BOX[0] - PAD} ${BOX[1] - PAD} ${BOX[2] - BOX[0] + PAD * 2} ${BOX[3] - BOX[1] + PAD * 2}`} preserveAspectRatio="xMidYMid meet">
        {GEO_PREFS.map(([code, , d]) => <path key={code} d={d} className={RATES.has(code) ? "is-on" : ""} style={RATES.has(code) ? { "--fill": `${25 + RATES.get(code) * 0.75}%` } : undefined} />)}
      </svg>
      <p>{itemById(MAP_ITEM).label}・{MAP_VALUE}<i></i></p>
    </div>
  );
}

const STRIPS = ["hair_dye", "smartphone", "part_time_job", "uniform_choice"].map((id) => {
  const item = itemById(id);
  return { item, parts: item.values.map((value, index) => ({ value, count: countOf(id, value), tone: segTone(value, index, item) })).filter((part) => part.count) };
});

export function ItemsPreview() {
  return (
    <div className="pv pv-items" aria-hidden="true">
      {STRIPS.map(({ item, parts }) => (
        <div key={item.id}>
          <span>{item.label}</span>
          <p>{parts.map((part) => <i key={part.value} className={part.tone} style={{ flex: `${part.count} ${part.count} 0` }}></i>)}</p>
        </div>
      ))}
    </div>
  );
}

export function DataPreview() {
  return (
    <div className="pv pv-data" aria-hidden="true">
      <p className="pv-file">kosoku.csv</p>
      <table>
        <thead><tr><th>学校名</th>{SAMPLE_ITEMS.slice(0, 2).map(([id, label]) => <th key={id}>{label}</th>)}</tr></thead>
        <tbody>{SAMPLE_SCHOOLS.map((school) => <tr key={school.name}><td>{school.name}</td><td>{school.values[0]}</td><td>{school.values[1]}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
