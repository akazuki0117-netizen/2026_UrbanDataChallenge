"""kousoku_items.csv から、テーブル chiba_kousoku_items のマイグレーションの SQL を作る。

  python -I -X utf8 app/scripts/build_kousoku_migration.py table <出力する .sql>   # テーブル・権限
  python -I -X utf8 app/scripts/build_kousoku_migration.py rows  <出力する .sql>   # 136課程の行

出力先は `aws amplifygen3 local migration create --description "..."` が作ったファイル。
一度適用したマイグレーションは作り直さない。CSV が変わったら、新しいマイグレーションを足す。
"""
import csv
import os
import sys

DATASET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "analysis", "dataset", "chiba-kousoku-data")
TABLE = "public.chiba_kousoku_items"
REQUIRED = {"school_no", "course", "school_code", "school_name", "short_name", "list_url", "checked_on", "coverage_status"}


def read_csv(name):
    with open(os.path.join(DATASET, name), encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))


def quote(text):
    return "'" + text.replace("'", "''") + "'"


def table_sql(cols):
    schema = {row[0]: row for row in read_csv("kousoku_items_schema.csv")[1:]}
    lines = [f"  {c} {'date' if c == 'checked_on' else 'text'}{' not null' if c in REQUIRED else ''}" for c in cols]
    lines += [
        "  primary key (school_no, course)",
        "  unique (school_code, course)",
        "  foreign key (school_code) references public.chiba_hs_edu (school_code)",
    ]
    comments = []
    for c in cols:
        _, _, label, values, *_ = schema[c]
        note = schema[c][-1]
        extra = "。".join(x for x in (values, note) if x)
        comments.append(f"comment on column {TABLE}.{c} is {quote(label + (f'（{extra}）' if extra else ''))};")
    return "\n".join([
        "-- 千葉県立高校 校則データ（kousoku_items.csv）。1行＝1校×1課程",
        "-- 学校のテーブルとは school_code = chiba_hs_edu.school_code でつなぐ。画面と同じ課程の行は course = chiba_hs_edu.rules_course",
        "-- scripts/build_kousoku_migration.py が作った。適用したあとは直さない",
        f"create table {TABLE} (",
        ",\n".join(lines),
        ");",
        "",
        f"comment on table {TABLE} is '千葉県立高校 校則データ v1.1（analysis/dataset/chiba-kousoku-data）。null は確かめられない。書いていない、とは別';",
        *comments,
        "",
        "-- 公開済みのデータなので、だれでも全行を読める。書き込みの権限は付けない",
        f"alter table {TABLE} enable row level security;",
        f'create policy "chiba_kousoku_items_read_all" on {TABLE} for select to anon, authenticated using (true);',
        f"grant select on {TABLE} to anon, authenticated;",
        "",
    ])


def rows_sql(cols, rows):
    values = [f"  ({', '.join(quote(v) if v else 'null' for v in row)})" for row in rows]
    return "\n".join([
        "-- kousoku_items.csv の全行。scripts/build_kousoku_migration.py が作った。適用したあとは直さない",
        f"insert into {TABLE} ({', '.join(cols)}) values",
        ",\n".join(values) + ";",
        "",
    ])


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("table", "rows"):
        raise SystemExit(__doc__)
    cols, *rows = read_csv("kousoku_items.csv")
    if any(len(row) != len(cols) for row in rows):
        raise SystemExit("列の数が合わない行があります")
    sql = table_sql(cols) if sys.argv[1] == "table" else rows_sql(cols, rows)
    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
        f.write(sql)
    print(f"{len(cols)}列・{len(rows)}行 → {sys.argv[2]}")


if __name__ == "__main__":
    main()
