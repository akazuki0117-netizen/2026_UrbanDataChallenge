/* データと画面をまたぐ型。src/data/ の行の形、項目と学校、画面のアドレス、反応 */

// ---- 地図（data/geo.ts・data/cities.ts） ------------------------------------------

// 範囲 [x0, y0, x1, y1]
export type Box = [number, number, number, number];
// SVG の viewBox [x, y, 幅, 高さ]
export type ViewBox = [number, number, number, number];
export type Point = [number, number];

export type GeoPref = [code: number, name: string, shape: string, box: Box];
export type GeoCity = [code: string, name: string, shape: string, box: Box, center: Point];
export type GeoArea = [id: string, pref: number, name: string, short: string, shape: string, box: Box, center: Point, cities: string[]];

// ---- 学校のデータの行（DB から取り、lib/schoolData.ts が作る）と、全国の台帳（data/national.ts） ----

export type EduCode =
  | "A04" | "A05" | "A08" | "A10" | "A14"
  | "B01" | "B02" | "B03" | "B04" | "B05" | "B06" | "B07" | "B08"
  | "C01" | "C02" | "C03" | "C04" | "C05" | "C06"
  | "D01" | "D02" | "D03" | "D04" | "D05" | "D06" | "D07" | "D08";
// 空文字は「データなし」。画面で使う項目だけが入る（api/schoolsController.ts）
export type EduValues = Partial<Record<EduCode, string>>;
// 学校のデータを持つ行。時点と数え方が県によって違うので、県も持つ
export interface EduRow {
  pref: number;
  edu: EduValues;
}

// 位置が無い学校は x・y が null
export type LedgerRecord = [
  code: string, pref: number, city: string, x: number | null, y: number | null, establisher: string, branch: string, name: string
];

// 都道府県。source が空の県は、学校のデータ（生徒数・入試・進路など）を集めていない
export interface PrefInfo {
  code: number;
  name: string;
  source: string;
  scope: string | null;
}

// 校則がまだ無く、学校のデータだけある学校
export interface DataRecord extends EduRow {
  id: string;
  // 学校マスターの id。詳細はこれで取る
  schoolId: number;
  code: string;
  no: string;
  fullName: string;
  name: string;
  short: string;
  course: string;
  cityCode: string;
  x: number | null;
  y: number | null;
}

// 校則のある学校
export interface SchoolRecord extends DataRecord {
  docTitle: string;
  docRevised: string;
  checkedOn: string;
  values: ItemValues;
}

// 1校の詳細。学校・並べる・チャットで要るときに取る（lib/schoolDetail.ts）
export interface SchoolDetail {
  values: ItemValues;
  // 根拠の場所。無い項目は入っていない
  evidence: Partial<Record<string, string>>;
  docUrls: string[];
  docTitle: string;
  docRevised: string;
  checkedOn: string;
  coverage: string;
  listUrl: string;
}

// ---- 項目 ------------------------------------------------------------------------

export type EduSourceId = "list" | "area" | "book" | "exam" | "mark" | "area4";

interface EduItemBase {
  id: EduCode;
  group: string;
  label: string;
  source: EduSourceId;
  show: boolean;
  filter?: boolean;
  scope?: "ft" | "all";
  year?: EduCode;
  note?: string;
}
export interface EduTextItem extends EduItemBase {
  kind: "text";
  prefix?: string;
  unit?: string;
  bins?: undefined;
}
export interface EduFlagItem extends EduItemBase {
  kind: "flag";
  bins?: undefined;
}
// 数値の項目。bins は区分の境目
export interface EduNumberItem extends EduItemBase {
  kind?: undefined;
  unit: string;
  digits: number;
  bins: number[];
  binDigits?: number;
}
export type EduItem = EduTextItem | EduFlagItem | EduNumberItem;

// 校則・学校のデータ・全国の台帳を、同じ「項目 × 値」で扱う
export interface Item {
  id: string;
  group: string;
  label: string;
  values: string[];
  hint: string;
  standard?: { source: string; text: string };
  survey?: string;
  // 学校のデータの項目だけ
  data?: EduItem;
  // 全国の台帳の項目だけ
  ledger?: true;
}
export interface ItemGroup {
  name: string;
  items: Item[];
}
export type ItemValues = Record<string, string>;

// ---- 学校 ------------------------------------------------------------------------

// 分析の画面で扱う行。どの種類の学校にも共通するところ
export interface AnaRow {
  id: string;
  code: string;
  pref: number;
  city: string;
  name: string;
  x: number | null;
  y: number | null;
  values: ItemValues;
  edu?: EduValues;
}
// 校則のある学校。city は地図の市区町村コード（政令市の区は、市にまとめる）
export interface School extends SchoolRecord {
  city: string;
  plain?: undefined;
}
export interface DataSchool extends DataRecord {
  city: string;
  values: ItemValues;
}
export interface LedgerSchool extends AnaRow {
  isPublic: boolean;
}
// 校則の無い学校の画面
export interface PlainSchool {
  id: string;
  code: string;
  plain: true;
  pref: number;
  city: string;
  name: string;
  fullName: string;
  ledger: LedgerSchool | null;
  data: DataSchool | null;
}
export type SchoolPage = School | PlainSchool;

// ---- 画面のアドレス ----------------------------------------------------------------

// 項目の id（市区町村は city）ごとに、選んだ値
export type Filters = Record<string, string[] | undefined>;

export interface FindRoute {
  view: "find";
  // 都道府県コード。0 は全国
  pref: number;
  filters: Filters;
  q: string;
  page: number;
  missing?: boolean;
}
export interface ItemsRoute {
  view: "items";
  group: string;
}
export interface DistRoute {
  view: "dist";
  itemId: string;
  pref: number;
  openValue: string;
  page: number;
}
export interface SchoolRoute {
  view: "school";
  schoolId: string;
}
export interface CompareRoute {
  view: "compare";
  ids: string[];
  missing: boolean;
}

export type FamilyId = "" | "data" | "ledger";
// 地図で色分けしている、項目と値
export interface PickedValue {
  itemId: string;
  value: string;
}
export interface AnaState {
  pref: number;
  area: string;
  city: string;
  schoolId: string;
  fam: FamilyId;
  group: string;
  on: PickedValue | null;
}
export interface AnalysisRoute extends AnaState {
  view: "analysis";
}
export type Route = FindRoute | ItemsRoute | DistRoute | SchoolRoute | CompareRoute | AnalysisRoute;

export interface Crumb {
  label: string;
  path: string;
}

// 学校の画面への入り口（パンくずと「戻る」に使う）
export type SchoolEntry =
  | { id: string; kind: "dist"; itemId: string; pref: number; openValue: string; page: number }
  | { id: string; kind: "find" | "analysis" | "compare"; path: string };

// ---- 反応 ------------------------------------------------------------------------

export type ReactionKind = "keep" | "revisit";
// value_id ごとに、自分が押した反応
export type Reactions = Partial<Record<string, ReactionKind>>;
// 1つの決まりの件数と割合。割合は整数で、合計は100。0件なら null
export interface ReactionCounts {
  id: string;
  keep: number;
  revisit: number;
  total: number;
  keepPct: number | null;
  revisitPct: number | null;
  enough: boolean;
}
export type AllReactionCounts = Partial<Record<string, ReactionCounts>>;
