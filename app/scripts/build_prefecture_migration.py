"""1つの県の「学校のデータ」の CSV から、正規化したテーブルに行を足すマイグレーションの SQL を作る。

  python -I -X utf8 app/scripts/build_prefecture_migration.py <都道府県コード> <出力する .sql>

出力先は `aws amplifygen3 local migration create --description "..."` が作ったファイル。適用したものは作り直さない。
県を足すときは PREFECTURES に1行足す。CSV は CHIBA-HS-EDU と同じ形（1行目が項目コード、2行目が項目名）。
校則（school_rules）は入れない。公開フラグ（prefectures.is_public）は変えない。0 の県は、1 にするまで画面にも API にも出ない。
"""
import csv
import os
import sys

DATASET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "analysis", "dataset")
MASTER = "national-school-master/school_master.csv"

# stats_scope：生徒数・入試の値が、全日制だけの値か、学校全体（全課程の合計）の値か
PREFECTURES = {
    "01": {
        "csv": "hokkaido-hs-edu/HOKKAIDO-HS-EDU-2026.csv",
        "stats_scope": "学校全体",
        "stats_source": "北海道教育委員会 Kitapath の値（たたき台）",
        # 台帳に、同じ市のほかの学校が無いもの。コードは総務省の全国地方公共団体コード（src/data/cities.ts と同じ）
        "city_codes": {"富良野市": "01229"},
    },
}

SCHOOLS = {
    "A05": "school_code", "A06": "school_name", "A07": "short_name", "A03": "city_code", "A01": "prefecture_code",
    "A09": "postal_code", "A10": "address", "A11": "latitude", "A12": "longitude", "A13": "location_accuracy", "A14": "school_district",
}
STATS = {
    "B01": "students", "B02": "male_students", "B03": "female_students", "B04": "female_student_pct",
    "B05": "teachers", "B06": "female_teacher_pct", "B07": "staff", "B08": "students_per_teacher",
    "C01": "admission_capacity", "C02": "admission_openings", "C03": "applicants", "C04": "applicant_ratio",
    "C05": "is_ssh", "C06": "is_academic_priority", "C07": "successful_applicants",
    "D01": "graduation_month", "D02": "graduates", "D03": "university_pct", "D04": "four_year_university_pct",
    "D05": "vocational_school_pct", "D06": "employment_pct", "D07": "club_survey_year", "D08": "club_participation_pct",
}
TEXT = {"D01", "D07"} | (set(SCHOOLS) - {"A11", "A12"})


def quote(text):
    return "'" + text.replace("'", "''") + "'"


def literal(code, raw):
    # 空欄は「データが無い」なので null にする
    if raw == "":
        return "null"
    if code in TEXT:
        return quote(raw)
    float(raw)  # 数値でなければここで止める
    return raw


def fill_city_codes(rows, prefecture):
    """市区町村コードが空の学校は、同じ市区町村にある、全国学校台帳のほかの学校のコードで埋める"""
    with open(os.path.join(DATASET, MASTER), encoding="utf-8-sig", newline="") as f:
        master = [r for r in csv.DictReader(f) if r["prefecture_code"] == prefecture and r["municipality_code"]]
    for row in rows:
        if row["A03"]:
            continue
        known = PREFECTURES[prefecture].get("city_codes", {}).get(row["A04"])
        codes = {known} if known else {r["municipality_code"] for r in master if r["address"].startswith(row["A02"] + row["A04"])}
        if len(codes) != 1:
            raise SystemExit(f"{row['A06']} の市区町村コードが決まりません：{sorted(codes)}")
        row["A03"] = codes.pop()
        print(f"{row['A06']}：市区町村コードを {row['A03']}（{row['A04']}）で埋めた")


def insert(table, columns, values):
    return f"insert into public.{table} ({', '.join(columns)}) values\n" + ",\n".join(f"  ({', '.join(v)})" for v in values) + ";"


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in PREFECTURES:
        raise SystemExit(__doc__)
    prefecture, out = sys.argv[1:]
    conf = PREFECTURES[prefecture]
    with open(os.path.join(DATASET, conf["csv"]), encoding="utf-8-sig", newline="") as f:
        codes, _, *body = csv.reader(f)
    if any(len(row) != len(codes) for row in body):
        raise SystemExit("列の数が合わない行があります")
    rows = [dict(zip(codes, row)) for row in body]
    if {r["A01"] for r in rows} != {prefecture}:
        raise SystemExit("ほかの県の行があります")
    fill_city_codes(rows, prefecture)
    rows.sort(key=lambda r: r["A05"])
    cities = {r["A03"]: r["A04"] for r in rows}
    if any(cities[r["A03"]] != r["A04"] for r in rows):
        raise SystemExit("1つの市区町村コードに、違う名前があります")

    school_columns = [c for c in SCHOOLS if c in codes]
    stat_columns = [c for c in STATS if c in codes]
    courses = []
    for r in rows:
        offered = r["A08"].split("・")
        main_course = "全日制" if "全日制" in offered else offered[0]
        courses += [[quote(r["A05"]), quote(c), str(c == main_course).lower()] for c in offered]

    sql = "\n\n".join([
        f"-- {rows[0]['A02']}の学校のデータ {len(rows)}校（analysis/dataset/{conf['csv']}）。校則はまだ無い\n"
        "-- scripts/build_prefecture_migration.py が作った。適用したあとは直さない",
        insert("prefectures", ["prefecture_code", "name", "stats_scope", "stats_source"],
               [[quote(prefecture), quote(rows[0]["A02"]), quote(conf["stats_scope"]), quote(conf["stats_source"])]])[:-1]
        + "\non conflict (prefecture_code) do update set stats_scope = excluded.stats_scope, stats_source = excluded.stats_source;",
        insert("cities", ["city_code", "prefecture_code", "name"],
               [[quote(c), quote(prefecture), quote(name)] for c, name in sorted(cities.items())]),
        insert("schools", [SCHOOLS[c] for c in school_columns], [[literal(c, r[c]) for c in school_columns] for r in rows]),
        f"insert into public.school_stats (school_id, {', '.join(STATS[c] for c in stat_columns)})\n"
        f"select s.id, v.* from (values\n"
        + ",\n".join(f"  ({', '.join([quote(r['A05'])] + [cast(c, r[c]) for c in stat_columns])})" for r in rows)
        + f"\n) as t (school_code, {', '.join(STATS[c] for c in stat_columns)})\n"
        f"join public.schools s using (school_code)\n"
        f"cross join lateral (select {', '.join('t.' + STATS[c] for c in stat_columns)}) v;",
        "insert into public.school_courses (school_id, course, is_main, is_offered)\nselect s.id, t.course, t.is_main, true from (values\n"
        + ",\n".join(f"  ({', '.join(v)})" for v in courses)
        + "\n) as t (school_code, course, is_main)\njoin public.schools s using (school_code)\norder by s.id, t.course;",
    ]) + "\n"
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(sql)
    print(f"{len(rows)}校・{len(cities)}市区町村・{len(courses)}課程 → {out}")


INTEGER = {"B01", "B02", "B03", "B05", "B07", "C01", "C02", "C03", "C05", "C06", "C07", "D02"}


def cast(code, raw):
    # 全部が null の列でも型が決まるように、値ごとに型を付ける
    kind = "text" if code in TEXT else "integer" if code in INTEGER else "numeric"
    return f"{literal(code, raw)}::{kind}"


if __name__ == "__main__":
    main()
