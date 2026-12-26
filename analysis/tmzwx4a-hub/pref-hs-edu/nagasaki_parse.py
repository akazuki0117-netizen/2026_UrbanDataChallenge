"""長崎県の公表資料（Excel・PDF）から県立高校の学校ごとの数値を読み、out/ の CSV を作る。

実行：python -I -X utf8 parse.py   （要るもの：openpyxl、PyMuPDF）
入力は dl/ の4ファイル（URL は sources.md）。資料の合計と合わなければ止める。
志願状況の PDF は 3〜8ページ（学校別の表）だけを読む。
"""
import csv
import re
import sys
from pathlib import Path

import fitz
import openpyxl

HERE = Path(__file__).resolve().parent
DL, OUT = HERE / "dl", HERE / "out"
MASTER = HERE.parents[1] / "UDC" / "analysis" / "dataset" / "national-school-master" / "school_master.csv"
F_FULL = DL / "9._______________________.xlsx"
F_PART = DL / "1761795521.xlsx"
F_CORR = DL / "1761795553.xlsx"
F_ADM = DL / "1770615354.pdf"


def full_name(s):
    return f"長崎県立{s}高等学校"


def squash(s):
    return re.sub(r"\s", "", "" if s is None else str(s))


def num(v):
    s = squash(v).replace(",", "").translate(str.maketrans("０１２３４５６７８９", "0123456789"))
    return int(s) if s.isdigit() else None


def check(label, want, got):
    if want != got:
        sys.exit(f"合計が合わない {label}：資料 {want}・読み取り {got}")
    print(f"一致 {label}：{got}")


def school_blocks(ws, first, last):
    """学校名（B列）がある行を学校の行として返す。複数学科の学校はその行が「計」"""
    for r in range(first, last + 1):
        name = squash(ws.cell(r, 2).value)
        if name:
            yield r, name


def total_row(ws, label="県立計", nth=0):
    hits = [r for r in range(1, ws.max_row + 1) if squash(ws.cell(r, 2).value) == label]
    return hits[nth]


def read_school_list():
    rows, extra = {}, {}

    def add(school, course, students, teachers, classes, grades):
        key = (full_name(school), course)
        r = rows.setdefault(key, {"school_name": key[0], "course": course, "students": 0, "male": "",
                                  "female": "", "teachers": teachers, "classes": classes})
        r["students"] += students
        g = extra.setdefault(key, [0, 0, 0, 0])
        for i, v in enumerate(grades):
            g[i] += v

    # 全日制
    wb = openpyxl.load_workbook(F_FULL, data_only=True)
    ws, wt = wb["学級数・生徒数"], wb["教職員数"]
    t = total_row(ws)
    tt = total_row(wt)
    teiji_head = total_row(wt, nth=1)  # 同じシートの下に定時制の表がある
    teachers = {n: num(wt.cell(r, 4).value) for r, n in school_blocks(wt, tt + 1, teiji_head - 1)
                if num(wt.cell(r, 4).value) is not None}
    for r, n in school_blocks(ws, t + 1, ws.max_row):
        add(n, "全日制", num(ws.cell(r, 9).value), teachers[n], num(ws.cell(r, 5).value),
            [num(ws.cell(r, c).value) for c in (10, 11, 12)])
    full = [v for v in rows.values()]
    check("全日制 校数・学級・生徒・本務教員",
          (num(ws.cell(t, 3).value), num(ws.cell(t, 5).value), num(ws.cell(t, 9).value), num(wt.cell(tt, 4).value)),
          (len(full), sum(v["classes"] for v in full), sum(v["students"] for v in full),
           sum(v["teachers"] for v in full)))

    # 定時制（昼・夜の行は学校ごとに足す。学級数も足す）
    wb = openpyxl.load_workbook(F_PART, data_only=True)
    ws, wt = wb["学級数・児童数"], wb["教職員数"]
    t, tt = total_row(ws), total_row(wt)
    teachers, classes = {}, {}
    for r, n in school_blocks(wt, tt + 1, wt.max_row):
        s = re.sub(r"\((昼|夜)\)", "", n)
        teachers[s] = teachers.get(s, 0) + num(wt.cell(r, 4).value)
    blocks = list(school_blocks(ws, t + 1, ws.max_row))
    for r, n in blocks:
        s = re.sub(r"\((昼|夜)\)", "", n)
        classes[s] = classes.get(s, 0) + num(ws.cell(r, 5).value)
    for r, n in blocks:
        s = re.sub(r"\((昼|夜)\)", "", n)
        add(s, "定時制", num(ws.cell(r, 10).value), teachers[s], classes[s],
            [num(ws.cell(r, c).value) for c in (11, 12, 13, 14)])
        rows[(full_name(s), "定時制")]["classes"] = classes[s]
    part = [v for v in rows.values() if v["course"] == "定時制"]
    check("定時制 校数・学級・生徒・本務教員",
          (num(ws.cell(t, 3).value), num(ws.cell(t, 5).value), num(ws.cell(t, 10).value), num(wt.cell(tt, 4).value)),
          (len(part), sum(v["classes"] for v in part), sum(v["students"] for v in part),
           sum(v["teachers"] for v in part)))

    # 通信制（学級数の欄は無い）
    ws = openpyxl.load_workbook(F_CORR, data_only=True).worksheets[0]
    t = total_row(ws)
    for r, n in school_blocks(ws, t + 1, ws.max_row):
        add(n, "通信制", num(ws.cell(r, 4).value), num(ws.cell(r, 9).value), "",
            [num(ws.cell(r, c).value) for c in (5, 6, 7, 8)])
    corr = [v for v in rows.values() if v["course"] == "通信制"]
    check("通信制 校数・生徒・本務教員",
          (num(ws.cell(t, 3).value), num(ws.cell(t, 4).value), num(ws.cell(t, 9).value)),
          (len(corr), sum(v["students"] for v in corr), sum(v["teachers"] for v in corr)))

    extra_rows = []
    for (s, c), g in extra.items():
        check_sum = sum(g)
        if check_sum != rows[(s, c)]["students"]:
            sys.exit(f"学年の合計が生徒数と合わない：{s} {c}")
        extra_rows.append({"school_name": s, "course": c, "grade1": g[0], "grade2": g[1], "grade3": g[2],
                           "grade4": "" if c == "全日制" else g[3]})
    return list(rows.values()), extra_rows


def read_admissions():
    doc = fitz.open(F_ADM)
    out, school, subtotals = [], "", []
    # ページ番号（0始まり）ごとの、募集定員・一般（Ⅰ期）定員・志願者数の列
    pages = {2: (2, 4, 5), 3: (2, 4, 5), 4: (2, 4, 5), 5: (2, 4, 5), 6: (2, 3, 4), 7: (2, 3, 4)}
    shifted = {2, 6, 7}  # 表の左に空の列が1つあるページ
    for pi, cols in pages.items():
        kind = {6: "昼間部", 7: "夜間部"}.get(pi, "")
        for table in doc[pi].find_tables().tables:
            for row in table.extract():
                if pi in shifted:
                    row = row[1:]
                head, dept = squash(row[0]), squash(row[1])
                if head.startswith("計"):
                    part = [o for o in out if o["school_name"] == full_name(school)
                            and o["_kind"] == kind]
                    if part and school != "市立長崎商業":
                        subtotals.append((school, sum(o["applicants"] for o in part)))
                        # 小計の行の志願者数（結合セルで列がずれるので、値が含まれるかで確かめる）
                        if sum(o["applicants"] for o in part) not in [num(c) for c in row]:
                            sys.exit(f"学校の小計と合わない：{school} {row}")
                    continue
                if head.endswith("計") or not dept or dept == "学科名":  # 県立計・市立計・総計の行は読まない
                    continue
                cap, rec, app = (num(row[i]) for i in cols)
                if cap is None or app is None:
                    continue
                if head:
                    school = re.sub(r"定(昼|夜)?$", "", head)
                if school.startswith("市立"):
                    continue
                course = "定時制" if kind else "全日制"
                out.append({"school_name": full_name(school), "course": course,
                            "department_or_course": f"{dept}（{kind}）" if kind else dept,
                            "capacity": cap, "recruit": rec, "applicants": app, "_kind": kind})
    doc.close()
    # 資料の「県立計」（定員・一般定員・志願者）
    for label, kind, want in (("全日制", "", (8520, 7084, 5596)), ("定時制昼間部", "昼間部", (80, 80, 57)),
                              ("定時制夜間部Ⅰ期", "夜間部", (480, 336, 133))):
        p = [o for o in out if o["_kind"] == kind]
        check(f"入試 {label} 定員・一般定員・志願者", want,
              tuple(sum(o[k] for o in p) for k in ("capacity", "recruit", "applicants")))
    print(f"学校の小計（志願者数）{len(subtotals)}件も一致")
    for o in out:
        del o["_kind"]
    return out


def write(name, rows):
    OUT.mkdir(exist_ok=True)
    with open(OUT / name, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    school_list, extra = read_school_list()
    admissions = read_admissions()
    with open(MASTER, encoding="utf-8-sig", newline="") as f:
        master = {r["school_name"] for r in csv.DictReader(f)
                  if r["prefecture_code"] == "42" and r["establishment_type"] == "公立"
                  and r["school_type"] == "高等学校" and r["school_name"].startswith("長崎県立")}
    for label, rows in (("school_list", school_list), ("admissions", admissions)):
        names = {r["school_name"] for r in rows}
        print(f"{label}：{len(names)}校・{len(rows)}行／台帳{len(master)}校と一致{len(names & master)}校"
              f"／台帳に無い {sorted(names - master)}／資料に無い {sorted(master - names)}")
    write("school_list.csv", school_list)
    write("admissions.csv", admissions)
    write("extra.csv", extra)


if __name__ == "__main__":
    main()
