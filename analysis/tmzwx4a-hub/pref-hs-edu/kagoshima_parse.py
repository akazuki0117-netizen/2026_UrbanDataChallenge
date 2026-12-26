"""鹿児島県の公表資料（dl/ の PDF 2つ）から県立高校の CSV を作り直す。
実行：python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF（fitz）
"""
import csv
import os
import re
import sys

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
LIST_PDF = "19155_20260827133108-1.pdf"  # 公立高等学校一覧表（令和8年入学式現在）
ADM_PDF = "126595_20260304191737-1.pdf"  # 令和8年度 最終出願者数（訂正版）

CITY = {"鹿児島玉龍", "鹿児島商業", "鹿児島女子", "指宿商業", "出水商業", "国分中央", "鹿屋女子"}  # 市立（資料の学区別の表に混ざる）


# 学校一覧表の27・28番は「薩」の字が文字として取り出せない（画面の表示には有る）。画面で確かめて補う
NO_GLYPH = {"川清修館": "川薩清修館", "摩中央": "薩摩中央"}


def full(name):
    return f"鹿児島県立{name}高等学校"


def clean(s):
    return re.sub(r"\s", "", s or "")


def num(s):
    s = clean(s).replace(",", "")
    return int(s) if s.isdigit() else None


def last_num(s):
    """「(55)\\n423」は ( ) が再掲なので、( ) を除いた数を取る。斜線の欄は None"""
    return num(re.sub(r"[（(]\d+[)）]", "", s or ""))


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない {label}：資料 {want}・読み取り {got}")
    print(f"一致 {label}：{got}")


def parse_list():
    """表の順：全日制（県立）2ページ → 全日制（市立）→ 定時制 → 通信制 → 専攻科"""
    tables = [t.extract() for p in fitz.open(os.path.join(DL, LIST_PDF)) for t in p.find_tables().tables]
    if len(tables) != 6:
        sys.exit(f"学校一覧の表の数が違う：{len(tables)}")
    groups = [("全日制", tables[0] + tables[1], True), ("定時制", tables[3], True),
              ("通信制", tables[4], True), ("専攻科", tables[5], True)]
    out, senkoka = [], []
    for course, rows, _ in groups:
        got, want = [], None
        for r in rows:
            if clean(r[0]) == "番号":
                continue
            # 開陽の定時制は「（単位制）」が学級と教員の欄にまたがるので、教員の欄は末尾の数を取る
            m = re.search(r"([\d,]+)$", clean(r[4]))
            rec = {"school_name": full(NO_GLYPH.get(clean(r[1]), clean(r[1]))), "course": course, "students": num(r[2]), "male": "", "female": "",
                   "teachers": int(m.group(1).replace(",", "")) if m else None, "classes": num(r[3])}
            if clean(r[0]) == "計":
                want = (int(re.match(r"\d+", clean(r[1]).translate(str.maketrans("０１２３４５６７８９", "0123456789"))).group()),
                        rec["students"], rec["classes"], rec["teachers"])
                continue
            if rec["students"] is None or rec["teachers"] is None:
                sys.exit(f"読めない行：{r}")
            got.append(rec)
        sums = (len(got), sum(x["students"] for x in got),
                sum(x["classes"] or 0 for x in got) if want[2] is not None else None,
                sum(x["teachers"] for x in got))
        check(f"学校一覧 {course}（校数, 生徒, 学級, 教員）", sums, want)
        (senkoka if course == "専攻科" else out).extend(got)
    return out, senkoka


def parse_admissions():
    doc = fitz.open(os.path.join(DL, ADM_PDF))
    out, school = [], ""
    sums = {}  # 課程 -> 設置者 -> [募集定員, 学力検査定員, 最終出願者数]
    totals = {}
    district = [0, 0, 0]  # 鹿児島学区は左右2つの表にまたがる
    for pi in range(2, 7):
        course = "定時制" if pi == 6 else "全日制"
        for t in doc[pi].find_tables().tables:
            block = [0, 0, 0]
            for r in t.extract():
                head = clean(r[0])
                if head.endswith("合計"):
                    if head == "学区合計":
                        check(f"{pi + 1}ページ 学区合計", district, [num(r[2]), num(r[3]), last_num(r[4])])
                        district = [0, 0, 0]
                    else:  # 全日制 合計・定時制 合計（列が1つ少ない）
                        totals[course] = [num(r[1]), num(r[2]), last_num(r[3])]
                    continue
                if head == "高等学校名" or len(r) < 5 or num(r[2]) is None:
                    continue
                if head:
                    school, block = head, [0, 0, 0]
                dept = clean(r[1])
                vals = [num(r[2]), num(r[3]), last_num(r[4])]
                if dept == "計":
                    check_quiet(f"{school} 計", block, vals)
                    continue
                for i, v in enumerate(vals):
                    block[i] += v or 0
                    district[i] += v or 0
                owner = "市立" if school in CITY else "県立"
                s = sums.setdefault(course, {}).setdefault(owner, [0, 0, 0])
                for i, v in enumerate(vals):
                    s[i] += v or 0
                if owner == "県立":
                    out.append({"school_name": full(school), "course": course, "department_or_course": dept,
                                "capacity": vals[0], "recruit": vals[1],
                                "applicants": "" if vals[2] is None else vals[2]})
    # 1ページ目の表の値（令和8年度）。このページは文字が取り出せないので、画面で読んで書き写した
    page1 = {("全日制", "県立"): [10046, 9073, 6906], ("全日制", "市立"): [1564, 1276, 1042],
             ("定時制", "県立"): [84, 76, 38]}
    for (course, owner), want in page1.items():
        check(f"入試 {course}{owner}（募集定員, 学力検査定員, 最終出願者）", sums[course][owner], want)
    for course, want in totals.items():
        check(f"入試 {course}合計", [sum(x) for x in zip(*sums[course].values())], want)
    return out


def check_quiet(label, got, want):
    if got != [v or 0 for v in want]:
        sys.exit(f"合計が合わない {label}：資料 {want}・読み取り {got}")


def write(name, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    os.makedirs(OUT, exist_ok=True)
    school_list, senkoka = parse_list()
    admissions = parse_admissions()
    with open(MASTER, encoding="utf-8-sig") as f:
        master = {r["school_name"] for r in csv.DictReader(f)
                  if r["prefecture_code"] == "46" and r["school_type"] == "高等学校"
                  and r["establishment_type"] == "公立" and r["school_name"].startswith("鹿児島県立")}
    for label, rows in (("school_list", school_list), ("admissions", admissions)):
        names = {r["school_name"] for r in rows}
        print(f"{label}：{len(names)}校・{len(rows)}行／台帳 {len(master)}校・一致 {len(names & master)}校")
        print("  資料だけ：", sorted(names - master), " 台帳だけ：", sorted(master - names))
    write("school_list.csv", school_list)
    write("admissions.csv", admissions)
    write("extra.csv", [{"school_name": r["school_name"], "course": r["course"], "students": r["students"],
                         "teachers": r["teachers"], "classes": r["classes"]} for r in senkoka])


if __name__ == "__main__":
    main()
