/* 学校の一覧。中身はすべて DB の値で、手元のファイルは使わない（足りないときは補わず、エラーにする）。
 * どの県の学校も同じ形で、県は pref（都道府県コードの数）で見分ける。県ごとの分岐はここに書かない。
 * model.ts・edu.ts は読み込まれたときに一覧を作るので、applySchools は、それらを読み込む前（main.tsx）に呼ぶ */
import { NO_DOC, ruleValue } from "./ruleValues.ts";
import type { ApiRules, ApiSchool } from "../api/schoolsController.ts";
import type { DataRecord, PrefInfo, SchoolRecord } from "../types.ts";

export const SCHOOL_DATA: SchoolRecord[] = []; // 校則のある学校
export const DATA_ONLY: DataRecord[] = []; // 校則はまだ無く、学校のデータだけある学校（全日制のある学校だけ）
export const PREFS = new Map<number, PrefInfo>(); // 都道府県コード → { code, name, source, scope }。source が空の県は、学校のデータ（生徒数・入試・進路など）を集めていない

// 画面のアドレスに使う id。校則一覧の番号があれば 001 → 001、定06 → teiji-06、通017 → tsushin-017。無ければ n + 学校コード
const pageId = ({ no, code }: Pick<ApiSchool, "no" | "code">) => no ? no.replace(/^定/, "teiji-").replace(/^通/, "tsushin-") : "n" + code;
// その県の情報。学校の行にある県は、必ず入っている
export function prefInfo(code: number): PrefInfo {
  const pref = PREFS.get(code);
  if (!pref) throw new Error(`都道府県 ${code} の情報がありません`);
  return pref;
}
// 地図の座標。作り方は data/geo.ts と同じ。沖縄県は、地図で位置をずらしている（本島より西の島は、地図に無いので null）
const round1 = (n: number) => Math.round(n * 10) / 10;
const OKINAWA = { code: 47, mainLongitude: 127.6, x: 3745, y: -12230 };
function mapPoint({ pref, latitude, longitude }: Pick<ApiSchool, "pref" | "latitude" | "longitude">): { x: number | null; y: number | null } {
  if (latitude === null || longitude === null) return { x: null, y: null };
  const x = (longitude - 122) * Math.cos(Math.PI / 5) * 1000;
  const y = (46 - latitude) * 1000;
  if (pref.code !== OKINAWA.code) return { x: round1(x), y: round1(y) };
  return longitude < OKINAWA.mainLongitude ? { x: null, y: null } : { x: round1(x + OKINAWA.x), y: round1(y + OKINAWA.y) };
}

function toRow(school: ApiSchool): DataRecord {
  const name = school.short ? school.short + "高校" : school.fullName.replace(/高等学校/, "高校");
  return {
    id: pageId(school),
    schoolId: school.id, // 学校マスターの id。詳細はこれで取る
    code: school.code,
    pref: school.pref.code,
    no: school.no || "",
    fullName: school.fullName,
    name,
    short: school.short || name.replace(/高校$/, ""),
    course: school.course || "",
    cityCode: school.cityCode,
    ...mapPoint(school),
    edu: school.edu
  };
}

function toRuleRow(school: ApiSchool, rules: ApiRules): SchoolRecord {
  return {
    ...toRow(school),
    docTitle: rules.docTitle || NO_DOC,
    docRevised: rules.docRevised || "",
    checkedOn: rules.checkedOn || "",
    values: Object.fromEntries(Object.entries(rules.values).map(([id, raw]) => [id, ruleValue(raw)]))
  };
}

const byNo = (a: DataRecord, b: DataRecord) => (a.no === b.no ? (a.code < b.code ? -1 : 1) : a.no < b.no ? -1 : 1);

export function applySchools(schools: ApiSchool[]): void {
  const ready = schools.flatMap((school) => (school.rules ? [toRuleRow(school, school.rules)] : []));
  if (!ready.length) throw new Error("校則のある学校がバックエンドに1校もありません");
  const dataOnly = schools.filter((school) => !school.rules && school.pref.source && school.edu.A08?.includes("全日制"));
  PREFS.clear();
  schools.forEach(({ pref }) => PREFS.set(pref.code, pref));
  // 校則一覧の番号の順（001 … → 定06 → 通017）
  SCHOOL_DATA.splice(0, SCHOOL_DATA.length, ...ready.sort(byNo));
  DATA_ONLY.splice(0, DATA_ONLY.length, ...dataOnly.map(toRow).sort(byNo));
}
