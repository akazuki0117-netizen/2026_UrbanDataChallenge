"""香川県の公表資料（dl/）から県立高校の数値を読み取り、out/ の CSV を作り直す。

実行： python -I -X utf8 parse.py
要るもの：Python 3、openpyxl、PyMuPDF
読む資料：
- dl/r8-26-35.xlsx     令和8年度学校一覧（高等学校）
- dl/syutugan8-3-2.pdf 令和8年度一般選抜 出願者数（志願変更締切後）
校長名・電話番号などは読み取らない。合計が資料の値と合わなければ止める。
"""
import collections
import csv
import io
import os
import re
import sys

import fitz
import openpyxl
from openpyxl.utils import column_index_from_string as ci

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(HERE, "dl")
OUT = os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")


def check(label, got, want):
    if got != want:
        sys.exit(f"合わない：{label} 資料 {want}・読み取り {got}")
    print(f"一致：{label} {want}")


def school_list():
    wb = openpyxl.load_workbook(os.path.join(DL, "r8-26-35.xlsx"), data_only=True)
    ws = wb["高校(学校別)"]

    def v(r, col):
        return ws.cell(r, ci(col)).value or 0

    rows, r = [], 6
    if ws["A6"].value != "県":
        sys.exit("学校一覧の形が変わった")
    while ws.cell(r, 2).value != "計":
        name = f"香川県立{ws.cell(r, 2).value.strip()}"
        # 全日制は専攻科（R・S列）を含める
        full = (v(r, "J") + v(r, "R"), v(r, "K") + v(r, "S"), v(r, "I") + v(r, "R") + v(r, "S"),
                v(r, "X") + v(r, "Y"), v(r, "G"))
        part = (v(r, "M"), v(r, "N"), v(r, "L"), v(r, "Z") + v(r, "AA"), v(r, "H"))
        corr = (v(r, "P"), v(r, "Q"), v(r, "O"), v(r, "AB") + v(r, "AC"), "")
        for course, (m, f, t, teachers, classes) in (("全日制", full), ("定時制", part), ("通信制", corr)):
            if not t:
                continue
            if m + f != t:
                sys.exit(f"男女の和が合わない：{name} {course}")
            rows.append({"school_name": name, "course": course, "students": t, "male": m, "female": f,
                         "teachers": teachers, "classes": classes})
        if sum(x["teachers"] for x in rows if x["school_name"] == name) != v(r, "W"):
            sys.exit(f"教員数の課程の和が学校計と合わない：{name}")
        r += 1
    total = r  # 県立の「計」の行
    check("県立の生徒数（全日制本科・定時制・通信制・専攻科・総計）",
          (sum(x["students"] for x in rows if x["course"] == "全日制") - v(total, "R") - v(total, "S"),
           sum(x["students"] for x in rows if x["course"] == "定時制"),
           sum(x["students"] for x in rows if x["course"] == "通信制"),
           sum(v(i, "R") + v(i, "S") for i in range(6, total)),
           sum(x["students"] for x in rows)),
          (v(total, "I"), v(total, "L"), v(total, "O"), v(total, "R") + v(total, "S"), v(total, "T")))
    check("県立の男子・女子", (sum(x["male"] for x in rows), sum(x["female"] for x in rows)),
          (v(total, "U"), v(total, "V")))
    check("県立の本務教員数", sum(x["teachers"] for x in rows), v(total, "W"))
    check("県立の学級数（全日制・定時制）",
          tuple(sum(x["classes"] for x in rows if x["course"] == c) for c in ("全日制", "定時制")),
          (v(total, "G"), v(total, "H")))

    # 学科別の表の学校計（男女計）と突き合わせる
    ws2 = wb["高校(学科別)"]
    sums, school = collections.defaultdict(lambda: [0, 0, 0, 0]), None
    for row in ws2.iter_rows(min_row=6):
        a = row[0].value
        if a and a.strip():
            school = a.strip()
        if school == "県立":
            break
        dept = row[1].value
        # 学科が複数ある学校は学校の「計」の行、1つの学校は学校名の行を使う
        vals = [row[ci(c) - 1].value or 0 for c in ("M", "AB", "AE", "AH")]
        key = sums[school]
        if dept == "計":
            key[:] = vals
        elif a and a.strip():
            key[:] = vals
    for name in {x["school_name"] for x in rows}:
        short = name[len("香川県立"):-len("高等学校")]
        got = tuple(sum(x["students"] for x in rows if x["school_name"] == name and x["course"] == c)
                    for c in ("全日制", "定時制", "通信制"))
        m, ab, ae, ah = sums[short]
        if got != (m + ah, ab, ae):
            sys.exit(f"学科別の表と合わない：{name} {got} {(m + ah, ab, ae)}")
    print("一致：学校ごとの生徒数（学校別の表と学科別の表） 29校")
    return rows


def lines_of(page):
    ws = sorted(page.get_text("words"), key=lambda w: (w[1] + w[3]) / 2)
    out = []
    for w in ws:
        c = (w[1] + w[3]) / 2
        if out and c - out[-1][0] <= 3:
            out[-1][1].append(w)
        else:
            out.append([c, [w]])
    return [(c, sorted(l, key=lambda w: w[0])) for c, l in out]


def pick(ws, a, b):
    return "".join(w[4] for w in ws if a <= w[0] < b).replace("\u3000", "")


def num(s):
    s = s.replace(",", "")
    return int(s) if s.isdigit() else None


def admissions():
    doc = fitz.open(os.path.join(DL, "syutugan8-3-2.pdf"))
    rows, totals = [], {}
    sections = []  # (課程, 行)
    sections += [("全日制", l) for _, l in lines_of(doc[0])]
    part = False
    for _, l in lines_of(doc[1]):  # 2ページ目は全国募集の表（使わない）と定時制の表
        text = "".join(w[4] for w in l)
        if "定時制課程小学科別" in text:
            part = True
        if part:
            sections.append(("定時制", l))

    school = dept = ""
    for course, l in sections:
        joined = "".join(w[4] for w in l).replace("\u3000", "")
        if course == "全日制":
            cap, rec, app = (250, 270), (340, 372), (378, 405)
            paren = pick(l, 290, 307).lstrip("□")
        else:
            cap, rec, app = (255, 280), (345, 372), (382, 405)
            paren = ""
        if "合計" in joined:
            nums = [num(w[4]) for w in l if num(w[4]) is not None]
            totals[course] = (nums[0], nums[2], nums[3]) if course == "全日制" else (nums[0], nums[1], nums[2])
            continue
        c, r, a = num(pick(l, *cap)), num(pick(l, *rec)), num(pick(l, *app))
        if c is None or r is None or a is None:
            continue
        name = pick(l, 55, 105)
        if name:
            school, dept = name, ""
        big = pick(l, 108, 145)
        if big:
            dept = big
        sub = pick(l, 145, 228)
        label = dept if not sub or sub == dept else f"{dept} {sub}"
        if course == "全日制":
            internal = 70 if school == "高松北" else 0  # 併設中学校からの入学予定者
            if c - internal - (num(paren) or 0) != r:
                sys.exit(f"定員−推薦の計算が合わない：{school} {label}")
        rows.append({"school_name": f"香川県立{school}高等学校", "course": course, "department_or_course": label,
                     "capacity": c, "recruit": r, "applicants": a})
    doc.close()

    for course in ("全日制", "定時制"):
        got = tuple(sum(x[k] for x in rows if x["course"] == course) for k in ("capacity", "recruit", "applicants"))
        check(f"入試 {course}（高松第一を含む公立計：定員・一般選抜の枠・出願者）", got, totals[course])
    rows = [x for x in rows if x["school_name"] != "香川県立高松第一高等学校"]  # 高松市立は対象外
    for course in ("全日制", "定時制"):
        print(f"県立のみ {course}：",
              tuple(sum(x[k] for x in rows if x["course"] == course) for k in ("capacity", "recruit", "applicants")))
    check("県立の全日制の入学定員（募集定員の資料の県立計）",
          sum(x["capacity"] for x in rows if x["course"] == "全日制"), 5416)
    return rows


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    sl, ad = school_list(), admissions()
    with io.open(MASTER, encoding="utf-8-sig") as f:
        master = {r["school_name"] for r in csv.DictReader(f)
                  if r["school_name"].startswith("香川県立") and r["school_type"] == "高等学校"
                  and r["establishment_type"] == "公立"}
    for label, rows in (("school_list", sl), ("admissions", ad)):
        names = {r["school_name"] for r in rows}
        print(label, "校数", len(names), "行数", len(rows), "台帳", len(master), "一致", len(names & master),
              "資料のみ", sorted(names - master), "台帳のみ", sorted(master - names))
    write("school_list.csv", sl)
    write("admissions.csv", ad)


if __name__ == "__main__":
    main()
