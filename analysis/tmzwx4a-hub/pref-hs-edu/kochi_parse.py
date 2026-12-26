"""高知県教育委員会の PDF（dl/）から out/ の CSV を作り直す。

実行：python -I -X utf8 parse.py   （要 PyMuPDF）
読み取った値が資料の合計と合わないときは止まる。列の位置は令和8年度の版に合わせてある。
"""
import csv
import os
import re
import unicodedata

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")


def check(label, got, want):
    if got != want:
        raise SystemExit(f"合計が合わない {label}: 読み取り {got} / 資料 {want}")
    print(f"一致 {label}: {got}")


def lines(pdf, page):
    """ページの語を行にまとめる（縦の中心が 3pt 以内なら同じ行）"""
    with fitz.open(os.path.join(DL, pdf)) as d:
        ws = sorted(((w[1] + w[3]) / 2, w[0], w[4]) for w in d[page].get_text("words"))
    out = []
    for y, x, t in ws:
        if out and y - out[-1][0] <= 3:
            out[-1][0] = y
            out[-1][1].append((x, t))
        else:
            out.append([y, [(x, t)]])
    return [(y, sorted(ws)) for y, ws in out]


def cell(ws, a, b):
    return "".join(t for x, t in ws if a <= x < b)


def num(s):
    return int(s) if s.isdigit() else None


def clean(s):
    return re.sub(r"\s", "", unicodedata.normalize("NFKC", s))


def full(name):
    name = clean(name)
    fix = {"吾北": "高知追手前高等学校吾北分校", "吾北分校": "高知追手前高等学校吾北分校",
           "西土佐": "中村高等学校西土佐分校", "西土佐分校": "中村高等学校西土佐分校",
           "伊野商": "伊野商業高等学校"}
    return "高知県立" + fix.get(name, name + "高等学校")


# ---------------- 生徒数 ----------------
def student_table(ls, y0, y1, name_x, total_x, cols):
    """総計の欄に数がある行で学校を区切る。cols は学年などの列の範囲、最後が合計の列"""
    rows, names, grades = [], [], []
    for y, ws in ls:
        if not y0 < y < y1:
            continue
        vals = [num(cell(ws, a, b)) or 0 for a, b in cols]
        name = cell([(x, t) for x, t in ws if not t.isdigit()], *name_x)
        if name:
            names.append(name)
        if vals[-1]:
            if sum(vals[:-1]) != vals[-1]:
                check(f"行の内訳 y={y:.0f}", sum(vals[:-1]), vals[-1])
            grades.append(vals)
        total = num(cell(ws, *total_x))
        if total is not None:
            check_sum = sum(g[-1] for g in grades)
            if check_sum != total:
                check(f"学校の総計 {names}", check_sum, total)
            rows.append((full("".join(names)), total, grades))
            names, grades = [], []
    return rows


def school_list():
    ls = lines("r8_kenritsu-seitosuu.pdf", 0)
    zen = student_table(ls, 80, 624, (60, 116), (272, 300),
                        [(170, 192), (192, 212), (212, 232), (250, 270)])
    senko = student_table(ls, 80, 104, (315, 370), (534, 552),
                          [(430, 440), (450, 462), (505, 525)])
    tei = student_table(ls, 137, 275, (315, 370), (526, 545),
                        [(430, 445), (450, 465), (470, 485), (492, 505), (508, 525)])
    tsu = student_table(ls, 314, 332, (315, 370), (505, 525),
                        [(428, 446), (450, 465), (475, 487), (488, 505)])
    check("全日制の総計", sum(r[1] for r in zen), 9469)
    for i, want in enumerate((3254, 3063, 3152)):
        check(f"全日制 {i + 1}年の計", sum(g[i] for r in zen for g in r[2]), want)
    check("定時制の総計", sum(r[1] for r in tei), 478)
    check("通信制の総計", sum(r[1] for r in tsu), 427)
    check("全定通の計", sum(r[1] for r in zen + tei + tsu), 10374)
    rows = [{"school_name": n, "course": c, "students": s, "male": "", "female": "", "teachers": "", "classes": ""}
            for c, t in (("全日制", zen), ("定時制", tei), ("通信制", tsu)) for n, s, _ in t]
    extra = [{"school_name": n, "course": c, "item": f"{i + 1}年生徒数", "department_or_course": "", "value": sum(g[i] for g in gr)}
             for c, t, k in (("全日制", zen, 3), ("定時制", tei, 4)) for n, _, gr in t for i in range(k)]
    extra += [{"school_name": n, "course": "専攻科", "item": "専攻科生徒数", "department_or_course": "", "value": s}
              for n, s, _ in senko]
    return rows, extra


# ---------------- 入試 ----------------
def rec(school, course, dept, cap, recruit, app):
    return {"school_name": full(school), "course": course, "department_or_course": clean(dept),
            "capacity": cap, "recruit": "" if recruit is None else recruit, "applicants": app}


def a_day():
    """A日程等（志願先変更後）。学校計の欄がある行で学校を区切る"""
    out, block, name, renkei = [], [], "", []
    for page in (0, 1):
        for y, ws in lines("r8_A_henkougo0205.pdf", page):
            if page == 0 and not 100 < y < 694 or page == 1 and not 80 < y < 268:
                continue
            school = clean(cell(ws, 0, 150))
            dept = cell(ws, 150, 300)
            if school.startswith("吾北") or school.startswith("西土佐"):  # 校名と学科名が同じ欄
                k = 2 if school.startswith("吾北") else 3
                school, dept = school[:k], school[k:]
            if "市立" in school or school == "高知商業" or page == 1 and y > 241:
                continue
            if "[" in cell(ws, 300, 362) or "ＤＰ" in dept:  # 内数の行
                continue
            cap, app = num(cell(ws, 300, 333)), num(cell(ws, 363, 390))
            if cap is None or app is None:
                continue
            name += school
            block.append((dept, cap, num(cell(ws, 333, 362)), app))
            total = num(cell(ws, 415, 434))
            if total is not None:
                if sum(b[3] for b in block) != total:
                    check(f"A日程 学校計 {name}", sum(b[3] for b in block), total)
                out += [rec(name, "全日制", *b) for b in block]
                block, name = [], ""
    if block:
        raise SystemExit(f"学校計で区切れない行が残った: {name} {block}")
    check("全日制 県立の入学定員", sum(r["capacity"] for r in out), 4515)
    # 若干名（高知国際グローバル）は募集定員の計に数として入らない
    check("全日制 県立の募集定員", sum(r["recruit"] or 0 for r in out), 4092)
    check("全日制 県立の第1志望者数", sum(r["applicants"] for r in out), 2837)

    day = []
    for y, ws in lines("r8_A_henkougo0205.pdf", 1):
        school = clean(cell(ws, 0, 150))
        if school in ("中芸", "高知北"):
            day.append(rec(school, "定時制", cell(ws, 150, 300), num(cell(ws, 300, 333)),
                           num(cell(ws, 333, 362)), num(cell(ws, 363, 390))))
    check("多部制(昼) 第1志望者数", sum(r["applicants"] for r in day), 61)

    # 連携型中高一貫の特別選抜（extra 用）
    school = ""
    for y, ws in lines("r8_A_henkougo0205.pdf", 1):
        if not 500 < y < 552 or "合" in cell(ws, 0, 150):
            continue
        dept, app = cell(ws, 150, 300), num(cell(ws, 363, 390))
        if app is None:
            continue
        school = clean(cell(ws, 0, 150)) or school
        renkei.append({"school_name": full(school), "course": "全日制", "item": "連携型特別選抜の第1志望者数",
                       "department_or_course": clean(dept), "value": app})
    check("連携型特別選抜の第1志望者数", sum(r["value"] for r in renkei), 41)
    return out, day, renkei


def b_day_part_time():
    """定時制と多部制(夜)は B日程等（志願先変更後）"""
    night, part, block, school = [], [], [], ""
    for y, ws in lines("r8_B_henkougo.pdf", 1):
        if not 395 < y < 700:
            continue
        if not cell(ws, 248, 265).isdigit() or "計" in cell(ws, 100, 170):
            continue
        dept = cell(ws, 120, 200)
        cap, recruit, app = num(cell(ws, 248, 265)), num(cell(ws, 365, 383)), num(cell(ws, 415, 430))
        if y < 450:  # 多部制。昼の行は A日程を使うので夜だけ
            if "夜" in dept:
                night.append(("中芸" if not night else "高知北", dept, cap, recruit, app))
            continue
        # 定時制。全日制と同じく、学校計の欄がある行で学校を区切る
        school += clean(cell(ws, 0, 120))
        block.append((dept, cap, recruit, app))
        total = num(cell(ws, 455, 470))
        if total is not None:
            if sum(b[3] for b in block) != total:
                check(f"定時制 学校計 {school}", sum(b[3] for b in block), total)
            if school != "高知商業":
                part += [(school, *b) for b in block]
            block, school = [], ""
    if block:
        raise SystemExit(f"学校計で区切れない行が残った: {school} {block}")
    check("定時制 県立の入学定員", sum(p[2] for p in part), 520)
    check("定時制 県立のB日程定員", sum(p[3] for p in part), 520)
    check("定時制 県立の第1志望者数", sum(p[4] for p in part), 42)
    check("多部制(夜) 第1志望者数（資料の計21=昼B日程7+夜）", sum(n[4] for n in night), 21 - 7)
    return [rec(s, "定時制", d, c, r, a) for s, d, c, r, a in night + part]


def write(name, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    os.makedirs(OUT, exist_ok=True)
    students, extra = school_list()
    zen, day, renkei = a_day()
    adm = zen + day + b_day_part_time()
    with open(MASTER, encoding="utf-8-sig") as f:
        master = {r["school_name"] for r in csv.DictReader(f)
                  if r["school_name"].startswith("高知県立") and r["school_type"] == "高等学校"
                  and r["establishment_type"] == "公立"}
    for label, rows in (("school_list", students), ("admissions", adm)):
        names = {r["school_name"] for r in rows}
        print(f"{label}: {len(rows)}行 {len(names)}校 / 台帳{len(master)}校、一致{len(names & master)}校",
              "資料だけ:", sorted(names - master), "台帳だけ:", sorted(master - names))
    order = {"全日制": 0, "定時制": 1, "通信制": 2}
    write("school_list.csv", sorted(students, key=lambda r: order[r["course"]]))
    write("admissions.csv", adm)
    write("extra.csv", extra + renkei)


if __name__ == "__main__":
    main()
