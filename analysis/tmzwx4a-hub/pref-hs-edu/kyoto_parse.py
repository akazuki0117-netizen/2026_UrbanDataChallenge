"""dl/ の京都府の公表資料から out/ の CSV を作り直す。

実行：python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF（fitz）、openpyxl、xlrd（拡張子 .xls の資料を読むため）
"""
import collections
import csv
import os
import re
import sys

import fitz
import openpyxl
import xlrd

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(HERE, "dl")
OUT = os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")


def cell(v):
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return "" if v is None else str(v).strip()


def sheet(fname, name):
    path = os.path.join(DL, fname)
    if fname.endswith(".xls"):
        s = xlrd.open_workbook(path).sheet_by_name(name)
        return [[cell(v) for v in s.row_values(i)] for i in range(s.nrows)]
    wb = openpyxl.load_workbook(path, data_only=True)
    return [[cell(v) for v in r] for r in wb[name].iter_rows(values_only=True)]


def num(s):
    s = (s or "").replace(",", "")
    return int(s) if s.isdigit() else None


def full_name(src):
    """資料の学校名（「山城高校」など）を台帳の書き方にする。
    資料の「京都八幡高校南キャンパス」は、台帳の「南分校」に当てる（府立で残る唯一の組）。"""
    n = src.replace("高校南キャンパス", "高校南分校").replace("高校", "高等学校")
    return "京都府立" + n


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない：{label} 資料 {want}・読み取り {got}")
    print(f"一致：{label} {want}")


def school_rows(rows):
    """府立の学校の行と、府立計の行を返す"""
    body = {full_name(r[1]): r for r in rows if r[0] == "府立" and r[1].find("高校") >= 0}
    total = next(r for r in rows if r[0] == "府立計")
    return body, total


def school_list():
    students = "r07_02_seito.xls"
    teach = "r07_03_kyoshokuin.xlsx"
    classes, ctotal = school_rows(sheet("r07_01_gakkyu.xls", "R７【高】学校・学級数"))
    out = []
    for course, sname, tname, cls_col in [
        ("全日制", "R７【高（全）】生徒数 ", "R７【高（全）】", 11),
        ("定時制", "R７【高（定）】生徒数", "R７【高（定）】", 15),
        ("通信制", "R７【高（通）】生徒数", "R７【高（通）】", None),
    ]:
        st, stotal = school_rows(sheet(students, sname))
        tc, ttotal = school_rows(sheet(teach, tname))
        if set(st) != set(tc):
            sys.exit(f"{course}：生徒数と教職員数の学校が違う {set(st) ^ set(tc)}")
        rows = [{"school_name": n, "course": course, "students": num(r[2]), "male": num(r[3]), "female": num(r[4]),
                 "teachers": num(tc[n][5]), "classes": num(classes[n][cls_col]) if cls_col else None}
                for n, r in st.items()]
        for r in rows:
            assert r["students"] == r["male"] + r["female"], r
        for key, want in [("students", stotal[2]), ("male", stotal[3]), ("female", stotal[4]), ("teachers", ttotal[5])]:
            check(f"{course} {key}", sum(r[key] for r in rows), num(want))
        if cls_col:
            check(f"{course} classes", sum(r["classes"] for r in rows), num(ctotal[cls_col]))
            with_classes = {n for n, r in classes.items() if num(r[cls_col])}
            if with_classes != set(st):
                sys.exit(f"{course}：学級数のある学校が生徒数の表と違う {with_classes ^ set(st)}")
        out += rows
    order = {"全日制": 0, "定時制": 1, "通信制": 2}
    first = {n: i for i, n in enumerate(classes)}
    out.sort(key=lambda r: (first[r["school_name"]], order[r["course"]]))
    return out


def extra():
    """学校×課程×学科の生徒数（府立小学科別の表）"""
    out = []
    for course, name in [("全日制", "R７【高（全）】府立小学科別"), ("定時制", "R７【高（定）】府立小学科別"),
                         ("通信制", "R７【高（通）】府立小学科別")]:
        rows = sheet("r07_02_seito.xls", name)
        got = [{"school_name": full_name(r[2]), "course": course, "department_category": r[0],
                "department": r[3], "students": num(r[4]), "male": num(r[5]), "female": num(r[6])}
               for r in rows if r[1] == "府立"]
        if course == "通信制":
            total = next(r for r in rows if r[0].endswith("科計"))
        else:
            total = next(r for r in rows if r[0] == "合計")
        check(f"学科別 {course} students", sum(r["students"] for r in got), num(total[4]))
        out += got
    return out


CITY = {"京都工学院", "堀川", "日吉ケ丘", "紫野", "開建"}  # 同じ表に載る京都市立の学校（出力しない）


def adm_name(s):
    s = re.sub(r"\s", "", s)
    m = re.match(r"(.+?)（(.+)）$", s)
    if not m:
        return f"京都府立{s}高等学校"
    base, sub = m.groups()
    sub = {"東": "東分校", "南": "南分校"}.get(sub, sub)
    return f"京都府立{base}高等学校{sub}"


def admissions():
    doc = fitz.open(os.path.join(DL, "chuki_shigan.pdf"))
    every = []  # (学校の短い名前, 行)
    for pi in (1, 2, 3):
        table = doc[pi].find_tables().tables[0].extract()
        school = ""
        for r in table[3:]:
            if pi == 3:  # 定時制：学校名・分校名・学科名・定員・前期・募集人員・志願者
                name, dept, cap, rec, app = r[2], r[4], r[5], r[7], r[8]
                if name and r[3]:
                    name = f"{name}（{r[3]}分校）"
            else:
                off = 1 if pi == 1 else 0  # 2ページ目は学科の欄が2列
                name, dept = r[1], r[2]
                if off and r[3]:
                    dept = f"{r[2] or ''}（{r[3]}）" if r[2] else None
                    if not r[2]:  # 学科名の欄が上の行とつながっている
                        dept = every[-1][1]["department_or_course"].split("（")[0] + f"（{r[3]}）"
                cap, rec, app = r[3 + off], r[5 + off], r[6 + off]
            if not dept:  # 小計・計の行
                continue
            if name:
                school = name
            every.append((school, {
                "school_name": adm_name(school), "course": "定時制" if pi == 3 else "全日制",
                "department_or_course": re.sub(r"\s", "", dept),
                "capacity": num(cap), "recruit": num(rec), "applicants": num(app)}))
    doc.close()
    # 資料の計（全日制は京都市立を含む）
    for course, want in [("全日制", (9555, 6048, 5160)), ("定時制", (520, 455, 85))]:
        got = tuple(sum(r[k] or 0 for _, r in every if r["course"] == course)
                    for k in ("capacity", "recruit", "applicants"))
        check(f"入試 {course}（定員・募集人員・志願者）", got, want)
    out = [r for s, r in every if re.sub(r"\s", "", s) not in CITY]
    for course in ("全日制", "定時制"):
        rs = [r for r in out if r["course"] == course]
        print(f"府立のみ {course}：{len({r['school_name'] for r in rs})}校 "
              + "・".join(str(sum(r[k] or 0 for r in rs)) for k in ("capacity", "recruit", "applicants")))
    return out


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    sl, ex, ad = school_list(), extra(), admissions()
    # 学科別の合計が学校の合計と合うか
    by = collections.Counter()
    for r in ex:
        by[r["school_name"], r["course"]] += r["students"]
    check("学科別の学校計と学校別の表", dict(by), {(r["school_name"], r["course"]): r["students"] for r in sl})
    with open(MASTER, encoding="utf-8-sig", newline="") as f:
        rd = csv.reader(f)
        next(rd)
        master = {r[1] for r in rd if r[1].startswith("京都府立") and r[2] == "高等学校" and r[3] == "公立"}
    names = {r["school_name"] for r in sl}
    print(f"台帳 {len(master)}校・school_list {len(names)}校・一致 {len(names & master)}校")
    print("台帳のみ：", sorted(master - names), "資料のみ：", sorted(names - master))
    adm_names = {r["school_name"] for r in ad}
    print("入試のみで台帳に無い：", sorted(adm_names - master))
    print(f"admissions {len(ad)}行・{len(adm_names)}校。台帳で入試に無い：", sorted(master - adm_names))
    write("school_list.csv", sl)
    write("admissions.csv", ad)
    write("extra.csv", ex)
    print(f"school_list {len(sl)}行・extra {len(ex)}行")


if __name__ == "__main__":
    main()
