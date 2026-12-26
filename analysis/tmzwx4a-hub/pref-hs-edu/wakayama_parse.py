"""和歌山県の公表資料（dl/）から、県立高校の生徒数と志願状況の CSV（out/）を作り直す。

実行：python -I -X utf8 parse.py
要るもの：Python 3、openpyxl、PyMuPDF
校長名・電話番号などは読み取らない（学校名・学科名と数値だけ）。合計が合わなければ止める。
"""
import collections
import csv
import os
import re
import sys

import fitz
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない：{label} 資料 {want}・読み取り {got}")
    print(f"一致：{label} {got}")


def full_name(s):
    s = re.sub(r"\s", "", s).replace("（", "(").replace("）", ")")
    m = re.fullmatch(r"\((.+)分校\)", s)
    if m:  # 分校の行は本校の名前が省かれている
        parent = {"美里": "海南", "清水": "有田中央", "中津": "日高", "龍神": "南部"}[m.group(1)]
        return f"和歌山県立{parent}高等学校{m.group(1)}分校"
    return f"和歌山県立{s}高等学校"


def school_list():
    ws = openpyxl.load_workbook(os.path.join(DL, "kotogakko.xlsx"), data_only=True)["公高(全)"]
    six = [("C", "E"), ("G", "I"), ("K", "M"), ("O", "Q"), ("S", "U"), ("W", "Y")]
    blocks = [("全日制", range(4, 10), six), ("定時制", range(13, 16), six[:3]), ("通信制", range(13, 16), six[4:])]
    rows = []
    for course, rng, cols in blocks:
        for r in rng:
            for n, v in cols:
                name, val = ws[f"{n}{r}"].value, ws[f"{v}{r}"].value
                if not name or val is None or str(name).startswith("計"):
                    continue
                rows.append({"school_name": full_name(name), "course": course, "students": int(val),
                             "male": "", "female": "", "teachers": "", "classes": ""})
    totals = {"全日制": ws["Y7"].value, "定時制": ws["Q13"].value, "通信制": ws["Y14"].value}
    for c, want in totals.items():
        check(f"生徒数 {c}（学校数一覧の計）", sum(r["students"] for r in rows if r["course"] == c), want)

    # 教育便覧の学校別の表（30〜32ページ目）と、課程ごとの値の集まりを突き合わせる（市立は除く）
    book = fitz.open(os.path.join(DL, "R8kyoikubinran.pdf"))
    pat = r"\n\d{1,3}\n([\d,]{1,5})\n(?:\(\S+\)\n)?0\d{2,4}-"
    v = [[int(x.replace(",", "")) for x in re.findall(pat, book[i].get_text())] for i in (29, 30, 31)]
    binran = {"全日制": v[0] + v[1], "定時制": v[2][:7], "通信制": v[2][7:11]}
    for c, vals in binran.items():
        check(f"生徒数 {c}の学校別の値（教育便覧との突き合わせ）",
              sorted(r["students"] for r in rows if r["course"] == c), sorted(vals))
    return rows


def school_cells(page, table):
    """学校名の欄を横罫線で区切り、表の行ごとの学校名を返す（名前が欄の中ほどの行に書かれるため）"""
    x0, _, x1, _ = table.rows[0].cells[0]
    mid = (x0 + x1) / 2
    ys = []
    for d in page.get_drawings():
        r = d["rect"]
        if r.height < 2 and r.x0 <= mid <= r.x1:
            ys.append((r.y0 + r.y1) / 2)
        for it in d["items"]:
            if r.height >= 2 and it[0] == "re" and it[1].height < 2 and it[1].x0 <= mid <= it[1].x1:
                ys.append((it[1].y0 + it[1].y1) / 2)
            if r.height >= 2 and it[0] == "l" and abs(it[1].y - it[2].y) < 1 and min(it[1].x, it[2].x) <= mid <= max(it[1].x, it[2].x):
                ys.append(it[1].y)
    ys = sorted(ys)
    words = page.get_text("words")
    names = []
    for row in table.rows:
        cy = (row.bbox[1] + min(c[3] for c in row.cells[1:] if c)) / 2
        top, bottom = max(y for y in ys if y < cy), min(y for y in ys if y > cy)
        ws = sorted((w for w in words if x0 - 1 <= (w[0] + w[2]) / 2 <= x1 and top < (w[1] + w[3]) / 2 < bottom),
                    key=lambda w: (round(w[1]), w[0]))
        names.append(re.sub(r"\s", "", "".join(w[4] for w in ws)))
    return names


def admissions():
    doc = fitz.open(os.path.join(DL, "08honsyutugan.pdf"))
    out = []
    for page, course in ((0, "全日制"), (1, "定時制")):
        totals = None
        table = doc[page].find_tables().tables[0]
        data = table.extract()
        names = school_cells(doc[page], table)
        for i, r in enumerate(data[3:], 3):
            school = "合計" if re.sub(r"\s", "", r[0] or "") == "合計" else names[i]
            dept = re.sub(r"\*\d", "", re.sub(r"\s", "", r[1] or ""))
            if school == "合計":
                totals = [int((r[i] or "0").replace(",", "") or 0) for i in (3, 6, 11, 12)]
                break
            if not school:
                sys.exit(f"学校名が読めない行：{r}")
            name = full_name(school)
            if r[3] is None:  # 定員の欄が上の行と結合されたコースの行は、上の行にまとめる
                a, b = out[-1]["department_or_course"], dept
                head = a.split("（")[0]
                out[-1]["department_or_course"] = f"{head}（{a[len(head) + 1:-1]}・{b[len(head) + 1:-1]}）"
                continue
            d, e = r[11], r[12]
            out.append({"school_name": name, "course": course, "department_or_course": dept,
                        "capacity": int(r[3]), "recruit": int(r[6]) if r[6] else "",
                        "applicants": int(d or 0) + int(e) if e else "", "_d": int(d or 0)})
        rows = [o for o in out if o["course"] == course]
        got = [sum(o["capacity"] for o in rows), sum(o["recruit"] or 0 for o in rows), sum(o["_d"] for o in rows),
               sum(o["applicants"] - o["_d"] for o in rows if o["applicants"] != "")]
        check(f"入試 {course}（定員・入学者枠数・スポーツ推薦・一般）", got, totals)
    for o in out:
        del o["_d"]
    return out


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    sl, ad = school_list(), admissions()
    write("school_list.csv", sl)
    write("admissions.csv", ad)
    for label, rows in (("school_list", sl), ("admissions", ad)):
        c = collections.Counter(r["course"] for r in rows)
        print(label, len(rows), "行", len({r["school_name"] for r in rows}), "校", dict(c))


if __name__ == "__main__":
    main()
