"""全国の校則の作業表4つから、他県の学校と校則を足す SQL を作る。

  python -I -X utf8 app/scripts/build_national_rules_migration.py <出力する .sql> [--skip-invalid]

入力：analysis/dataset/processed/kousoku_national/worksheet_*.csv（coverage_status が入っている行だけ）、全国学校台帳
- 学校コードでつなぐ。すでに DB にある学校（北海道立高校など）には、校則だけを足す
- 空欄は推測で埋めず null にする。worker・reviewer・note は入れない
- 項目定義に無い値、doc_url に無い番号の文書を指す根拠があれば、一覧を出して止まる。
  --skip-invalid を付けると、その学校だけを除いて作る
- 同じ SQL をもう一度流しても、行は増えず、校則が新しい値に置きかわる

提出用は、データの凍結のあとに `aws amplifygen3 local migration create --description "insert national kousoku"` で作ったファイルへ出す。
"""
import csv
import glob
import json
import os
import re
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_prefecture_migration import DATASET, MASTER, quote  # noqa: E402

WORKSHEETS = os.path.join(DATASET, "processed", "kousoku_national", "worksheet_*.csv")
SCHEMA = os.path.join(DATASET, "chiba-kousoku-data", "kousoku_items_schema.csv")
CITIES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "cities.ts")

# 載せないと決まった都道府県のコード（docs/残作業.md の Q03）。例：{"99"}
EXCLUDE_PREFECTURES = set()

RULES = [
    "list_url", "doc_url", "doc_title", "doc_format", "doc_revised", "checked_on", "coverage_status", "coverage_note", "link_direct",
    "revised_after_notice", "reason_stated", "revision_procedure", "student_voice", "guardian_voice", "penalty_stated", "jige_shomei",
    "hair_dye", "black_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    "smartphone", "part_time_job", "motorbike", "club_required", "off_campus", "off_campus_kinds", "political_activity", "gender_split", "evidence",
]
SCHOOLS = ["school_code", "school_name", "city_code", "prefecture_code", "postal_code", "address", "latitude", "longitude", "location_accuracy"]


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
    """市区町村のコードと名前。名前は地図の cities.ts から。政令市の区は、所在地の「◯◯市◯◯区」を使う"""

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


def main():
    args = [a for a in sys.argv[1:] if a != "--skip-invalid"]
    if len(args) != 1:
        raise SystemExit(__doc__)
    allowed = {r["column"]: set(r["values"].split("/")) for r in read(SCHEMA) if r["values"] and r["column"] in RULES}
    master_rows = read(os.path.join(DATASET, MASTER))
    master = {r["school_code"]: r for r in master_rows}
    cities = Cities(master_rows)

    by_school, invalid = defaultdict(list), {}
    for path in sorted(glob.glob(WORKSHEETS)):
        for row in read(path):
            if not row["coverage_status"] or row["prefecture_code"] in EXCLUDE_PREFECTURES:
                continue
            row = {k: (v or "").strip() for k, v in row.items()}
            row["doc_url"] = ";".join(u.strip() for u in row["doc_url"].split(";") if u.strip())
            bad = check(row, allowed)
            if row["school_code"] not in master:
                bad.append("全国学校台帳に無い学校コード")
            if bad:
                invalid.setdefault((row["school_code"], row["prefecture_name"], row["school_name"]), []).extend(bad)
            by_school[row["school_code"]].append(row)
    for code, rows in by_school.items():
        courses = [r["course"] for r in rows]
        if len(set(courses)) != len(courses) or (len(rows) > 1 and "" in courses):
            invalid.setdefault((code, rows[0]["prefecture_name"], rows[0]["school_name"]), []).append(f"同じ学校の行を課程で分けられない：{courses}")
    for (code, pref, name), bad in invalid.items():
        print(f"NG {code} {pref} {name}：{len(bad)}か所。{'、'.join(bad[:3])}")
    if invalid and "--skip-invalid" not in sys.argv:
        raise SystemExit(f"{len(invalid)}校にまちがいがあります。作業表を直してください")
    for code, _, _ in invalid:
        del by_school[code]

    prefectures, city_rows, schools, courses, rules = {}, {}, [], [], []
    order = {"全日制": 0, "": 0, "定時制": 1, "通信制": 2}
    for code in sorted(by_school):
        m, rows = master[code], sorted(by_school[code], key=lambda r: order[r["course"]])
        city, name = cities.find(m)
        if not city or not name:
            raise SystemExit(f"{m['school_name']} の市区町村が決まりません：{m['address']}")
        prefectures[m["prefecture_code"]] = m["prefecture_name"]
        city_rows[city] = (m["prefecture_code"], name)
        schools.append([text(v) for v in (code, m["school_name"], city, m["prefecture_code"], m["postal_code"], m["address"])]
                       + [m["latitude"] or "null", m["longitude"] or "null", text("学校の点" if m["latitude"] else "")])
        for i, row in enumerate(rows):
            courses.append([quote(code), f"{text(row['course'])}::text", str(i == 0).lower()])
            rules.append([quote(code), f"{text(row['course'])}::text"] + [f"{text(row[c])}::{'date' if c == 'checked_on' else 'text'}" for c in RULES])

    values = lambda rows: ",\n".join(f"  ({', '.join(r)})" for r in rows)  # noqa: E731
    sql = "\n\n".join([
        f"-- 全国の校則 {len(schools)}校・{len(prefectures)}都道府県（analysis/dataset/processed/kousoku_national の作業表）。人が確認する前の下書きを含む\n"
        "-- scripts/build_national_rules_migration.py が作った。適用したあとは直さない",
        "insert into public.prefectures (prefecture_code, name) values\n"
        + values([quote(c), quote(n)] for c, n in sorted(prefectures.items())) + "\non conflict (prefecture_code) do nothing;",
        "insert into public.cities (city_code, prefecture_code, name) values\n"
        + values([quote(c), quote(p), quote(n)] for c, (p, n) in sorted(city_rows.items())) + "\non conflict (city_code) do nothing;",
        f"insert into public.schools ({', '.join(SCHOOLS)}) values\n" + values(schools) + "\non conflict (school_code) do nothing;",
        "-- 課程がまだ無い学校だけ。課程が分からない学校は null\n"
        "insert into public.school_courses (school_id, course, is_main, is_offered)\nselect s.id, t.course, t.is_main, true from (values\n"
        + values(courses) + "\n) as t (school_code, course, is_main)\njoin public.schools s using (school_code)\n"
        "where not exists (select 1 from public.school_courses c where c.school_id = s.id);",
        "-- 課程が分からない校則は、その学校を代表する課程に付ける\n"
        f"insert into public.school_rules (course_id, {', '.join(RULES)})\nselect c.id, {', '.join('t.' + c for c in RULES)} from (values\n"
        + values(rules) + f"\n) as t (school_code, course, {', '.join(RULES)})\njoin public.schools s using (school_code)\n"
        "join public.school_courses c on c.school_id = s.id and (c.course = t.course or (t.course is null and c.is_main))\n"
        "on conflict (course_id) do update set " + ", ".join(f"{c} = excluded.{c}" for c in RULES) + ";",
        "do $$\nbegin\n"
        f"  if (select count(*) from public.school_rules r join public.school_courses c on c.id = r.course_id join public.schools s on s.id = c.school_id where s.prefecture_code <> '12') <> {len(rules)} then\n"
        "    raise exception '校則の行の数が作業表と合いません';\n  end if;\nend;\n$$;",
    ]) + "\n"
    with open(args[0], "w", encoding="utf-8", newline="\n") as f:
        f.write(sql)
    print(f"{len(schools)}校・{len(rules)}行・{len(prefectures)}都道府県 → {args[0]}（除いた学校 {len(invalid)}）")


if __name__ == "__main__":
    main()
