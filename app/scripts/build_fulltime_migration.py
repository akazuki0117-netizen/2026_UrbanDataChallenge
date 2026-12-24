"""生徒数と入試の「全日制だけ」の値のテーブル chiba_hs_fulltime を作る、マイグレーションの SQL を作る。

  python -I -X utf8 app/scripts/build_fulltime_migration.py <出力する .sql>

chiba_hs_edu の生徒数・入試は学校全体の値で、定時制を併設する学校では定時制の分も入る。画面は全日制だけの値を出す。
出力先は `aws amplifygen3 local migration create --description "..."` が作ったファイル。適用したあとは作り直さない。
"""
import csv
import os
import sys
from decimal import ROUND_HALF_UP, Decimal

DATASET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "analysis", "dataset")
SOURCE = os.path.join(DATASET, "chiba-high-schools-data")
TABLE = "public.chiba_hs_fulltime"

COLUMNS = [
    ("students", "integer", "生徒数（人）"),
    ("male_students", "integer", "男子生徒数（人）"),
    ("female_students", "integer", "女子生徒数（人）"),
    ("female_student_pct", "numeric", "女子生徒の割合（%）"),
    ("admission_capacity", "integer", "募集定員（人）"),
    ("admission_openings", "integer", "募集人員（人）"),
    ("applicants", "integer", "志願者確定数（人）"),
    ("applicant_ratio", "numeric", "倍率（志願者確定数÷募集人員）"),
]


def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))


def fulltime(name):
    head, *rows = read(os.path.join(SOURCE, name))
    return [r for r in (dict(zip(head, row)) for row in rows) if r["課程"] == "全日制"]


def ratio(a, b):
    return (Decimal(a) / Decimal(b)).quantize(Decimal("0.01"), ROUND_HALF_UP)


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    codes, _, *body = read(os.path.join(DATASET, "chiba-hs-edu", "CHIBA-HS-EDU-2026.csv"))
    school_code = {r[codes.index("A06")]: r[codes.index("A05")] for r in body}

    enrollment = {r["学校名"]: r for r in fulltime("06_enrollment_by_program.csv")}
    admission = {}  # 学科ごとの行を、学校ごとに足す
    for r in fulltime("12_admissions_by_department.csv"):
        total = admission.setdefault(r["学校名"], [0, 0, 0])
        for i, c in enumerate(("募集定員", "募集人員", "志願者確定数")):
            total[i] += int(r[c])

    values = []
    for name, code in sorted(school_code.items(), key=lambda x: x[1]):
        if name not in enrollment and name not in admission:
            continue
        e, a = enrollment[name], admission[name]
        students, male, female = int(e["生徒数"]), int(e["男子数"]), int(e["女子数"])
        row = [students, male, female, ratio(female * 100, students), *a, ratio(a[2], a[1])]
        values.append(f"  ('{code}', {', '.join(map(str, row))})")

    names = ", ".join(c for c, _, _ in COLUMNS)
    sql = [
        "-- 千葉県立高校の生徒数と入試のうち、全日制だけの値。全日制の無い学校は行が無い",
        "-- scripts/build_fulltime_migration.py が作った。適用したあとは直さない",
        f"create table {TABLE} (",
        "  school_code text primary key references public.chiba_hs_edu (school_code),",
        ",\n".join(f"  {c} {t} not null" for c, t, _ in COLUMNS),
        ");",
        "",
        f"comment on table {TABLE} is '全日制だけの生徒数・入試（analysis/dataset/chiba-high-schools-data の 06・12）';",
        f"comment on column {TABLE}.school_code is '学校コード';",
        *(f"comment on column {TABLE}.{c} is '{label}。全日制だけ';" for c, _, label in COLUMNS),
        "",
        "-- 公開済みのデータなので、だれでも全行を読める。書き込みの権限は付けない",
        f"alter table {TABLE} enable row level security;",
        f'create policy "chiba_hs_fulltime_read_all" on {TABLE} for select to anon, authenticated using (true);',
        f"grant select on {TABLE} to anon, authenticated;",
        "",
        f"insert into {TABLE} (school_code, {names}) values",
        ",\n".join(values) + ";",
        "",
    ]
    with open(sys.argv[1], "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(sql))
    print(f"{len(values)}校 → {sys.argv[1]}")


if __name__ == "__main__":
    main()
