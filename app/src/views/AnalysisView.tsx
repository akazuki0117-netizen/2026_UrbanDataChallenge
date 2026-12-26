/* 分析：左の地図で 全国 → 都道府県 →（北海道は振興局 →）市区町村 → 学校 と入っていき、右の帯グラフがその範囲に変わる。
 * 帯の色の部分を押すと、その値の学校がどこにあるかを地図の濃淡で示す。
 * 地図の寄り方（viewBox のアニメーション）と、丸・ピンの置き場所は、描いたあとに DOM を測って決める */
import { useEffect, useLayoutEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import { useStore } from "../store.tsx";
import type { StoreValue } from "../store.tsx";
import { DATA_ITEMS } from "../lib/edu.ts";
import { LEDGER_ROWS, RULE_ITEMS, RULE_PREFS, SCHOOLS, coveredText, findGroups, pct, revisedText, segTone, LEDGER_BY_CODE } from "../lib/model.ts";
import {
  ANA_CHIBA, ANA_FAMILIES, ANA_GROUP_ICONS, ANA_JAPAN_BOX, ANA_SCHOOL_SHAPE, GEO_PREFS,
  anaAreaOf, anaByCity, anaCityArea, anaCityOf, anaFamily, anaFit, anaItemById, anaLedgerRows, anaLevels, anaMapRows,
  anaMatch, anaOwnSchool, anaPath, anaPinName, anaPrefAreas, anaPrefCities, anaPrefName, anaRowById, anaRows,
  anaShownCities, anaShownItems, anaTargetBox, anaTip, anaTone, anaValues, parseAnalysisPath, placeAnaMarks
} from "../lib/analysis.ts";
import { distPath, trailAnalysis } from "../lib/route.ts";
import { CompareButton, Crumbs, EduShort, Icon, PageHead, ToneChip, ValChip, jumpTo } from "../components/common.tsx";
import type { AnaRow, AnaState, AnalysisRoute, Box, FamilyId, Item, Point, ViewBox } from "../types.ts";

// 地図の範囲や、比べる相手の範囲
interface RowScope {
  name: string;
  rows: AnaRow[];
}
// 押した形：p は都道府県、a は振興局、c は市区町村
type ShapeKind = "p" | "a" | "c";
type Move = (path: string) => void;

const n = (count: number) => count.toLocaleString("ja-JP");

// ---- 地図の形 --------------------------------------------------------------------

function MapShapes({ state, onShape }: { state: AnaState; onShape: (kind: ShapeKind, code: string) => void }) {
  const family = anaFamily(state);
  const all = family.rows;
  const prefs = GEO_PREFS.map(([code, name, d]) => {
    if (code === state.pref) return null;
    const rows = all.filter((row) => row.pref === code);
    const ledger = LEDGER_ROWS.filter((row) => row.pref === code).length;
    const style = !state.pref && rows.length ? { "--fill": `${state.on ? anaTone(rows, state.on) : 100}%` } : undefined;
    const tip = rows.length ? anaTip(name, rows, state.on) : `${name}　${family.label}はまだありません（全国の台帳では${ledger}校）`;
    return (
      <path key={code} className={`geo-pref ${rows.length ? "is-live" : "is-link"}`} style={style} d={d} data-tip={tip}
        onClick={() => onShape("p", String(code))} />
    );
  });
  let cities: ReactNode = null;
  const areaList = state.pref ? anaPrefAreas(state.pref) : [];
  if (state.pref) {
    const { rows, plain } = anaMapRows(family, state.pref);
    const byCity = anaByCity(rows);
    // 振興局のある都道府県：振興局を選ぶまでは振興局の形で塗り、選んだあとはほかの振興局を薄く残す
    const areas = areaList.filter((area) => area[0] !== state.area).map(([id, , name, , d, , , codes]) => {
      const list = rows.filter((row) => codes.includes(row.city));
      if (!list.length) return <path key={id} className="geo-city geo-area" d={d} data-tip={`${name}　高校なし`} />;
      const tone = plain ? 34 : anaTone(list, state.on);
      const tip = plain ? `${name}　${list.length}校` : anaTip(name, list, state.on);
      return (
        <path key={id} className={`geo-city geo-area is-live${state.area ? " is-near" : ""}`} style={{ "--fill": `${tone}%` }} d={d} data-tip={tip}
          onClick={() => onShape("a", id)} />
      );
    });
    const shown = areaList.length && !state.area
      ? anaPrefCities(state.pref).filter(([code]) => !anaCityArea(code))
      : anaShownCities(state);
    cities = areas.concat(shown.map(([code, name, d]) => {
      const list = byCity.get(code) || [];
      if (!list.length) return <path key={code} className="geo-city" d={d} data-tip={`${name}　高校なし`} />;
      const cls = state.city === code ? " is-here" : state.city ? " is-near" : "";
      const tone = plain ? 34 : anaTone(list, state.on);
      const tip = plain ? `${name}　${list.length}校` : anaTip(name, list, state.on);
      return (
        <path key={code} className={`geo-city is-live${cls}`} style={{ "--fill": `${tone}%` }} d={d} data-tip={tip}
          onClick={() => onShape("c", code)} />
      );
    }));
  }
  // 選んでいる市の輪郭が隣の面に隠れないよう、最後に線だけを重ねる
  const ring = state.city ? <path className="geo-ring" d={anaCityOf(state.city)[2]} />
    : state.area ? <path className="geo-ring is-area" d={anaAreaOf(state.area)[4]} /> : null;
  return (
    <>
      <g>{prefs}</g>
      <g id="geo-cities">{cities}</g>
      {ring}
    </>
  );
}

// ---- 地図の上のボタン（位置は、描いたあとに placeAnaMarks で決める） ----------------------

function MapMarks({ state, move }: { state: AnaState; move: Move }) {
  const family = anaFamily(state);
  if (!state.pref) {
    // データのある都道府県が少ない種類（校則・学校のデータ）は、その都道府県に呼び出しを置く
    const prefs = [...new Set(family.rows.map((row) => row.pref))];
    if (prefs.length > 3) return null;
    return prefs.map((code) => {
      const box = GEO_PREFS[code - 1][3];
      // 千葉県は東の端に、ほかは左寄りに置く（名前が右へ伸びても、地図の枠からはみ出さないように）
      const [x, y] = code === ANA_CHIBA ? [box[2] - 250, box[1] + 500] : [box[0] + (box[2] - box[0]) * 0.3, (box[1] + box[3]) / 2];
      return (
        <button type="button" className="map-call" key={code} data-x={x} data-y={y} onClick={() => move(anaPath(state, { pref: code, area: "" }))}>
          <span className="map-call-dot" aria-hidden="true"></span>
          <span className="map-call-text">{anaPrefName(code)}<b>{anaRows(family, code, "").length}校</b></span>
        </button>
      );
    });
  }
  const { rows, plain } = anaMapRows(family, state.pref);
  const on = plain ? null : state.on;
  const dot = (code: string, name: string, short: string, center: Point, list: AnaRow[], path: string) => {
    const hit = list.filter((row) => anaMatch(row, on)).length;
    const label = on ? `${name}を開く。${on.value} ${hit} / ${list.length}校` : `${name}を開く。${list.length}校`;
    return (
      <button type="button" key={code} className={`map-dot${on && !hit ? " is-zero" : ""}`} data-code={code} data-x={center[0]} data-y={center[1]}
        onClick={() => move(path)} aria-label={label}>
        <span className="map-dot-n">{on ? <>{hit}<small>/{list.length}</small></> : list.length}</span><span className="map-dot-name">{short}</span>
      </button>
    );
  };
  // 振興局を選ぶまでは、振興局ごとの丸だけを出す
  const areaList = anaPrefAreas(state.pref);
  if (areaList.length && !state.area) {
    return areaList.map(([id, , name, short, , , center, codes]) => {
      const list = rows.filter((row) => codes.includes(row.city));
      return list.length ? dot(id, name, short, center, list, anaPath(state, { area: id, city: "", schoolId: "" })) : null;
    });
  }
  const byCity = anaByCity(rows);
  const dots = anaShownCities(state).filter(([code]) => code !== state.city && byCity.has(code))
    .map(([code, name, , , center]) => dot(code, name, name, center, byCity.get(code) || [], anaPath(state, { city: code, schoolId: "" })));
  if (!state.city) return dots;
  const picked = anaRowById(state.schoolId);
  const pins = (byCity.get(state.city) || []).filter((row) => row.x !== null).map((row) => {
    const here = picked !== null && row.code === picked.code;
    const hit = anaMatch(row, on);
    const value = on ? row.values[on.itemId] : "";
    const note = on ? `${anaItemById(on.itemId)?.label}は${value}` : "";
    return (
      <button type="button" key={row.id} className={`map-pin${on ? (hit ? " is-hit" : " is-miss") : ""}`} data-x={row.x ?? undefined} data-y={row.y ?? undefined}
        onClick={() => move(anaPath(state, { schoolId: here ? "" : row.id }))}
        aria-pressed={here ? "true" : "false"} aria-label={`${row.name}${note ? `。${note}` : ""}`}>
        <span className="map-pin-icon"><Icon d={ANA_SCHOOL_SHAPE} /></span>
        <span className="map-pin-name">{anaPinName(row)}{on ? <small>{value}</small> : null}</span>
      </button>
    );
  });
  return dots.concat(pins);
}

// 1つ上の段へ戻るボタン。上の段の小さな地図に、今いる場所を塗って見せる
function MapUp({ state, move }: { state: AnaState; move: Move }) {
  const levels = anaLevels(state);
  if (levels.length < 2) return null;
  const up = levels[levels.length - 2];
  // 上の段の範囲・下地の形・今いる場所の形
  let box: Box;
  let base: string[];
  let here = "";
  if (state.schoolId) {
    box = anaTargetBox(state);
    base = [anaCityOf(state.city)[2]];
  } else if (state.city) {
    box = anaTargetBox({ pref: state.pref, area: state.area });
    base = anaShownCities(state).map((row) => row[2]);
    here = anaCityOf(state.city)[2];
  } else if (state.area) {
    box = anaTargetBox({ pref: state.pref });
    base = anaPrefAreas(state.pref).map((row) => row[4]);
    here = anaAreaOf(state.area)[4];
  } else {
    box = ANA_JAPAN_BOX;
    base = GEO_PREFS.map((row) => row[2]);
    here = GEO_PREFS[state.pref - 1][2];
  }
  return (
    <button type="button" className="map-up" onClick={() => move(up.path)} aria-label={`${up.name}に戻る`}>
      <svg className="map-mini" viewBox={`${box[0]} ${box[1]} ${box[2] - box[0]} ${box[3] - box[1]}`} aria-hidden="true">
        <path className="mini-base" d={base.join("")} />
        {here ? <path className="mini-here" d={here} /> : null}
      </svg>
      <span><span aria-hidden="true">← </span>{up.name}</span>
    </button>
  );
}

// 地図を押さなくても都道府県へ移れるように、選ぶ欄を置く（キーボードでも選べる）
function MapLegend({ state, move, go }: { state: AnaState; move: Move; go: StoreValue["go"] }) {
  const family = anaFamily(state);
  const pick = (
    <label className="map-pref">
      <span>都道府県</span>
      <select className="input select" data-ana-pref="1" value={state.pref} aria-label={`都道府県を選ぶ（${family.label}の学校数）`}
        onChange={(event) => move(anaPath(state, { pref: Number(event.target.value), area: "", city: "", schoolId: "" }))}>
        <option value={0}>全国</option>
        {GEO_PREFS.map(([code, name]) => {
          const count = anaRows(family, code, "").length;
          return <option key={code} value={code}>{name}　{count ? `${count}校` : "—"}</option>;
        })}
      </select>
    </label>
  );
  const item = state.on ? anaItemById(state.on.itemId) : undefined;
  if (!state.on || !item) return <div className="map-key">{pick}<p>グラフの色を押すと、地図に広がりが出ます</p></div>;
  return (
    <div className="map-key is-on">
      {pick}
      <button type="button" className="find-pick" onClick={() => go(anaPath(state, { on: null }), { replace: true })} aria-label={`${item.label} ${state.on.value}を地図から外す`}>
        {item.label}：{state.on.value}<span aria-hidden="true"> ×</span>
      </button>
      {state.city ? null : <span className="map-ramp"><span>0%</span><i aria-hidden="true"></i><span>100%</span></span>}
    </div>
  );
}

// ---- 右の欄 ----------------------------------------------------------------------

function Scope({ state, rows, parent }: { state: AnaState; rows: AnaRow[]; parent: RowScope | null }) {
  const { openSchool } = useStore();
  const base = parent ? parent.rows : rows;
  const family = anaFamily(state);
  const levels = anaLevels(state);
  const level = levels[levels.length - 1];
  const picked = anaRowById(state.schoolId);
  const own = anaOwnSchool(picked);
  const hit = rows.filter((row) => anaMatch(row, state.on)).length;
  // その種類のデータが無い範囲は、全国の台帳の学校数を出す
  const ledgerN = anaLedgerRows(state.pref, state.city, state.area).length;
  const count = !rows.length
    ? <><b>{n(ledgerN)}</b>校（全国の台帳）</>
    : state.on
      ? <><b>{n(hit)}</b> / {n(rows.length)}校が「{state.on.value}」</>
      : <><b>{n(rows.length)}</b>校{parent ? ` / ${parent.name}${base.length}校` : ""}</>;
  // 1校ずつの印は、数が多すぎない範囲だけ出す（千葉県立高校の119校ほど）
  const units = !rows.length || base.length > 150 ? null : base.slice().sort((a, b) => a.city.localeCompare(b.city)).map((row, index) => {
    const inside = rows.includes(row);
    const cls = !inside ? "is-out" : state.on && !anaMatch(row, state.on) ? "is-off" : "is-in";
    return <i className={cls} key={index}><Icon d={ANA_SCHOOL_SHAPE} /></i>;
  });
  let body: ReactNode;
  if (own) {
    body = (
      <>
        <p className="scope-doc">{anaCityOf(own.city)[1]}・{own.docTitle}<br />改訂日 {revisedText(own)}</p>
        <div className="row scope-act">
          <button type="button" className="btn btn-small" onClick={() => openSchool(own.id)}>学校を開く</button>
          <CompareButton row={own} extraClass=" btn-small" />
        </div>
      </>
    );
  } else if (picked) {
    const ledger = LEDGER_BY_CODE.get(picked.code);
    body = (
      <>
        <p className="scope-doc">{anaCityOf(picked.city)[1]}{ledger ? `・${ledger.values.branch}` : ""}<br />校則は、{coveredText(SCHOOLS)}だけです</p>
        <div className="row scope-act">
          <button type="button" className="btn btn-small" onClick={() => openSchool("n" + picked.code)}>学校を開く</button>
        </div>
      </>
    );
  } else {
    body = (
      <div className="scope-units">
        <p className="scope-count">{count}</p>
        {units ? <p className="units" aria-hidden="true">{units}</p> : null}
      </div>
    );
  }
  return (
    <section className="card scope" aria-labelledby="scope-h">
      <div className="scope-name">
        <p className="eyebrow">{level.kind}</p>
        <h2 id="scope-h">{level.name}</h2>
      </div>
      {body}
      <p className="scope-note">{family.covers}</p>
    </section>
  );
}

// その範囲に、選んだ種類のデータが無いとき
function Empty({ state, onFamily }: { state: AnaState; onFamily: (id: FamilyId) => void }) {
  const family = anaFamily(state);
  const levels = anaLevels(state);
  const name = levels[levels.length - 1].name;
  const others = ANA_FAMILIES.filter((other) => other !== family)
    .map((other) => ({ other, count: anaRows(other, state.pref, state.city, state.area).length }))
    .filter((row) => row.count);
  return (
    <section className="card ana-empty">
      <p>{name}の{family.label}は、まだ集めていません。</p>
      {others.length ? (
        <div className="row">
          {others.map(({ other, count }) => (
            <button type="button" className="btn sub" key={other.id} onClick={() => onFamily(other.id)}>{other.label}で見る（{n(count)}校）</button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

interface GroupsProps {
  state: AnaState;
  onFamily: (id: FamilyId) => void;
  onGroup: (name: string) => void;
}
function Groups({ state, onFamily, onGroup }: GroupsProps) {
  const groups = findGroups(anaShownItems(state));
  return (
    <>
      <div className="fam-switch" role="group" aria-label="項目の種類">
        {ANA_FAMILIES.map((family) => (
          <button type="button" className="fam-btn" key={family.id} aria-pressed={state.fam === family.id ? "true" : "false"} onClick={() => onFamily(family.id)}>
            {family.label}<span>{family.items.length}項目</span>
          </button>
        ))}
      </div>
      {groups.length > 1 ? (
        <div className="genre" role="group" aria-label="ジャンル">
          {["すべて"].concat(groups.map((group) => group.name)).map((name) => {
            const value = name === "すべて" ? "" : name;
            return (
              <button type="button" className="genre-btn" key={name} aria-pressed={state.group === value ? "true" : "false"} onClick={() => onGroup(value)}>
                <Icon d={ANA_GROUP_ICONS[name]} /><span>{name}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

// 帯の1区切り
interface ValuePart {
  value: string;
  tone: string;
  count: number;
}

interface AnaItemProps {
  item: Item;
  state: AnaState;
  rows: AnaRow[];
  refScope: RowScope | null;
  scopeName: string;
  mineRow: AnaRow | null;
  onPick: (item: Item, value: string) => void;
}

// 帯グラフ。色は分布の画面と同じ順に付け、値の名前・割合・校数を文字でも出す
// ref は1つ上の範囲（市区町村なら都道府県、都道府県なら全国）。
// 学校の段では、都道府県の帯を出し、その学校の値（mine、この種類の値が無い学校は null）のところだけを濃く残す
function AnaItem({ item, state, rows, refScope, scopeName, mineRow, onPick }: AnaItemProps) {
  const { go } = useStore();
  const atSchool = Boolean(state.schoolId);
  const mine = mineRow ? mineRow.values[item.id] : "";
  const mark = !mineRow ? null
    : item.data && mineRow.edu ? <span className="ana-mine"><EduShort item={item.data} row={{ pref: mineRow.pref, edu: mineRow.edu }} /></span>
      : item.ledger ? <ValChip value={mine} /> : <ToneChip value={mine} />;
  const values = anaValues(item, refScope ? rows.concat(refScope.rows) : rows);
  const parts = (list: AnaRow[]) => values.map((value, index) => ({
    value,
    tone: segTone(value, index, item),
    count: list.filter((row) => row.values[item.id] === value).length
  })).filter((part) => part.count > 0);
  const picked = (value: string) => state.on?.itemId === item.id && state.on.value === value;
  const anyPicked = state.on?.itemId === item.id;
  const total = rows.length;
  const main = parts(rows);
  const title = (part: ValuePart) => `${part.value} ${pct(part.count, total)}%（${n(part.count)} / ${n(total)}校）`;
  const dim = (part: ValuePart) => (anyPicked ? !picked(part.value) : mineRow && part.value !== mine);
  // 学区のような名前の項目は、都道府県ごとに値が違うので、全国とは比べない
  const showRef = refScope && !atSchool && !(refScope.name === "全国" && item.data && item.data.kind === "text");
  const all = showRef ? parts(refScope.rows) : [];
  const size = showRef ? refScope.rows.length : 0;
  return (
    <div className={`ana-item${anyPicked ? " is-on" : ""}`}>
      <div className="ana-h">
        <h3>
          {item.ledger || (state.pref && !RULE_PREFS.includes(state.pref))
            ? item.label
            // 分布の画面は校則のある学校だけなので、全国の台帳の項目と、校則の無い都道府県を見ているときは、つながない
            : <button type="button" className="t-link" onClick={() => go(distPath(item.id, { pref: state.pref }))}>{item.label}<span aria-hidden="true"> ›</span></button>}
        </h3>
        {mark}
      </div>
      {atSchool ? <p className="ana-of">{scopeName}{n(total)}校の中で</p> : null}
      <div className="ana-bar">
        {main.map((part) => (
          <button type="button" key={part.value} className={`ana-seg ${part.tone}${dim(part) ? " is-dim" : ""}`}
            style={{ flex: `${part.count} ${part.count} 0` }} tabIndex={-1} aria-hidden="true"
            title={title(part)} aria-pressed={picked(part.value) ? "true" : "false"} onClick={() => onPick(item, part.value)}>
            {part.count / total >= 0.2 ? <span>{part.value}</span> : null}
          </button>
        ))}
      </div>
      {showRef ? (
        <div className="ana-ref" role="img" aria-label={`${refScope.name}：${all.map((part) => `${part.value} ${pct(part.count, size)}%`).join("、")}`}>
          <span aria-hidden="true">{refScope.name}</span>
          <span className="ana-ref-bar" aria-hidden="true">
            {all.map((part) => (
              <i key={part.value} className={part.tone} style={{ flex: `${part.count} ${part.count} 0` }} title={`${refScope.name} ${part.value} ${pct(part.count, size)}%`}></i>
            ))}
          </span>
        </div>
      ) : null}
      <div className="ana-keys" role="group" aria-label={`${item.label}の値`}>
        {main.map((part) => (
          <button type="button" key={part.value} className={`ana-key ${part.tone}`} title={title(part)}
            aria-pressed={picked(part.value) ? "true" : "false"} onClick={() => onPick(item, part.value)}>
            <i className="swatch" aria-hidden="true"></i>{part.value} <b>{pct(part.count, total)}%</b><span>（{n(part.count)}校）</span>
          </button>
        ))}
      </div>
      {anyPicked ? <button type="button" className="ana-tomap" onClick={() => jumpTo("ana-map")}>地図で見る ↑</button> : null}
    </div>
  );
}

// ---- 画面 ------------------------------------------------------------------------

export default function AnalysisView({ state }: { state: AnalysisRoute }) {
  const { go, announce } = useStore();
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLParagraphElement>(null);
  const boxRef = useRef<ViewBox>(null); // いま地図に映っている範囲。次に描くとき、ここから動かす
  const rafRef = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const family = anaFamily(state);
  const prefRows = anaRows(family, state.pref, "");
  const prefName = state.pref ? anaPrefName(state.pref) : "";
  const areaScope: RowScope | null = state.area ? { name: anaAreaOf(state.area)[2], rows: anaRows(family, state.pref, "", state.area) } : null;
  const rows = state.city ? anaRows(family, state.pref, state.city) : areaScope ? areaScope.rows : prefRows;
  const barRows = state.schoolId ? prefRows : rows;
  // 1つ上の範囲：市区町村なら振興局か都道府県、振興局なら都道府県
  const parent: RowScope | null = state.city ? areaScope || { name: prefName, rows: prefRows } : state.area ? { name: prefName, rows: prefRows } : null;
  // 比べる帯：1つ上の範囲。都道府県なら全国（その種類が、ほかの都道府県にもあるとき）
  const refScope: RowScope | null = state.schoolId ? null
    : parent || (state.pref && family.rows.length > prefRows.length ? { name: "全国", rows: family.rows } : null);
  const groups = findGroups(anaShownItems(state)).filter((group) => !state.group || group.name === state.group);
  const levels = anaLevels(state);
  const picked = anaRowById(state.schoolId);
  // 学校の段：この種類の値を持つ行（台帳の行から、学校のデータの行を学校コードでたどる）
  const mineRow = picked ? family.rows.find((row) => row.code === picked.code) || null : null;
  const pins = state.city ? anaMapRows(family, state.pref).rows.filter((row) => row.city === state.city).length : 0;

  const showBox = (view: ViewBox) => {
    stageRef.current?.querySelector(".map-svg")?.setAttribute("viewBox", view.map((v) => v.toFixed(1)).join(" "));
    boxRef.current = view;
  };

  const draw = (animate: boolean) => {
    const stage = stageRef.current;
    if (!stage || !stage.clientWidth) return;
    cancelAnimationFrame(rafRef.current);
    const to = anaFit(anaTargetBox(stateRef.current), stage.clientWidth, stage.clientHeight);
    placeAnaMarks(stage, to);
    const from = boxRef.current;
    const still = !from || from.every((v, index) => Math.abs(v - to[index]) < 1);
    if (!animate || still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stage.classList.remove("is-moving");
      showBox(to);
      return;
    }
    stage.classList.add("is-moving");
    showBox(from);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 650));
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      // 大きさは比で動かし、中心は大きさの変わり方に合わせる（寄る先がぶれない）
      const w = from[2] * (to[2] / from[2]) ** e;
      const h = from[3] * (to[3] / from[3]) ** e;
      const k = Math.abs(to[2] - from[2]) > 1 ? (w - from[2]) / (to[2] - from[2]) : e;
      const cx = from[0] + from[2] / 2 + (to[0] + to[2] / 2 - from[0] - from[2] / 2) * k;
      const cy = from[1] + from[3] / 2 + (to[1] + to[3] / 2 - from[1] - from[3] / 2) * k;
      showBox(t === 1 ? to : [cx - w / 2, cy - h / 2, w, h]);
      if (t < 1) rafRef.current = requestAnimationFrame(step);
      else stage.classList.remove("is-moving");
    };
    rafRef.current = requestAnimationFrame(step);
  };

  // 描くたびに、丸・ピンを置き直し、地図を新しい範囲へ寄せる
  useLayoutEffect(() => {
    draw(true);
  });

  useEffect(() => {
    const onResize = () => draw(false);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(rafRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (path: string) => {
    const next = parseAnalysisPath(path);
    const nextLevels = anaLevels(next);
    const samePlace = next.pref === state.pref && next.area === state.area && next.city === state.city && next.schoolId === state.schoolId;
    if (!samePlace) announce(`${nextLevels[nextLevels.length - 1].name}を表示しました`);
    go(path, { replace: samePlace });
    // 場所を移って押したボタンがなくなったときは、地図へフォーカスを戻す
    if (!samePlace) {
      setTimeout(() => {
        if (document.activeElement !== document.body) return;
        const target = document.querySelector<HTMLElement>(".map-pin[aria-pressed='true'], .map-up, .map-call, [data-ana-pref]");
        if (target) target.focus({ preventScroll: true });
      }, 60);
    }
  };

  const onShape = (kind: ShapeKind, code: string) => {
    if (kind === "p") move(anaPath(state, { pref: Number(code), area: "", city: "", schoolId: "" }));
    else if (kind === "a") move(anaPath(state, { area: code, city: "", schoolId: "" }));
    else if (code !== state.city) move(anaPath(state, { city: code, schoolId: "" }));
  };

  const onPick = (item: Item, value: string) => {
    const same = state.on?.itemId === item.id && state.on.value === value;
    announce(same ? "地図の色分けを外しました" : `${item.label}が「${value}」の学校を地図に示しました`);
    go(anaPath(state, { on: same ? null : { itemId: item.id, value } }), { replace: true });
  };

  const onFamily = (id: FamilyId) => {
    if (id === state.fam) return;
    const next = anaFamily({ fam: id });
    // 地図の色分けは、移った先の種類の項目のときだけ残す
    const on = next.items.some((item) => item.id === state.on?.itemId) ? state.on : null;
    announce(`${next.label}の帯を表示しました`);
    go(anaPath(state, { fam: next.id, group: "", on }), { replace: true });
  };

  const onGroup = (value: string) => go(anaPath(state, { group: value }), { replace: true });

  // マウスを重ねた形の名前と数を出す
  const onPointerMove = (event: PointerEvent) => {
    const tip = tipRef.current;
    const stage = stageRef.current;
    const shape = event.pointerType === "mouse" && event.target instanceof Element ? event.target.closest<SVGElement>("[data-tip]") : null;
    if (!tip || !stage) return;
    tip.hidden = !shape;
    if (!shape) return;
    tip.textContent = shape.dataset.tip ?? "";
    const box = stage.getBoundingClientRect();
    const x = event.clientX - box.left;
    tip.style.left = Math.min(Math.max(x, tip.offsetWidth / 2 + 4), box.width - tip.offsetWidth / 2 - 4) + "px";
    tip.style.top = Math.max(event.clientY - box.top - 14, tip.offsetHeight + 4) + "px";
  };

  return (
    <>
      <Crumbs items={trailAnalysis(state)} />
      <PageHead eyebrow={`校則${RULE_ITEMS.length}項目（公立高校だけ）・学校のデータ${DATA_ITEMS.length}項目・全国の台帳${n(LEDGER_ROWS.length)}校`} title="分析" />
      <div className="dash">
        <section className="card dash-map jump-target" id="ana-map" aria-label={`地図：${levels[levels.length - 1].name}`}>
          <div className="map-stage" data-level={levels.length} ref={stageRef} onPointerMove={onPointerMove}
            onPointerLeave={() => { if (tipRef.current) tipRef.current.hidden = true; }}>
            <svg className="map-svg" aria-hidden="true"><MapShapes state={state} onShape={onShape} /></svg>
            <div className={`map-marks${pins > 4 ? " is-dense" : ""}`}><MapMarks state={state} move={move} /></div>
            <MapUp state={state} move={move} />
            <p className="map-tip" hidden ref={tipRef}></p>
          </div>
          <MapLegend state={state} move={move} go={go} />
        </section>
        <div className="dash-main">
          <Scope state={state} rows={rows} parent={parent} />
          <Groups state={state} onFamily={onFamily} onGroup={onGroup} />
          {barRows.length ? groups.map((group, index) => (
            <section className="card ana" aria-labelledby={`a-${index}`} key={group.name}>
              <h2 id={`a-${index}`}>{group.name} <span className="h-count">{group.items.length}</span></h2>
              <div className="ana-grid">
                {group.items.map((item) => (
                  <AnaItem key={item.id} item={item} state={state} rows={barRows} refScope={refScope} scopeName={prefName} mineRow={mineRow} onPick={onPick} />
                ))}
              </div>
            </section>
          )) : <Empty state={state} onFamily={onFamily} />}
        </div>
      </div>
    </>
  );
}
