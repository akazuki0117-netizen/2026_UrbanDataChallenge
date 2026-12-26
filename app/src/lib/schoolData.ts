/* 学校の一覧。中身はすべて DB の値で、手元のファイルは使わない（足りないときは補わず、エラーにする）。
 * DB が返すのは公開の県（prefectures.is_public が 1）の学校だけなので、ここに無い県は画面に出ない。
 * model.js・edu.js は読み込まれたときに一覧を作るので、applySchools は、それらを読み込む前（main.jsx）に呼ぶ */
import { GEO_CITIES } from "../data/cities.js";
import { NO_DOC, ruleValue } from "./ruleValues.ts";
import type { ApiRules, ApiSchool } from "../api/schoolsController.ts";
import type { DataRecord, LedgerRecord, SchoolRecord } from "../types.ts";

export const SCHOOL_DATA: SchoolRecord[] = []; // 校則のある学校（全日制）
export const DATA_ONLY: DataRecord[] = []; // 校則はまだ無く、学校の基本情報だけある学校（全日制のある学校だけ）
export const LEDGER: LedgerRecord[] = []; // DB から取った学校すべて（公開の県の、公開フラグが 1 の学校）

const CHIBA = 12;

// 地図の座標。作り方は data/geo.js と同じ。沖縄県は、地図で位置をずらしている（本島より西の島は、地図に無いので null）
const round1 = (n: number) => Math.round(n * 10) / 10;
const OKINAWA = { code: 47, mainLongitude: 127.6, x: 3745, y: -12230 };
function mapPoint({ pref, latitude, longitude }: ApiSchool): { x: number | null; y: number | null } {
  if (latitude === null || longitude === null) return { x: null, y: null };
  const x = (longitude - 122) * Math.cos(Math.PI / 5) * 1000;
  const y = (46 - latitude) * 1000;
  if (pref.code !== OKINAWA.code) return { x: round1(x), y: round1(y) };
  return longitude < OKINAWA.mainLongitude ? { x: null, y: null } : { x: round1(x + OKINAWA.x), y: round1(y + OKINAWA.y) };
}

// 地図は、政令市の区（3桁目が1）を1つの市にまとめている。区のコードは、すぐ前の市のコードにする（12101 → 12100、14131 → 14130）
const MAP_CITIES = GEO_CITIES.map((row) => String(row[0])).sort();
const MAP_CITY_SET = new Set(MAP_CITIES);
function mapCity(code: string): string {
  if (!code || MAP_CITY_SET.has(code) || code[2] !== "1") return code;
  return MAP_CITIES.filter((other) => other < code && other.slice(0, 3) === code.slice(0, 3)).pop() || code;
}

function toLedger(school: ApiSchool): LedgerRecord {
  return {
    code: school.code, pref: school.pref.code, city: mapCity(school.cityCode), ...mapPoint(school),
    est: school.establishment || "", branch: school.branch || "", name: school.fullName.replace("高等学校", "高校")
  };
}

// 画面の学校名。校舎のある学校は「熊野青藍高等学校木本校舎」→「熊野青藍高校 木本校舎」
function shownName({ short, fullName }: ApiSchool): { short: string; name: string } {
  if (!short) {
    const name = fullName.replace("高等学校", "高校");
    return { short: name.replace(/高校$/, ""), name };
  }
  const [base, campus] = short.split("高等学校");
  return { short: base, name: `${base}高校${campus ? ` ${campus}` : ""}` };
}

function toRow(school: ApiSchool, id: string): DataRecord {
  return { ...toLedger(school), ...shownName(school), id, schoolId: school.id, fullName: school.fullName, edu: school.edu };
}

// 画面のアドレスに使う id。千葉県は県の校則一覧の番号（026）、ほかの県は学校コード。
// no（画面の No）は、どの県も「都道府県コード-3桁」にそろえる（DB の番号は、千葉県だけ県の一覧のまま「026」）
function toRuleRow(school: ApiSchool, rules: ApiRules): SchoolRecord {
  if (!school.no) throw new Error(`${school.fullName} の番号がありません`);
  return {
    ...toRow(school, school.pref.code === CHIBA ? school.no : school.code),
    no: school.pref.code === CHIBA ? `${CHIBA}-${school.no}` : school.no,
    course: school.course || "",
    docTitle: rules.docTitle || NO_DOC,
    docRevised: rules.docRevised || "",
    checkedOn: rules.checkedOn || "",
    coverage: rules.coverage,
    draft: rules.draft,
    values: Object.fromEntries(Object.entries(rules.values).map(([id, raw]) => [id, ruleValue(raw)]))
  };
}

const FULL_TIME = "全日制";
const replace = <T>(list: T[], rows: T[]) => { list.splice(0, list.length, ...rows); };

export function applySchools(schools: ApiSchool[]): void {
  // サイトは全日制の校則として見せるので、定時制・通信制の校則しかない学校は、校則のある学校に入れない
  const ready = schools.flatMap((school) => (school.rules && school.course === FULL_TIME ? [toRuleRow(school, school.rules)] : []));
  if (!ready.length) throw new Error("校則のある学校がバックエンドに1校もありません");
  replace(SCHOOL_DATA, ready);
  replace(DATA_ONLY, schools.filter((school) => !school.rules && school.pref.source && school.edu.A08.includes(FULL_TIME)).map((school) => toRow(school, "n" + school.code)));
  replace(LEDGER, schools.map(toLedger));
}
