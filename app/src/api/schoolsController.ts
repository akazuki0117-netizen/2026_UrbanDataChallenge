/* 学校のデータの取得。学校マスター schools の id で、一覧と詳細をつなぐ。
 * 学校が増えても最初の読み込みが重くならないように、2つに分ける
 *   一覧（listSchools）：探す・分布・並べる・分析で全校分が要る値だけ（校則18項目の値を含む）。起動時に1回
 *   詳細（getSchoolDetail）：根拠の場所・文書のリンクなど。学校・並べる・チャットで要るときに、その学校だけ
 *   リンク（listSchoolLinks）：CSV に入れる文書と掲載先の URL。保存する学校の分だけ
 * 取るのは、学校の公開フラグ（schools.is_public）と県の公開フラグ（prefectures.is_public）が、どちらも 1 の学校だけ。
 * 一覧のクエリの条件で除外し、DB の行レベルセキュリティでも同じ条件で止めている。詳細とリンクは、一覧にある学校の id で取る */
import { backend } from "./client.ts";
import type { EduValues, PrefInfo } from "../types.ts";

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
  NAME_COLUMNS, "address", "school_district", "latitude", "longitude", "establishment", "branch", "cities(city_code, name)",
  "prefectures!inner(prefecture_code, name, stats_scope, stats_source)",
  `school_stats(${[...Object.values(SCHOOL_STATS), ...Object.values(COURSE_STATS)].join(", ")})`,
  `school_courses(course, school_no, is_main, is_offered, school_course_stats(${Object.values(COURSE_STATS).join(", ")}), school_rules(doc_title, doc_revised, checked_on, coverage_status, is_draft, ${RULE_COLUMNS.join(", ")}))`
].join(", ");

// DB の1行の、使う列だけ
type Cell = string | number | null;
type Cells = Record<string, Cell>;
interface NameRow {
  id: number;
  school_code: string;
  school_name: string;
  short_name: string | null;
}
interface RuleRow {
  [column: string]: string | boolean | null;
  doc_title: string | null;
  doc_revised: string | null;
  checked_on: string | null;
  coverage_status: string;
  is_draft: boolean;
}
interface CourseRow {
  course: string | null;
  school_no: string | null;
  is_main: boolean;
  is_offered: boolean;
  school_course_stats: Cells | null;
  school_rules: RuleRow | null;
}
interface SchoolRow extends NameRow {
  address: string | null;
  school_district: string | null;
  latitude: number | null;
  longitude: number | null;
  establishment: string | null;
  branch: string | null;
  cities: { city_code: string; name: string } | null;
  prefectures: { prefecture_code: string; name: string; stats_scope: string | null; stats_source: string | null };
  school_stats: Cells | null;
  school_courses: CourseRow[];
}

export interface SchoolName {
  id: number;
  code: string;
  fullName: string;
  short: string | null;
}
// 校則の値は DB の表記のまま。null は「確かめられない」
export interface ApiRules {
  docTitle: string | null;
  docRevised: string | null;
  checkedOn: string | null;
  coverage: string;
  draft: boolean;
  values: Record<string, string | null>;
}
export interface ApiSchool extends SchoolName {
  pref: PrefInfo;
  course: string | null;
  no: string | null; // 画面に出す学校の番号
  establishment: string | null;
  branch: string | null;
  cityCode: string;
  latitude: number | null;
  longitude: number | null;
  rules: ApiRules | null;
  edu: EduValues;
}
// school_rules の1行（校則18項目の列は、項目の id で読む）
export interface DetailRow {
  [column: string]: unknown;
  list_url: string | null;
  checked_on: string | null;
  coverage_status: string;
  doc_url: string | null;
  doc_title: string | null;
  doc_revised: string | null;
  evidence: string | null;
}

function toName(row: NameRow): SchoolName {
  return { id: row.id, code: row.school_code, fullName: row.school_name, short: row.short_name };
}

// lib/edu.js は値を文字で持ち、空文字を「データなし」と読む
const text = (value: Cell | undefined) => String(value ?? "");
function pick(columns: Record<string, string>, row: Cells | null | undefined): EduValues {
  return Object.fromEntries(Object.entries(columns).map(([id, column]) => [id, text(row?.[column])]));
}

function toRules(row: RuleRow | null | undefined): ApiRules | null {
  if (!row) return null;
  const missing = RULE_COLUMNS.filter((id) => row[id] === undefined); // null は「確かめられない」。列そのものが無いのは形の違い
  if (missing.length) throw new Error(`校則の列がありません：${missing.join("、")}`);
  return {
    docTitle: row.doc_title, docRevised: row.doc_revised, checkedOn: row.checked_on,
    coverage: row.coverage_status, draft: row.is_draft,
    values: Object.fromEntries(RULE_COLUMNS.map((id) => [id, row[id] as string | null]))
  };
}

function toSchool(row: SchoolRow): ApiSchool {
  const main = row.school_courses.find((item) => item.is_main); // 画面に校則を出す課程
  const fulltime = row.school_courses.find((item) => item.course === "全日制");
  const pref = row.prefectures;
  return {
    ...toName(row),
    pref: { code: Number(pref.prefecture_code), name: pref.name, source: pref.stats_source || "", scope: pref.stats_scope },
    course: main?.course ?? null,
    no: main?.school_no ?? null,
    establishment: row.establishment,
    branch: row.branch,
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

function table(name: string) {
  if (!backend) throw new Error("バックエンドの URL がありません（aws amplifygen3 local run で起動してください）");
  return backend.from(name);
}

// API が1回に返す行数に上限があっても全校そろうように、総数に届くまで続きを取る
async function list<Row extends NameRow>(columns: string, signal?: AbortSignal, prefectureCode?: string): Promise<Row[]> {
  const rows: Row[] = [];
  let total = 0;
  do {
    let query = table("schools").select(columns, { count: "exact" })
      .eq("is_public", 1).eq("prefectures.is_public", 1) // 非公開の学校と、非公開の県の学校は取らない
      .order("school_code").range(rows.length, rows.length + PAGE - 1);
    if (prefectureCode) query = query.eq("prefecture_code", prefectureCode);
    if (signal) query = query.abortSignal(signal);
    const { data, count, error } = await query;
    if (error) throw new Error(`学校のデータを取得できません：${error.message}`);
    if (!data.length) break;
    rows.push(...(data as unknown as Row[]));
    total = count ?? 0;
  } while (rows.length < total);
  if (rows.length !== total || new Set(rows.map((row) => row.id)).size !== total) throw new Error(`学校のデータがそろいません：${rows.length} / ${total}校`);
  return rows;
}

// 全校の学校名・校則18項目の値・「学校のデータ」（学区・生徒数・入試・進路など）。学校コードの順
// prefectureCode（"01"・"12" など）を渡すと、その県の学校だけ。省くと公開の県ぜんぶ
export async function listSchools({ signal, prefectureCode }: { signal?: AbortSignal; prefectureCode?: string } = {}): Promise<ApiSchool[]> {
  return (await list<SchoolRow>(LIST_COLUMNS, signal, prefectureCode)).map(toSchool);
}

// 1校の校則の値・根拠の場所・文書の情報。schoolId は学校マスターの id。課程ごとに校則が違うので、画面に出す課程だけを返す。無ければ null
export async function getSchoolDetail(schoolId: number): Promise<DetailRow | null> {
  const { data, error } = await table("school_rules").select("*, school_courses!inner(school_id, course, is_main)")
    .eq("school_courses.school_id", schoolId).eq("school_courses.is_main", true)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS)).maybeSingle();
  if (error) throw new Error(`校則のデータを取得できません：${error.message}`);
  return data;
}

// 文書と掲載先の URL。schoolIds は学校マスターの id
export interface LinkRow {
  schoolId: number;
  docUrl: string | null;
  listUrl: string | null;
}
const LINK_CHUNK = 200; // 1回の URL が長くなりすぎないように分ける
export async function listSchoolLinks(schoolIds: number[]): Promise<LinkRow[]> {
  const chunks = Array.from({ length: Math.ceil(schoolIds.length / LINK_CHUNK) }, (_, i) => schoolIds.slice(i * LINK_CHUNK, (i + 1) * LINK_CHUNK));
  const lists = await Promise.all(chunks.map(async (ids) => {
    const { data, error } = await table("school_rules").select("doc_url, list_url, school_courses!inner(school_id, is_main)")
      .in("school_courses.school_id", ids).eq("school_courses.is_main", true).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(`文書のリンクを取得できません：${error.message}`);
    return data as unknown as { doc_url: string | null; list_url: string | null; school_courses: { school_id: number } }[];
  }));
  const rows = lists.flat().map((row) => ({ schoolId: row.school_courses.school_id, docUrl: row.doc_url, listUrl: row.list_url }));
  if (rows.length !== schoolIds.length) throw new Error(`文書のリンクがそろいません：${rows.length} / ${schoolIds.length}校`);
  return rows;
}
