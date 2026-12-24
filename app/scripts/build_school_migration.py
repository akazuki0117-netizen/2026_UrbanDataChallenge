"""CHIBA-HS-EDU-2026.csv から、テーブル chiba_hs_edu のマイグレーションの SQL を作る。

  python -I -X utf8 app/scripts/build_school_migration.py table <出力する .sql>   # テーブル・権限
  python -I -X utf8 app/scripts/build_school_migration.py rows  <出力する .sql>   # 121校の行

出力先は `aws amplifygen3 local migration create --description "..."` が作ったファイル。
一度適用したマイグレーションは作り直さない（checksum_mismatch になる）。CSV が変わったら、新しいマイグレーションを足す。
"""
import csv
import os
import sys

DATASET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "analysis", "dataset", "chiba-hs-edu")
TABLE = "public.chiba_hs_edu"
KEY = "A05"  # 学校コード（文部科学省）

INTEGER = {"B01", "B02", "B03", "B05", "B07", "C01", "C02", "C03", "C05", "C06", "D02"}
NUMERIC = {"B04", "B06", "B08", "C04", "D03", "D04", "D05", "D06", "D08"}
DOUBLE = {"A11", "A12"}


# 項目コード → 列名。CSV の2行目（項目名）の意味を英語にしたもの。校則は chiba_kousoku_items と同じ名前
COLUMNS = {
    "A01": "prefecture_code", "A02": "prefecture", "A03": "city_code", "A04": "city",
    "A05": "school_code", "A06": "school_name", "A07": "short_name", "A08": "courses",
    "A09": "postal_code", "A10": "address", "A11": "latitude", "A12": "longitude",
    "A13": "location_accuracy", "A14": "school_district",
    "B01": "students", "B02": "male_students", "B03": "female_students", "B04": "female_student_pct",
    "B05": "teachers", "B06": "female_teacher_pct", "B07": "staff", "B08": "students_per_teacher",
    "C01": "admission_capacity", "C02": "admission_openings", "C03": "applicants", "C04": "applicant_ratio",
    "C05": "is_ssh", "C06": "is_academic_priority",
    "D01": "graduation_month", "D02": "graduates", "D03": "university_pct", "D04": "four_year_university_pct",
    "D05": "vocational_school_pct", "D06": "employment_pct", "D07": "club_survey_year", "D08": "club_participation_pct",
    "E01": "rules_course", "E02": "coverage_status", "E03": "doc_revised",
    "E04": "reason_stated", "E05": "revision_procedure", "E06": "student_voice", "E07": "guardian_voice",
    "E08": "penalty_stated", "E09": "jige_shomei", "E10": "hair_dye", "E11": "black_dye", "E12": "hairstyle",
    "E13": "underwear_color", "E14": "socks_shoes", "E15": "cold_wear", "E16": "uniform_choice",
    "E17": "makeup", "E18": "accessories", "E19": "smartphone", "E20": "part_time_job", "E21": "motorbike",
    "E22": "club_required", "E23": "off_campus", "E24": "political_activity", "E25": "gender_split",
}


def read_csv(name):
    with open(os.path.join(DATASET, name), encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))


def quote(text):
    return "'" + text.replace("'", "''") + "'"


def sql_type(code):
    if code in INTEGER:
        return "integer"
    if code in NUMERIC:
        return "numeric"
    if code in DOUBLE:
        return "double precision"
    return "text"


def literal(code, raw):
    # 空欄は「データが無い」。校則の「書いていない」とは別なので null にする
    if raw == "":
        return "null"
    if sql_type(code) == "text":
        return quote(raw)
    float(raw)  # 数値でなければここで止める
    return raw


def table_sql(codes, names):
    units = {row[0]: row[2] for row in read_csv("項目一覧.csv")[1:]}
    cols = [f"  {COLUMNS[c]} {sql_type(c)}{' primary key' if c == KEY else ' not null' if c in ('A06', 'A07') else ''}" for c in codes]
    comments = []
    for c, name in zip(codes, names):
        unit = f"（{units[c]}）" if units.get(c) else ""
        comments.append(f"comment on column {TABLE}.{COLUMNS[c]} is {quote(f'{c} {name}{unit}')};")
    return "\n".join([
        "-- 千葉県立高校 教育データセット（CHIBA-HS-EDU-2026.csv）。1行1校。項目コードと項目名は列の説明にある",
        "-- scripts/build_school_migration.py が作った。適用したあとは直さない",
        f"create table {TABLE} (",
        ",\n".join(cols),
        ");",
        "",
        f"comment on table {TABLE} is '千葉県立高校 教育データセット 2026（analysis/dataset/chiba-hs-edu）。null はデータなし・確かめられない';",
        *comments,
        "",
        "-- 公開済みのデータなので、だれでも全行を読める。書き込みの権限は付けない",
        f"alter table {TABLE} enable row level security;",
        f'create policy "chiba_hs_edu_read_all" on {TABLE} for select to anon, authenticated using (true);',
        f"grant select on {TABLE} to anon, authenticated;",
        "",
    ])


def rows_sql(codes, rows):
    values = [f"  ({', '.join(literal(c, v) for c, v in zip(codes, row))})" for row in rows]
    return "\n".join([
        "-- CHIBA-HS-EDU-2026.csv の全行。scripts/build_school_migration.py が作った。適用したあとは直さない",
        f"insert into {TABLE} ({', '.join(COLUMNS[c] for c in codes)}) values",
        ",\n".join(values) + ";",
        "",
    ])


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("table", "rows"):
        raise SystemExit(__doc__)
    codes, names, *rows = read_csv("CHIBA-HS-EDU-2026.csv")
    if any(len(row) != len(codes) for row in rows):
        raise SystemExit("列の数が合わない行があります")
    if list(COLUMNS) != codes or len(set(COLUMNS.values())) != len(codes):
        raise SystemExit("COLUMNS が CSV の項目コードと合いません")
    sql = table_sql(codes, names) if sys.argv[1] == "table" else rows_sql(codes, rows)
    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
        f.write(sql)
    print(f"{len(codes)}項目・{len(rows)}校 → {sys.argv[2]}")


if __name__ == "__main__":
    main()
