/* 千葉県立高校の一覧。中身はすべて DB の値で、手元のファイルは使わない（足りないときは補わず、エラーにする）。
 * model.js・edu.js は読み込まれたときに一覧を作るので、applySchools は、それらを読み込む前（main.jsx）に呼ぶ */
import { NO_DOC, ruleValue } from "./ruleValues.js";

export const SCHOOL_DATA = [];

// 画面のアドレスに使う id。001 → 001、定06 → teiji-06、通017 → tsushin-017
const pageId = (no) => no.replace(/^定/, "teiji-").replace(/^通/, "tsushin-");
// 分析の地図は、千葉市の6つの区を1つにまとめている（data/cities.js）
const mapCity = (code) => (code.startsWith("1210") ? "12100" : code);
// 地図の座標。作り方は data/geo.js と同じ
const round1 = (n) => Math.round(n * 10) / 10;
const mapX = (longitude) => (longitude === null ? null : round1((longitude - 122) * Math.cos(Math.PI / 5) * 1000));
const mapY = (latitude) => (latitude === null ? null : round1((46 - latitude) * 1000));

function toRow(school) {
  const { rules } = school;
  return {
    id: pageId(school.no),
    schoolId: school.id, // 学校マスターの id。詳細はこれで取る
    code: school.code,
    no: school.no,
    fullName: school.fullName,
    name: school.short + "高校",
    short: school.short,
    course: school.course,
    city: mapCity(school.cityCode),
    x: mapX(school.longitude),
    y: mapY(school.latitude),
    docTitle: rules.docTitle || NO_DOC,
    docRevised: rules.docRevised || "",
    checkedOn: rules.checkedOn,
    values: Object.fromEntries(Object.entries(rules.values).map(([id, raw]) => [id, ruleValue(raw)])),
    edu: school.edu
  };
}

export function applySchools(schools) {
  // 校則をまだ集めていない学校は、校則の画面に出せないので除く（マスターに足しただけで画面全体を止めない）
  const ready = schools.filter((school) => school.no && school.rules);
  if (ready.length < schools.length) console.warn(`校則がまだ無い学校を除きました：${schools.filter((school) => !ready.includes(school)).map((school) => school.fullName).join("、")}`);
  if (!ready.length) throw new Error("学校がバックエンドに1校もありません");
  // 校則一覧の番号の順（001 … → 定06 → 通017）
  SCHOOL_DATA.splice(0, SCHOOL_DATA.length, ...ready.map(toRow).sort((a, b) => (a.no < b.no ? -1 : 1)));
}
