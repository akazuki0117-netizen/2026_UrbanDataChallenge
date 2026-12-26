# dl/ の奈良県の公表資料から out/school_list.csv と out/admissions.csv を作り直す
# 使い方: python -I -X utf8 parse.py   (xlrd と PyMuPDF が必要)
import csv
import re
from pathlib import Path

import fitz
import xlrd

BASE = Path(__file__).resolve().parent
DL, OUT = BASE / "dl", BASE / "out"
MASTER = BASE.parents[1] / "UDC/analysis/dataset/national-school-master/school_master.csv"


def norm(s):
    return re.sub(r"[\s\u3000]", "", str(s or ""))


def num(v):
    s = norm(v).replace(",", "")
    if s in ("", "―"):
        return ""
    return int(float(s))


def full(short):
    n = norm(short)
    return n + "高等学校" if n.startswith("奈良県立") else "奈良県立" + n + "高等学校"


def check(label, got, want):
    print(("一致" if got == want else "不一致"), label, got, want)


ledger = [r["school_name"] for r in csv.DictReader(MASTER.open(encoding="utf-8-sig"))
          if r["prefecture_code"] == "29" and r["school_type"] == "高等学校"
          and r["establishment_type"] == "公立" and r["school_name"].startswith("奈良県立")]

# ---- 学校一覧（学校基本数一覧 速報値） ----
schools = []


def add(name, course, row, cols):
    rec = {"school_name": full(name), "course": course}
    for key, idx in cols.items():
        rec[key] = sum(num(row[i]) or 0 for i in idx) if idx else ""
    schools.append(rec)


def read_stats(file, course, cols, total_label):
    sh = xlrd.open_workbook(DL / file).sheet_by_index(0)
    owner, mine, total = "", [], None
    for i in range(sh.nrows):
        row = sh.row_values(i)
        if norm(row[0]):
            owner = norm(row[0])
        name = norm(row[1])
        if owner == total_label:
            total, owner = row, ""
            continue
        if course == "全日制":
            ok = owner == "県立" or (owner == "公立大学法人立" and name)
        elif course == "定時制":
            # 「県」「立」が2つのセルに分かれ、その下から市町村立になる
            ok = owner in ("県", "立") and name
        else:
            ok = owner == "県立" and name
        if ok and name:
            add(name, course, row, cols)
            mine.append((owner, schools[-1]))
    target = [r for o, r in mine if o != "公立大学法人立"]
    for key, idx in cols.items():
        if idx and total is not None:
            check(f"{course} {total_label} {key}", sum(r[key] for r in target),
                  sum(num(total[i]) or 0 for i in idx))


read_stats("06_r08_koukou_zennichi_soku.xls", "全日制",
           {"students": [6, 7], "male": [8], "female": [9], "teachers": [12], "classes": [2]}, "県立計")
read_stats("07_r08_koukou_teiji_soku.xls", "定時制",
           {"students": [7], "male": [8], "female": [9], "teachers": [12], "classes": [2]}, "県立計")
# 通信制は県立だけの計が無い（公立計＝県立2校）。県立は学級数の記載が無い
read_stats("08_r08_koukou_tsushin_soku.xls", "通信制",
           {"students": [7], "male": [8], "female": [9], "teachers": [12], "classes": []}, "公立計")

for r in schools:
    if r["students"] != r["male"] + r["female"]:
        print("男女の和が合わない", r)


# ---- 入試（一次選抜） ----
def admission_tables(file, value_col):
    """(課程, 学校, 学科, 募集人員, 値) の行と、資料の県立計を返す"""
    rows, totals = [], {}
    doc = fitz.open(DL / file)
    tables = [t.extract() for page in doc for t in page.find_tables().tables]
    for table in tables:
        course = "定時制" if any("成人" in (c or "") for c in table[0]) else "全日制"
        school, base, last = "", "", None
        for r in table:
            if r[0] is not None and norm(r[0]) == "県立計":
                totals.setdefault(course, (num(r[2]), num(r[value_col])))
                break  # この後は市立
            if r[0] is not None:
                if norm(r[0]) == "学校名":
                    continue
                school, base = norm(r[0]), ""
            if not school or r[1] is None:
                continue
            parts = [norm(x) for x in r[1].split("\n")]
            dept = "".join(parts).replace("(", "（").replace(")", "）")
            if dept.startswith("（"):
                dept = base + dept
            else:
                base = dept.split("（")[0]
            if r[2] is None:  # くくり募集（結合セル）は学科名を1行にまとめる
                last[2] += "・" + dept
                continue
            if norm(r[2]) == "若干名":
                continue
            last = [course, school, dept, num(r[2]), num(r[value_col])]
            rows.append(last)
    return rows, totals


main_rows, main_tot = admission_tables("r8_itijisennbatu_dainisyutugannkikann_syutugannsyasuu.pdf", 3)
for course, (cap, app) in main_tot.items():
    sub = [r for r in main_rows if r[0] == course]
    check(f"入試 {course} 県立計 募集人員", sum(r[3] for r in sub), cap)
    check(f"入試 {course} 県立計 出願者数(第一出願期間)", sum(r[4] for r in sub), app)

# 別の資料（募集人員の発表、第一出願期間、実施状況）との突き合わせ（全日制）
full_rows = [r for r in main_rows if r[0] == "全日制"]
for label, file in [("第一出願期間の資料", "r8_itijisennbatu_daiitisyutugannkikann.pdf"),
                    ("実施状況の資料", "itiji_jissijoukyou.pdf")]:
    other, _ = admission_tables(file, 3)
    a = {(r[1], r[2]): (r[3], r[4]) for r in other if r[0] == "全日制"}
    b = {(r[1], r[2]): (r[3], r[4]) for r in full_rows}
    check(f"{label}と学科ごとに比較（食い違いの数）", sum(a.get(k) != v for k, v in b.items()), 0)

admissions = [{"school_name": full(s), "course": c, "department_or_course": d,
               "capacity": "", "recruit": n, "applicants": a} for c, s, d, n, a in main_rows]

# 通信制課程選抜（特別選抜等実施状況の2つ目の表）
for page in fitz.open(DL / "r8_tokubetusennbatu_jissi.pdf"):
    tables = [t.extract() for t in page.find_tables().tables]
    r = tables[-1][-1]
    admissions.append({"school_name": full(r[0]), "course": "通信制", "department_or_course": norm(r[1]),
                       "capacity": "", "recruit": num(r[2]), "applicants": num(r[3])})

# ---- 書き出し ----
OUT.mkdir(exist_ok=True)
order = {"全日制": 0, "定時制": 1, "通信制": 2}
schools.sort(key=lambda r: (ledger.index(r["school_name"]), order[r["course"]]))
for file, rows, fields in [
    ("school_list.csv", schools, ["school_name", "course", "students", "male", "female", "teachers", "classes"]),
    ("admissions.csv", admissions,
     ["school_name", "course", "department_or_course", "capacity", "recruit", "applicants"]),
]:
    with (OUT / file).open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)

got = {r["school_name"] for r in schools}
adm = {r["school_name"] for r in admissions}
print("school_list", len(schools), "行", len(got), "校 / 台帳", len(ledger), "一致", len(got & set(ledger)))
print("台帳のみ", sorted(set(ledger) - got), "資料のみ", sorted(got - set(ledger)))
print("admissions", len(admissions), "行", len(adm), "校 / 台帳に無い", sorted(adm - set(ledger)),
      "/ 入試の行が無い", sorted(set(ledger) - adm))
for c in order:
    s = [r for r in schools if r["course"] == c]
    print(c, len(s), "校 生徒", sum(r["students"] for r in s), "教員", sum(r["teachers"] for r in s),
          "学級", sum(r["classes"] or 0 for r in s))
    a = [r for r in admissions if r["course"] == c]
    print(c, "入試", len(a), "行 募集", sum(r["recruit"] for r in a), "志願", sum(r["applicants"] for r in a))
