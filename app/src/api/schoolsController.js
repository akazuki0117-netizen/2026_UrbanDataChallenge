/* 学校のデータの取得。学校マスター schools の id で、一覧と詳細をつなぐ。
 * 学校が増えても最初の読み込みが重くならないように、2つに分ける
 *   一覧（listSchools）：探す・分布・並べる・分析で全校分が要る値だけ（校則18項目の値を含む）。起動時に1回
 *   詳細（getSchoolDetail）：根拠の場所・文書のリンクなど。学校・並べる・チャットで要るときに、その学校だけ */
import { backend } from "./client.js";

const TIMEOUT_MS = 10000;
const PAGE = 1000;
const NAME_COLUMNS = "id, school_code, school_name, short_name";

// 画面の項目（lib/edu.js の EDU_ITEMS の id）→ 列。一覧で使う項目だけを書く（EDU_ITEMS の show を true にするときは、ここにも足す）
const SCHOOL_STATS = {
  B08: "students_per_teacher", D01: "graduation_month", D03: "university_pct", D05: "vocational_school_pct",
  D06: "employment_pct", D07: "club_survey_year", D08: "club_participation_pct"
};
// 生徒数と入試は、県の stats_scope に合わせて、全日制だけの値（school_course_stats）か学校全体の値（school_stats）を使う。
// 全日制だけの県で、その値が無い学校は「データなし」になる（学校全体の値では補わない）
const COURSE_STATS = { B01: "students", B04: "female_student_pct", C02: "admission_openings", C04: "applicant_ratio" };
// 校則18項目（lib/model.js の RULE_ITEMS の id と同じ名前の列）
const RULE_COLUMNS = [
  "reason_stated", "revision_procedure", "student_voice", "penalty_stated", "jige_shomei", "hair_dye", "black_dye", "hairstyle", "underwear_color",
  "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories", "smartphone", "part_time_job", "motorbike", "club_required"
];
const LIST_COLUMNS = [
  NAME_COLUMNS, "address", "school_district", "latitude", "longitude", "cities(city_code, name)",
  "prefectures(prefecture_code, name, stats_scope, stats_source)",
  `school_stats(${[...Object.values(SCHOOL_STATS), ...Object.values(COURSE_STATS)].join(", ")})`,
  `school_courses(course, school_no, is_main, is_offered, school_course_stats(${Object.values(COURSE_STATS).join(", ")}), school_rules(doc_title, doc_revised, checked_on, ${RULE_COLUMNS.join(", ")}))`
].join(", ");

function toName(row) {
  return { id: row.id, code: row.school_code, fullName: row.school_name, short: row.short_name };
}

// lib/edu.js は値を文字で持ち、空文字を「データなし」と読む
const text = (value) => String(value ?? "");
function pick(columns, row) {
  return Object.fromEntries(Object.entries(columns).map(([id, column]) => [id, text(row?.[column])]));
}

function toRules(row) {
  return row && {
    docTitle: row.doc_title, docRevised: row.doc_revised, checkedOn: row.checked_on,
    values: Object.fromEntries(RULE_COLUMNS.map((id) => [id, row[id]]))
  };
}

function toSchool(row) {
  const main = row.school_courses.find((item) => item.is_main); // 画面に校則を出す課程
  const fulltime = row.school_courses.find((item) => item.course === "全日制");
  const pref = row.prefectures;
  return {
    ...toName(row),
    pref: { code: Number(pref.prefecture_code), name: pref.name, source: pref.stats_source || "", scope: pref.stats_scope },
    no: main?.school_no,
    course: main?.course,
    cityCode: text(row.cities?.city_code),
    latitude: row.latitude,
    longitude: row.longitude,
    rules: toRules(main?.school_rules),
    edu: {
      A04: text(row.cities?.name),
      A08: row.school_courses.filter((item) => item.is_offered).map((item) => item.course).filter(Boolean).join("・"),
      A10: text(row.address),
      A14: text(row.school_district),
      ...pick(SCHOOL_STATS, row.school_stats),
      ...pick(COURSE_STATS, pref.stats_scope === "学校全体" ? row.school_stats : fulltime?.school_course_stats)
    }
  };
}

function table(name) {
  if (!backend) throw new Error("バックエンドの URL がありません（aws amplifygen3 local run で起動してください）");
  return backend.from(name);
}

// API が1回に返す行数に上限があっても全校そろうように、総数に届くまで続きを取る
async function list(columns, signal, prefectureCode) {
  const rows = [];
  let total = 0;
  do {
    let query = table("schools").select(columns, { count: "exact" }).order("school_code").range(rows.length, rows.length + PAGE - 1);
    if (prefectureCode) query = query.eq("prefecture_code", prefectureCode);
    if (signal) query = query.abortSignal(signal);
    const { data, count, error } = await query;
    if (error) throw new Error(`学校のデータを取得できません：${error.message}`);
    if (!data.length) break;
    rows.push(...data);
    total = count ?? 0;
  } while (rows.length < total);
  if (rows.length !== total || new Set(rows.map((row) => row.id)).size !== total) throw new Error(`学校のデータがそろいません：${rows.length} / ${total}校`);
  return rows;
}

// 全校の学校名・校則18項目の値・「学校のデータ」（学区・生徒数・入試・進路など）。学校コードの順
// prefectureCode（"01"・"12" など）を渡すと、その県の学校だけ。省くと全部の県
export async function listSchools({ signal, prefectureCode } = {}) {
  return (await list(LIST_COLUMNS, signal, prefectureCode)).map(toSchool);
}

// 全校の学校名だけ
export async function listSchoolNames({ signal } = {}) {
  return (await list(NAME_COLUMNS, signal)).map(toName);
}

// 1校の学校名。その学校コードが無ければ null
export async function getSchoolName(code) {
  const { data, error } = await table("schools").select(NAME_COLUMNS).eq("school_code", code).maybeSingle();
  if (error) throw new Error(`学校名を取得できません：${error.message}`);
  return data ? toName(data) : null;
}

// 1校の校則の値・根拠の場所・文書の情報。schoolId は学校マスターの id。課程ごとに校則が違うので、画面に出す課程だけを返す。無ければ null
export async function getSchoolDetail(schoolId) {
  const { data, error } = await table("school_rules").select("*, school_courses!inner(school_id, course, is_main)")
    .eq("school_courses.school_id", schoolId).eq("school_courses.is_main", true)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS)).maybeSingle();
  if (error) throw new Error(`校則のデータを取得できません：${error.message}`);
  return data;
}
