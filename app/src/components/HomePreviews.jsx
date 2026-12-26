/* トップの機能ボタンに入れる、分析と一覧の画面の小さな見本。
 * 地図と帯グラフは、読み込んだデータから数える */
import { GEO_PREFS } from "../data/geo.js";
import { RULE_PREFS, SCHOOLS, countOf, itemById, pct, segTone } from "../lib/model.js";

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
