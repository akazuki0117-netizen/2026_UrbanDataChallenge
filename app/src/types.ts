/* DB から取ったデータの型。使うのは、バックエンドにつなぐ TS のファイル（api/ と lib/ の *.ts）だけ。画面のコードは JS */

// 項目コード（lib/edu.js の EDU_ITEMS の id）→ 値。空文字は「データなし」。画面で使う項目だけが入る
export type EduValues = Record<string, string>;
export type ItemValues = Record<string, string>;

// 都道府県。source が空の県は、学校の基本情報（生徒数・入試・進路など）を集めていない
export interface PrefInfo {
  code: number;
  name: string;
  source: string;
  scope: string | null;
}

// DB から取った学校（公開の県の、公開フラグが 1 の学校）。city は地図の市区町村コード（政令市の区は、市にまとめる）
export interface LedgerRecord {
  code: string;
  pref: number;
  city: string;
  x: number | null;
  y: number | null;
  est: string;
  branch: string;
  name: string;
}
// 学校の基本情報がある学校
export interface DataRecord extends LedgerRecord {
  id: string;
  schoolId: number; // 学校マスターの id。詳細はこれで取る
  fullName: string;
  short: string;
  edu: EduValues;
}
// 校則のある学校
export interface SchoolRecord extends DataRecord {
  no: string;
  course: string;
  docTitle: string;
  docRevised: string;
  checkedOn: string;
  coverage: string;
  draft: boolean; // 人の確認がまだの AI の下書き
  values: ItemValues;
}

// 1校の詳細。学校・並べる・チャットで要るときに取る（lib/schoolDetail.ts）
export interface SchoolDetail {
  values: ItemValues;
  evidence: Partial<Record<string, string>>; // 根拠の場所。無い項目は入っていない
  docUrls: string[];
  docTitle: string;
  docRevised: string;
  checkedOn: string;
  coverage: string;
  listUrl: string;
}

export type ReactionKind = "keep" | "revisit";
