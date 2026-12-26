"""全国の校則の作業表から、千葉以外の県の校則を足し、その県を公開にする SQL を作る。

  python -I -X utf8 app/scripts/build_national_rules_migration.py <出力する .sql>
  python -I -X utf8 app/scripts/build_national_rules_migration.py <出力する .sql> --hidden

--hidden は、公開OKでない県（回答待ち・要確認）の校則を、公開フラグ 0 のまま DB に入れる SQL を作る。画面にも API にも出ない。
「NG」の県と千葉県は入れない。まちがいのある学校は、一覧を出して飛ばす。
定時制・通信制の行も、その課程の校則として入れる。
載せるのは、公開の可否が「公開OK」の県だけ（analysis/dataset/national-kousoku-data/prefecture_permission.csv）。
回答が来たら、その CSV と src/lib/permission.js の GRANTED を直してから、新しいマイグレーションを作る。2つが食い違うと止まる。

入力：analysis/dataset/processed/kousoku_national/worksheet_*.csv（作業表）、全国学校台帳
- 学校は、先に台帳のマイグレーション（build_ledger_migration.py）で入れておく。学校コードでつなぐ
- サイトは全日制の校則として見せるので、定時制・通信制の行と、NOT_FULL_TIME の学校は入れない
- 文書を読めなかった学校（coverage_status が全部・一部でない）は入れない
- 校則の値の空欄は推測で埋めず null にする。worker・reviewer・note は入れない（reviewer の有無だけを is_draft にする）
- 項目定義に無い値、doc_url に無い番号の文書を指す根拠があれば、一覧を出して止まる
- 同じ学校をもう一度流すと、校則が新しい値に置きかわる
- 大きすぎる SQL は適用のときに断られる（HTTP 413）。MAX_BYTES を超えたら、校則の行を分けて、日時を1秒ずつ進めたファイルに続ける
"""
import csv
import glob
import json
import os
import re
import sys
from datetime import datetime, timedelta
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_prefecture_migration import DATASET, MASTER, quote  # noqa: E402

WORKSHEETS = os.path.join(DATASET, "processed", "kousoku_national", "worksheet_*.csv")
SCHEMA = os.path.join(DATASET, "chiba-kousoku-data", "kousoku_items_schema.csv")
CITIES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "cities.js")
PERMISSION = os.path.join(DATASET, "national-kousoku-data", "prefecture_permission.csv")
PERMISSION_JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "lib", "permission.js")

# 値を付けた文書が定時制・通信制のもの。サイトは全日制の校則として見せるので載せない（作業表の note で確かめた）
NOT_FULL_TIME = {
    "D121220100090",  # 岐阜商業（定時制の文書）
    "D121220200053",  # 大垣商業（定時制の文書）
    "D122210000288",  # 三島長陵
    "D122210000607",  # 静岡中央
    "D124210050169",  # 北星
    "D124210050294",  # みえ夢学園
    "D124210050436",  # 伊勢まなび
    "D130210000288",  # 新宮（定時制の値）
    "D130210000340",  # 伊都中央（定時制の値）
    "D130210000377",  # 南紀
}

# 作業表の course は空欄だが、note で定時制・通信制の文書だと分かる学校（--hidden で使う）
COURSE_BY_NOTE = {
    "D101210200012": "定時制",  # 札幌北
    "D102210000512": "定時制",  # 八戸中央
    "D102210000594": "定時制",  # 尾上総合
    "D108220100079": "定時制",  # 水戸南
    "D108221200012": "定時制",  # 太田第一
    "D113299901013": "定時制",  # 一橋
    "D113299901120": "定時制",  # 六本木
    "D113299903155": "定時制",  # 稔ヶ丘
    "D113299904092": "定時制",  # 桐ヶ丘
    "D113299905135": "定時制",  # 浅草
    "D113299907160": "定時制",  # 八王子拓真
    "D113299908178": "定時制",  # 立川緑
    "D113299909159": "定時制",  # 小金井工科
    "D114210010035": "定時制",  # 神奈川工業
    "D114210010222": "定時制",  # 磯子工業
    "D114210010455": "通信制",  # 横浜修悠館
    "D114221110022": "定時制",  # 秦野総合
    "D114221610036": "定時制",  # 相模向陽館
    "D115222200066": "定時制",  # 高田南城
    "D118210000202": "定時制",  # 道守
}

RULES = [
    "list_url", "doc_url", "doc_title", "doc_format", "doc_revised", "checked_on", "coverage_status", "coverage_note", "link_direct",
    "revised_after_notice", "reason_stated", "revision_procedure", "student_voice", "guardian_voice", "penalty_stated", "jige_shomei",
    "hair_dye", "black_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    "smartphone", "part_time_job", "motorbike", "club_required", "off_campus", "off_campus_kinds", "political_activity", "gender_split", "evidence",
]


def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def text(raw):
    return quote(raw) if raw else "null"


def check(row, allowed):
    """この行のまちがい"""
    bad = [f"{c}={row[c]}" for c, values in allowed.items() if c != "off_campus_kinds" and row[c] and row[c] not in values]
    bad += [f"off_campus_kinds={v}" for v in row["off_campus_kinds"].split(";") if v and v not in allowed["off_campus_kinds"]]
    docs = len([u for u in row["doc_url"].split(";") if u])
    for part in filter(None, row["evidence"].split(";")):
        column, eq, place = part.partition("=")
        if not eq or column not in RULES:
            bad.append(f"evidence の形：{part[:40]}")
        bad += [f"{column} の根拠が {no} 番目の文書（文書は{docs}つ）" for no in re.findall(r"(?:^|・)(\d+):", place) if not 1 <= int(no) <= docs]
    for column, pattern in (("checked_on", r"\d{4}-\d{2}-\d{2}"), ("doc_revised", r"\d{4}(-\d{2}(-\d{2})?|年度)?|書いていない")):
        if row[column] and not re.fullmatch(pattern, row[column]):
            bad.append(f"{column}={row[column]}")
    return bad


class Cities:
    """市区町村のコードと名前。名前は地図の cities.js から。政令市の区は、所在地の「◯◯市◯◯区」を使う"""

    def __init__(self, master):
        body = re.search(r"const GEO_CITIES(?:: [^=]+)? = (\[.*?\n\]);", open(CITIES, encoding="utf-8").read(), re.S).group(1)
        self.names = {row[0]: row[1] for row in json.loads(re.sub(r",\s*\]", "]", body))}
        self.wards = {}
        for r in master:
            if self.valid(r) and r["municipality_code"] not in self.names and self.ward(r):
                self.wards.setdefault((r["prefecture_code"], self.ward(r)), r["municipality_code"])

    @staticmethod
    def valid(r):
        # 台帳のコードは学校の座標から付けたもので、県境で隣の県になっていることがある
        return r["municipality_code"][:2] == r["prefecture_code"]

    @staticmethod
    def local(r):
        address = r["address"]
        return address[len(r["prefecture_name"]):] if address.startswith(r["prefecture_name"]) else address

    def ward(self, r):
        found = re.match(r"[^市]+市[^区]{1,5}区", self.local(r))
        return found.group() if found else ""

    def find(self, r):
        """(コード, 名前)。コードが空か、別の県のものなら所在地から決める。決まらなければ (None, None)"""
        code, ward = r["municipality_code"], self.ward(r)
        if not self.valid(r):
            place = self.local(r)
            names = [c for c, name in self.names.items() if c[:2] == r["prefecture_code"]
                     and re.match(rf"(?:[^郡]+郡)?{re.escape(name)}", place)]
            code = self.wards.get((r["prefecture_code"], ward)) or (names[0] if len(names) == 1 else None)
            if not code:
                return None, None
            print(f"{r['school_name']}：市区町村コードを {r['municipality_code'] or '空欄'} → {code}（{place}）")
        # 地図に無い島の市町村は、所在地の市町村の名前を使う
        island = re.match(r"(?:[^郡]+郡)?[^市町村]+[市町村]", self.local(r))
        return code, self.names.get(code) or ward or (island.group().split("郡")[-1] if island else None)


def hidden_prefs():
    """公開はまだだが、DB には入れておく県。使えないと回答があった県（NG）と、別のマイグレーションで入れた千葉県は除く"""
    return {r["prefecture_code"]: r["prefecture_name"] for r in read(PERMISSION)
            if r["permission"] in ("回答待ち", "要確認") and r["prefecture_code"] != "12"}


def publish_prefs():
    prefs = {r["prefecture_code"]: r["prefecture_name"] for r in read(PERMISSION) if r["permission"] == "公開OK"}
    with open(PERMISSION_JS, encoding="utf-8") as f:
        granted = {f"{int(n):02d}" for n in re.search(r"GRANTED = new Set\(\[(.*?)\]\)", f.read())[1].split(",")}
    if granted != set(prefs):
        raise SystemExit(f"NG permission.js の GRANTED と公開OKの県が違う：{sorted(granted ^ set(prefs))}")
    return prefs


MAX_BYTES = 700_000  # 適用できた最大は約 987KB、断られたのは約 1.8MB


def write_files(path, head, rules_sql, rows, tail):
    """head・校則の行・tail を書く。1つに入りきらなければ、校則の行を分けて次のファイルに続ける"""
    size = lambda text: len(text.encode("utf-8"))  # noqa: E731
    if size(head + rules_sql(rows) + tail) <= MAX_BYTES:
        parts = [f"{head}\n\n{rules_sql(rows)}\n\n{tail}\n"]
    else:
        chunks, used = [[]], size(head)
        for row in rows:
            used += size(row) + 2
            if used > MAX_BYTES - 10_000 and chunks[-1]:
                chunks.append([])
                used = size(row)
            chunks[-1].append(row)
        parts = [rules_sql(chunk) + "\n" for chunk in chunks]
        parts[0] = f"{head}\n\n{parts[0]}"
        parts[1:] = [f"-- 全国の校則の続き（{i}/{len(parts)}）。scripts/build_national_rules_migration.py が作った。適用したあとは直さない\n\n{part}" for i, part in enumerate(parts[1:], 2)]
        parts[-1] += f"\n{tail}\n"
    folder, name = os.path.split(path)
    stamp = re.match(r"(\d{14})_(.+)\.sql$", name)
    paths = [path]
    for i in range(2, len(parts) + 1):
        if not stamp:
            raise SystemExit("SQL を分けるには、出力先を <14けたの日時>_<名前>.sql にする")
        when = datetime.strptime(stamp[1], "%Y%m%d%H%M%S") + timedelta(seconds=i - 1)
        paths.append(os.path.join(folder, f"{when:%Y%m%d%H%M%S}_{stamp[2]}_{i}.sql"))
    for out, part in zip(paths, parts):
        with open(out, "w", encoding="utf-8", newline="\n") as f:
            f.write(part)
    return paths


def main():
    args = [a for a in sys.argv[1:] if a != "--hidden"]
    hidden = "--hidden" in sys.argv
    if len(args) != 1:
        raise SystemExit(__doc__)
    allowed = {r["column"]: set(r["values"].split("/")) for r in read(SCHEMA) if r["values"] and r["column"] in RULES}
    prefs = hidden_prefs() if hidden else publish_prefs()
    master = {r["school_code"] for r in read(os.path.join(DATASET, MASTER))}
    sheet = {}
    for path in sorted(glob.glob(WORKSHEETS)):
        for row in read(path):
            if row["prefecture_code"] in prefs and (hidden or row["course"] in ("", "全日制")):
                row = {k: (v or "").strip() for k, v in row.items()}
                row["course"] = row["course"] or COURSE_BY_NOTE.get(row["school_code"], "全日制")
                if hidden:  # 「列名=p.1;p.2」のように、同じ列の場所が ; で切れているものをつなぐ
                    row["evidence"] = re.sub(r";(?=[^=;]+(?:;|$))", "・", row["evidence"])
                sheet.setdefault((row["school_code"], row["course"]), row)

    no, rows, invalid = Counter(), [], []
    for (code, course), row in sorted(sheet.items()):
        no[row["prefecture_code"]] += course == "全日制"  # 値の有無によらず県の中で数えるので、学校が増えても番号は変わらない
        if row["coverage_status"] not in ("全部", "一部") or code in NOT_FULL_TIME:
            continue
        urls = [u.strip() for u in row["doc_url"].split(";") if u.strip().startswith("http")]
        row["doc_url"] = ";".join(urls)
        row["list_url"] = row["list_url"] or row["hp_url"] or (urls[0] if urls else "")
        row["doc_revised"] = row["doc_revised"] or "書いていない"
        bad = check(row, allowed) + ([] if code in master else ["全国学校台帳に無い学校コード"])
        if bad:
            invalid.append(f"NG {code} {row['prefecture_name']} {row['school_name']}：{len(bad)}か所。{'、'.join(bad[:3])}")
            if hidden:
                continue
        short = row["short_name"] or re.sub(r"^.+?[都道府県]立|高等学校$", "", row["school_name"])
        rows.append((code, short, f"{row['prefecture_code']}-{no[row['prefecture_code']]:03d}", row))
    if invalid and hidden:
        print("\n".join(invalid) + f"\n{len(invalid)}校は、まちがいがあるので飛ばしました")
    elif invalid:
        raise SystemExit("\n".join(invalid) + f"\n{len(invalid)}校にまちがいがあります。作業表を直してください")

    main = {}  # 学校の代表の課程。全日制があれば全日制、無ければ定時制、通信制の順
    for c, _, _, r in rows:
        main[c] = min(main.get(c, r["course"]), r["course"], key=["全日制", "定時制", "通信制"].index)
    names = sorted({c: short for c, short, _, _ in rows}.items())
    if hidden:
        courses_sql = (
            "insert into public.school_courses (school_id, course, school_no, is_main, is_offered)\n"
            "select s.id, t.course, t.school_no, t.is_main and not exists (select 1 from public.school_courses m where m.school_id = s.id and m.is_main), true from (values\n"
            + ",\n".join(f"  ({quote(c)}, {quote(r['course'])}, {quote(n) if r['course'] == '全日制' else 'null'}, {str(main[c] == r['course']).lower()})" for c, _, n, r in rows)
            + "\n) as t (school_code, course, school_no, is_main)\njoin public.schools s using (school_code)\n"
            "on conflict (school_id, course) do update set school_no = excluded.school_no;")
    values = lambda rows: ",\n".join(f"  ({', '.join(r)})" for r in rows)  # noqa: E731
    prefs = {p: name for p, name in prefs.items() if any(r["prefecture_code"] == p for *_, r in rows)}
    codes = ", ".join(quote(p) for p in sorted(prefs))
    about = ("-- 教育委員会の回答がまだ、または学校への確認が要る県。公開フラグは 0 のままなので、画面にも API にも出ない。公開するときは、回答を確かめてから is_public を 1 にする\n"
             if hidden else "-- 教育委員会から「差し支えない」と回答があった県だけ。人が確認する前の下書きを含む\n")
    flag = (f"-- 公開の県がまじっていたら止める\ndo $$\nbegin\n  if exists (select 1 from public.prefectures where prefecture_code in ({codes}) and is_public <> 0) then\n"
            "    raise exception '公開の県がまじっています';\n  end if;\nend;\n$$;"
            if hidden else "-- 校則を載せる県を公開にする（千葉県は公開済み）。ほかの県は 0 のまま\n"
            f"update public.prefectures set is_public = 1 where prefecture_code in ({codes});")
    head = "\n\n".join([
        f"-- 全国の校則 {len(names)}校・{len(prefs)}県（{'・'.join(prefs[p] for p in sorted(prefs))}）。analysis/dataset/processed/kousoku_national の作業表\n"
        + about +
        "-- scripts/build_national_rules_migration.py が作った。適用したあとは直さない",
        "alter table public.school_rules add column if not exists is_draft boolean not null default false;\n"
        "comment on column public.school_rules.is_draft is 'true は、人の確認がまだの AI の下書き';\n"
        "comment on column public.school_courses.school_no is '画面に出す学校の番号。千葉県は県の校則一覧の番号（001・定01・通017）、ほかの県は 県コード-作業表の順。無ければ null';",
        "update public.schools s set short_name = t.short_name from (values\n"
        + values([quote(c), quote(short)] for c, short in names) + "\n) as t (school_code, short_name)\nwhere s.school_code = t.school_code;",
        courses_sql if hidden else "insert into public.school_courses (school_id, course, school_no, is_main, is_offered)\nselect s.id, '全日制', t.school_no, true, true from (values\n"
        + values([quote(c), quote(n)] for c, _, n, _ in rows) + "\n) as t (school_code, school_no)\njoin public.schools s using (school_code)\n"
        "on conflict (school_id, course) do update set school_no = excluded.school_no;",
    ])
    rule_rows = [f"  ({', '.join(r)})" for r in ([quote(c)] + ([quote(row["course"])] if hidden else []) + [f"{text(row[k])}::{'date' if k == 'checked_on' else 'text'}" for k in RULES] + [str(not row["reviewer"]).lower()] for c, _, _, row in rows)]
    rules_sql = lambda lines: (  # noqa: E731
        f"insert into public.school_rules (course_id, {', '.join(RULES)}, is_draft)\nselect c.id, {', '.join('t.' + c for c in RULES)}, t.is_draft from (values\n"
        + ",\n".join(lines)
        + f"\n) as t (school_code, {'course, ' if hidden else ''}{', '.join(RULES)}, is_draft)\njoin public.schools s using (school_code)\n"
        "join public.school_courses c on c.school_id = s.id and c.course = " + ("t.course" if hidden else "'全日制'") + "\n"
        "on conflict (course_id) do update set " + ", ".join(f"{c} = excluded.{c}" for c in RULES + ["is_draft"]) + ";")
    tail = "\n\n".join([
        flag,
        "-- 学校の公開フラグ。画面に出す校則（全日制）がある学校だけを 1 にする\n"
        "update public.schools s set is_public = 1\n"
        f"where s.prefecture_code in ({codes}) and exists (select 1 from public.school_courses c join public.school_rules r on r.course_id = c.id\n"
        "  where c.school_id = s.id and c.is_main and c.course = '全日制');",
        "do $$\nbegin\n"
        "  if (select count(*) from public.school_rules r join public.school_courses c on c.id = r.course_id join public.schools s on s.id = c.school_id\n"
        f"      where s.prefecture_code in ({codes})) <> {len(rows)} then\n"
        "    raise exception '校則の行の数が作業表と合いません';\n  end if;\nend;\n$$;",
    ])
    paths = write_files(args[0], head, rules_sql, rule_rows, tail)
    print(f"{len(names)}校 → {'・'.join(paths)}：{dict(Counter(prefs[r['prefecture_code']] for *_, r in rows))}")


if __name__ == "__main__":
    main()
