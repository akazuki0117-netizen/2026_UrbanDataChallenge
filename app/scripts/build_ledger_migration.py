"""全国学校台帳（4,903校）の学校名・設置者・位置を、学校マスター schools に入れるマイグレーションの SQL を作る。

  python -I -X utf8 app/scripts/build_ledger_migration.py <出力する .sql>

出力先は `aws amplifygen3 local migration create --description "..."` が作ったファイル。適用したものは作り直さない。
すでに DB にある学校（千葉・北海道）は、設置者と本校・分校だけを埋め、ほかの値は変えない。
学校の公開フラグ（schools.is_public）は 0 で入れる（1 にするのは、校則を入れる build_national_rules_migration.py）。すでにある学校のフラグは変えない。
県の公開フラグ（prefectures.is_public）は変えない。どちらかが 0 の学校は、DB に入っても画面にも API にも出ない。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_national_rules_migration import Cities, read, text  # noqa: E402
from build_prefecture_migration import DATASET, MASTER, quote  # noqa: E402

COLUMNS = ["school_code", "school_name", "city_code", "prefecture_code", "postal_code", "address", "latitude", "longitude",
           "location_accuracy", "establishment", "branch", "is_public"]


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    master = read(os.path.join(DATASET, MASTER))
    cities = Cities(master)
    city_rows, schools, unknown = {}, [], []
    for m in sorted(master, key=lambda r: r["school_code"]):
        city, name = cities.find(m)
        if city and name:
            city_rows[city] = (m["prefecture_code"], name)
        else:
            unknown.append(m["school_name"])
            city = None
        schools.append([text(v) for v in (m["school_code"], m["school_name"], city, m["prefecture_code"], m["postal_code"], m["address"])]
                       + [m["latitude"] or "null", m["longitude"] or "null", text("学校の点" if m["latitude"] else "")]
                       + [quote(m["establishment_type"]), quote(m["branch_type"]), "0"])

    values = lambda rows: ",\n".join(f"  ({', '.join(r)})" for r in rows)  # noqa: E731
    sql = "\n\n".join([
        f"-- 全国学校台帳 {len(schools)}校（analysis/dataset/{MASTER}）。文部科学省『学校コード一覧』と国土数値情報 学校データを加工\n"
        "-- scripts/build_ledger_migration.py が作った。適用したあとは直さない",
        "alter table public.schools\n"
        "  add column if not exists establishment text check (establishment in ('国立', '公立', '私立')),\n"
        "  add column if not exists branch text check (branch in ('本校', '分校')),\n"
        "  alter column city_code drop not null;\n"
        "comment on column public.schools.establishment is '設置者（国立／公立／私立）';\n"
        "comment on column public.schools.branch is '本校／分校';\n"
        "comment on column public.schools.city_code is '市区町村コード。null は、台帳の座標と所在地から決まらない';",
        "insert into public.cities (city_code, prefecture_code, name) values\n"
        + values([quote(c), quote(p), quote(n)] for c, (p, n) in sorted(city_rows.items())) + "\non conflict (city_code) do nothing;",
        f"insert into public.schools ({', '.join(COLUMNS)}) values\n" + values(schools)
        + "\non conflict (school_code) do update set establishment = excluded.establishment, branch = excluded.branch;",
        "do $$\nbegin\n"
        f"  if (select count(*) from public.schools where establishment is not null) <> {len(schools)} then\n"
        "    raise exception '学校の数が台帳と合いません';\n  end if;\nend;\n$$;",
    ]) + "\n"
    with open(sys.argv[1], "w", encoding="utf-8", newline="\n") as f:
        f.write(sql)
    print(f"{len(schools)}校・{len(city_rows)}市区町村 → {sys.argv[1]}。市区町村が決まらない学校 {len(unknown)}：{'、'.join(unknown[:10])}")


if __name__ == "__main__":
    main()
