"""大阪府立高校の学校別の在籍者数と入試の数値を dl/ の公表資料から作る。

使い方: python -I -X utf8 parse.py  （PyMuPDF と openpyxl が必要）
"""
import csv
import re
import unicodedata
import warnings
from collections import defaultdict
from pathlib import Path

import fitz
import openpyxl

warnings.filterwarnings("ignore")

BASE = Path(__file__).resolve().parent
DL, OUT = BASE / "dl", BASE / "out"
MASTER = BASE.parents[1] / "UDC/analysis/dataset/national-school-master/school_master.csv"
NOSE = "大阪府立豊中高等学校能勢分校"


def nospace(v):
    # 資料の「塚」などは互換漢字のことがあるので NFKC でそろえる（台帳の表記と一致させる）
    if v is None:
        return ""
    s = re.sub(r"\s", "", str(v))
    return "".join(unicodedata.normalize("NFKC", c) if "\uf900" <= c <= "\ufaff" else c for c in s)


def full_name(short):
    """資料の学校名（「府立」を除いた形）を台帳の形にする。"""
    if short in ("豊中能勢分校", "豊中高等学校能勢分校", "豊中高校能勢分校"):
        return NOSE
    return "大阪府立" + short + "高等学校"


def num(v):
    """「240 <1> (2)」のような欄は先頭の数だけを読む。"""
    m = re.match(r"\s*([\d,]+)", str(v if v is not None else ""))
    return int(m.group(1).replace(",", "")) if m else None


# ---------------------------------------------------------------- 在籍者数
def read_students():
    wb = openpyxl.load_workbook(DL / "r08_zaiseki_2.xlsx", data_only=True)
    acc = defaultdict(lambda: [0, 0, 0])
    checks = []
    for sheet, years in (("全日制学科別", 3), ("定時制学科別", 4)):
        course = "全日制" if years == 3 else "定時制"
        sums = [0, 0, 0]
        for row in wb[sheet].iter_rows(values_only=True):
            cells = [nospace(v) for v in row]
            if "通信制の課程" in cells:
                course = "通信制"
            hit = next((i for i, v in enumerate(cells[:3])
                        if v.startswith(("府立", "大阪府教育センター"))), None)
            start = 0 if years == 4 else 1
            tot = start + 2 + years * 3
            vals = [v if isinstance(v, int) else 0 for v in row[tot:tot + 3]]
            label = next((c for c in cells[:4] if c in ("府立計", "合計") and c != ""), None)
            is_total = label is not None and (hit is None or cells[hit] == "府立計")
            if hit is not None and not is_total and cells[hit + 1] != "合計":
                sums = [a + b for a, b in zip(sums, vals)]
                if cells[hit].startswith("府立") and cells[hit].endswith(("高等学校", "分校")):
                    key = ("大阪" + cells[hit], course)
                    acc[key] = [a + b for a, b in zip(acc[key], vals)]
            # 資料の「府立計」「合計」の行（学科ごとの集計表の最後）と比べる
            if is_total:
                checks.append((sheet, course, tuple(sums), tuple(vals)))
                sums = [0, 0, 0]
    return acc, checks


# ---------------------------------------------------------------- 募集人員（定員）
def read_capacity():
    wb = openpyxl.load_workbook(DL / "r8_bosyujinin_kakutei.xlsx", data_only=True)
    cap = defaultdict(list)  # (学校名, 課程) -> [(学科の表記, 人数)]
    for title in ("－１－", "－２－", "－３－", "－４－", "－５－", "－６－"):
        rows = [list(r) for r in wb[title].iter_rows(values_only=True)]
        course_at, course = [], "定時制" if title == "－６－" else "全日制"
        for r in rows:
            joined = "".join(nospace(v) for v in r)
            if "通信制の課程" in joined:
                course = "通信制"
            elif "昼夜間単位制" in joined and "〔" in joined:
                course = "定時制"
            elif "多部制単位制" in joined and title == "－５－" and joined.startswith("２"):
                course = "定時制"
            course_at.append(course)
        for hr, row in enumerate(rows):
            for c, v in enumerate(row):
                if nospace(v) != "高等学校名":
                    continue
                cc = next((i for i in range(c + 1, len(row)) if "募集" in nospace(row[i])), None)
                if cc is None or (hr and "自立支援" in nospace(rows[hr - 1][c])):
                    continue
                school = None
                for r in range(hr + 1, len(rows)):
                    name = nospace(rows[r][c])
                    if name == "高等学校名":
                        break
                    name = name.lstrip("＊")
                    if name == "府立":  # 学校名が次の行にある
                        school = "府立" + nospace(rows[r + 1][c])
                    elif name.startswith("府立"):
                        school = name
                    elif name and not (school and name in school):
                        school = None
                    if not school or school == "府立":
                        continue
                    label = "".join(nospace(x) for x in rows[r][c + 1:cc]
                                    if isinstance(x, str))
                    val = rows[r][cc]
                    if not isinstance(val, int) or label.endswith("計"):
                        continue
                    key = (full_name(school[2:]), course_at[r])
                    if (label, val) not in cap[key]:
                        cap[key].append((label, val))
    return cap


def capacity_of(cap, school, course, dept):
    items = cap.get((school, course), [])
    d = re.sub(r"（.*?）", "", dept)
    if "大学進学" in d:
        hit = [v for lab, v in items if "大学進学" in lab]
    elif dept.startswith("普通（"):
        part = dept[3:-1]
        hit = [v for lab, v in items if part in lab]
    elif d.startswith(("機械・電気", "機械工学・電気情報")):
        hit = [v for lab, v in items if "大学進学" not in lab]
    elif d in ("普通", "普通科", "文理探究"):
        hit = [v for lab, v in items if lab in ("", "普通")]
    else:
        parts = d.split("・")
        hit = [v for lab, v in items if re.sub(r"科$", "", lab) in parts]
    return sum(hit) if hit else None


# ---------------------------------------------------------------- 入試
# (ページ, 表の番号, 課程)。本来の選抜の表だけを読む（追検査・二次・帰国・日本語指導は読まない）
PAGES = [
    (16, None, "全日制"), (17, (0, 1), "全日制"), (17, (3, 4), "定時制"),
    (20, None, "全日制"), (21, None, "全日制"), (22, None, "全日制"),
    (23, None, "全日制"), (24, None, "全日制"), (25, (0, 1), "全日制"),
    (35, (0, 1, 2), "定時制"), (35, (3,), "通信制"),
]


def read_admissions():
    doc = fitz.open(DL / "r08nyugakujokyogaiyo.pdf")
    recs = []
    for page, wanted, course in PAGES:
        for k, table in enumerate(doc[page - 1].find_tables().tables):
            if wanted is not None and k not in wanted:
                continue
            rows = table.extract()
            head = [[nospace(x) for x in r] for r in rows[:3]]
            a_col = next((i for i, x in enumerate(head[0]) if x == "募集人員（A）"), None)
            c_col = next((i for i, x in enumerate(head[2] if len(head) > 2 else [])
                          if x == "志願者数（C）"), None)
            if a_col is None or c_col is None:
                continue
            school = None
            for r in rows[3:]:
                c0 = nospace(r[0])
                if c0.startswith("府立"):
                    school = full_name(c0[2:])
                elif c0:
                    school = None
                dept = nospace(r[1])
                if school and dept and num(r[a_col]) is not None and num(r[c_col]) is not None:
                    recs.append([school, course, dept, num(r[a_col]), num(r[c_col])])
    # 能勢分校は表の形が違う（地域選抜と府内全域選抜の 2 行。募集人員は共通）
    for table in doc[18 - 1].find_tables().tables:
        rows = table.extract()
        if any("能勢・豊能" in nospace(x) for r in rows for x in r):
            a = next(num(r[3] if len(r) > 3 and num(r[3]) else r[2]) for r in rows
                     if "能勢・豊能" in "".join(nospace(x) for x in r))
            apps = 0
            for r in rows:
                cells = [nospace(x) for x in r]
                i = next((i for i, x in enumerate(cells) if x.startswith("総合学（")), None)
                if i is not None:
                    vals = [num(x) for x in r[i + 1:] if num(x) is not None]
                    # 先頭の行には募集人員があり、2行目には無い
                    apps += vals[1] if "能勢・豊能" in cells[i] else vals[0]
            recs.append([NOSE, "全日制", "総合学", a, apps])
            break
    return recs


def kekka_totals():
    """入学者選抜の結果（学校別）の令和8年度の志願者数。突き合わせ用。"""
    wb = openpyxl.load_workbook(DL / "r08_kekka.xlsx", data_only=True)
    out = defaultdict(int)
    for ws in wb:
        school = None
        for r in ws.iter_rows(values_only=True):
            a = nospace(r[0])
            if a:
                school = a
            if not school or not isinstance(r[2], int):
                continue
            v = r[3]
            if isinstance(v, int):
                short = school.replace("豊中高校能勢分校", "豊中能勢分校")
                out[full_name(short)] += v
    return out


def write(name, header, rows):
    with open(OUT / name, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def main():
    OUT.mkdir(exist_ok=True)
    with open(MASTER, encoding="utf-8-sig") as f:
        master = [r["school_name"] for r in csv.DictReader(f)
                  if r["prefecture_code"].zfill(2) == "27" and r["school_type"] == "高等学校"
                  and r["establishment_type"] == "公立" and r["school_name"].startswith("大阪府立")]
    order = {n: i for i, n in enumerate(master)}
    corder = {"全日制": 0, "定時制": 1, "通信制": 2}
    key = lambda r: (order.get(r[0], 999), r[0], corder[r[1]])

    students, checks = read_students()
    rows = [[s, c, v[2], v[0], v[1], "", ""] for (s, c), v in students.items()]
    rows.sort(key=key)
    write("school_list.csv",
          ["school_name", "course", "students", "male", "female", "teachers", "classes"], rows)

    cap = read_capacity()
    adm = []
    for school, course, dept, recruit, apps in read_admissions():
        capacity = capacity_of(cap, school, course, dept)
        adm.append([school, course, dept, "" if capacity is None else capacity, recruit, apps])
    adm.sort(key=key)
    write("admissions.csv",
          ["school_name", "course", "department_or_course", "capacity", "recruit", "applicants"], adm)

    print("台帳", len(master), "／school_list 行", len(rows), "校", len({r[0] for r in rows}))
    print("台帳にだけ:", [n for n in master if n not in {r[0] for r in rows}])
    print("資料にだけ:", sorted({r[0] for r in rows} - set(master)))
    print("男女の和≠計:", [r for r in rows if r[3] + r[4] != r[2]])
    print("在籍の照合（読んだ和, 資料の計）:", checks)
    for c in corder:
        t = [sum(r[i] for r in rows if r[1] == c) for i in (3, 4, 2)]
        a = [r for r in adm if r[1] == c]
        print(c, "在籍(男,女,計)", t, "／入試 行", len(a), "定員", sum(r[3] or 0 for r in a),
              "募集", sum(r[4] for r in a), "志願", sum(r[5] for r in a))
    print("admissions 行", len(adm), "校", len({r[0] for r in adm}))
    print("定員が空:", [(r[0], r[1], r[2]) for r in adm if r[3] == ""])
    print("定員<募集:", [r for r in adm if r[3] != "" and r[3] < r[4]])
    print("定員≠募集:", [(r[0][4:-4], r[2], r[3], r[4]) for r in adm if r[3] != r[4]])
    print("在籍にあるが入試に無い:", sorted({(r[0][4:], r[1]) for r in rows}
                                  - {(r[0][4:], r[1]) for r in adm}))
    print("入試にあるが在籍に無い:", sorted({(r[0], r[1]) for r in adm} - {(r[0], r[1]) for r in rows}))
    k = kekka_totals()
    mine = defaultdict(int)
    for r in adm:
        if r[0] in k and (r[1] == "全日制" or r[0].endswith(("わかば高等学校", "中央高等学校"))):
            mine[r[0]] += r[5]
    bad = [(n, mine.get(n), v) for n, v in k.items() if n in order and mine.get(n) != v]
    print("結果一覧との学校別志願者の照合:", sum(1 for n in k if n in order), "校, 不一致", bad)


if __name__ == "__main__":
    main()
