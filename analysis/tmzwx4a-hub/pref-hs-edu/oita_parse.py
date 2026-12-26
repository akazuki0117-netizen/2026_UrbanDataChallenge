"""大分県の公表資料（dl/ の PDF）から out/*.csv を作り直す。  実行: python -X utf8 parse.py"""
import csv
import os
import re
import sys

import fitz  # PyMuPDF

BASE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(BASE, "dl")
OUT = os.path.join(BASE, "out")
MASTER = os.path.join(BASE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")

with open(MASTER, encoding="utf-8-sig", newline="") as f:
    NAMES = [r["school_name"] for r in csv.DictReader(f)
             if r["prefecture_code"] == "44" and r["school_type"] == "高等学校"
             and r["establishment_type"] == "公立" and r["school_name"].startswith("大分県立")]
SHORT = {n[len("大分県立"):].replace("高等学校", ""): n for n in NAMES}  # 耶馬溪は「中津南耶馬溪校」


def full(short):
    s = re.sub(r"\s", "", short)
    if s in ("耶馬溪", "中津南耶馬溪校", "中津南・耶馬溪校"):
        s = "中津南耶馬溪校"
    if s in SHORT:
        return SHORT[s]
    hit = [v for k, v in SHORT.items() if k.startswith(s)]  # 「宇佐産業科」などの省略表記
    if len(hit) != 1:
        sys.exit(f"台帳に合わない学校名: {short}")
    return hit[0]


def num(s):
    s = (s or "").split("\n")[0].replace(",", "").strip()
    return int(s) if s.isdigit() else None


def check(label, got, want):
    print(("一致  " if got == want else "不一致") + f" {label}: 読み取り {got} / 資料 {want}")
    return got == want


def word_rows(page):
    """同じ高さ（3pt 以内）の語を1行にまとめる"""
    rows = []
    for w in sorted(page.get_text("words"), key=lambda w: (w[1], w[0])):
        if rows and w[1] - rows[-1][0] <= 3:
            rows[-1][1].append((w[0], w[4]))
        else:
            rows.append([w[1], [(w[0], w[4])]])
    return [[t for _, t in sorted(ws)] for _, ws in rows]


def split_row(tokens, n):
    """行末の n 個が数値なら (先頭の文字, 数値の列)"""
    if len(tokens) <= n:
        return None
    tail = [num(t) for t in tokens[-n:]]
    if any(v is None for v in tail):
        return None
    return "".join(tokens[:-n]), tail


def write(name, fields, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


# ---- 学校要覧（令和7年度） ----
book = fitz.open(os.path.join(DL, "2275911.pdf"))


def page_of(title, course):
    for p in book:
        t = re.sub(r"\s", "", p.get_text())
        if title in t and f"高等学校（{course}）" in t and "目次" not in t:
            return p
    sys.exit(f"ページが見つからない: {title}")


school_list, extra = [], []


def add(short, course, students, classes, grades, senkou, teiin):
    name = full(short)
    school_list.append({"school_name": name, "course": course, "students": students, "male": "", "female": "",
                        "teachers": "", "classes": classes})
    g = list(grades) + [""] * (4 - len(grades))
    extra.append({"school_name": name, "course": course, "students_grade1": g[0], "students_grade2": g[1],
                  "students_grade3": g[2], "students_grade4": g[3], "students_senkouka": senkou,
                  "capacity_2025": teiin})


# 全日制: 学級数 計,1,2,3 / 入学定員 / 生徒 合計,1,2,3 / 専攻科
full_total = None
for toks in word_rows(page_of("学校別学級数、入学定員及び生徒数", "全日制")):
    r = split_row(toks, 10)
    if not r:
        continue
    head, v = r
    head = re.sub(r"[\s\-]", "", head)
    if head.startswith("令和7年度") or head.startswith("令和７年度"):
        full_total = v
        continue
    if head.startswith("令和"):
        continue
    head = head.replace("県立", "").replace("県", "").replace("立", "")
    assert v[0] == sum(v[1:4]) and v[5] == sum(v[6:10]), (head, v)
    add(head, "全日制", v[5], v[0], v[6:9], v[9], v[4])

# 定時制: 学級数 計,1-4 / 入学定員 / 生徒 合計,1-4
part_total = None
for toks in word_rows(page_of("学校別学級数、入学定員及び生徒数", "定時制")):
    r = split_row(toks, 11)
    if not r:
        continue
    head, v = r
    head = re.sub(r"\s", "", head)
    if head.startswith("令和"):
        if head.startswith(("令和7", "令和７")):
            part_total = v
        continue
    assert v[0] == sum(v[1:5]) and v[6] == sum(v[7:11]), (head, v)
    add(head, "定時制", v[6], v[0], v[7:11], "", v[5])

# 通信制: 令和7年度の行（協力校数, 学科数 計, 普通, 生徒数）
for toks in word_rows(page_of("学校別学科数及び生徒数", "通信制")):
    line = "".join(toks)
    m = re.match(r"令和[7７]年度(爽風館)", line)
    if m:
        add(m.group(1), "通信制", num(toks[-1]), "", [], "", "")

ok = True
fr = [r for r in school_list if r["course"] == "全日制"]
pr = [r for r in school_list if r["course"] == "定時制"]
ex_f = [r for r in extra if r["course"] == "全日制"]
ok &= check("全日制 生徒数", sum(r["students"] for r in fr), full_total[5])
ok &= check("全日制 学級数", sum(r["classes"] for r in fr), full_total[0])
ok &= check("全日制 入学定員(R7)", sum(r["capacity_2025"] for r in ex_f), full_total[4])
ok &= check("全日制 専攻科", sum(r["students_senkouka"] for r in ex_f), full_total[9])
for i in range(3):
    ok &= check(f"全日制 {i+1}年", sum(r[f"students_grade{i+1}"] for r in ex_f), full_total[6 + i])
ok &= check("定時制 生徒数", sum(r["students"] for r in pr), part_total[6])
ok &= check("定時制 学級数", sum(r["classes"] for r in pr), part_total[0])

# 参考: 同じ要覧の「学科別学年別生徒数」の学校計と比べる（値は直さない）
dept = {}
for toks in word_rows(page_of("学科別学年別生徒数（本科・公立）", "全日制")):
    if "計" not in toks:
        continue
    i = toks.index("計")
    head, tail = "".join(toks[:i]), [num(t) for t in toks[i + 1:]]
    if head and tail and tail[0] is not None and not head.startswith("令和"):
        key = re.sub(r"[\s校]", "", head)
        dept[full(key if "耶馬" not in key else "耶馬溪")] = tail[0]
# 耶馬溪は学校名が2段になっていて1行で拾えないことがある
for r in fr:
    d = dept.get(r["school_name"])
    if d is not None and d != r["students"]:
        print(f"  資料内の差: {r['school_name']} 学校別 {r['students']} / 学科別 {d}")
print(f"  学科別の表で照合できた学校: {len(dept)}")


# ---- 2026年度入試 第一次入学者選抜 第一志願 ----
def adm_table(fname, ncol):
    rows, totals, subs = [], {}, []
    course, school, block = "全日制", "", []
    for p in fitz.open(os.path.join(DL, fname)):
        for t in p.find_tables().tables:
            for c in t.extract():
                c = list(c) + [None] * (ncol - len(c))
                first = re.sub(r"\s", "", c[0] or "")
                if first.startswith("県立高校"):
                    totals["定時制" if "定時" in first else "全日制"] = c
                    continue
                if "定時制" in first:
                    course = "定時制"
                    continue
                dep = re.sub(r"\s", "", c[1] or "")
                if first == "高等学校" or not (first or dep) or num(c[2]) is None:
                    continue
                if first:
                    school, block = full(first), []
                if dep == "計":
                    subs.append((school, course, c, list(block)))
                    continue
                row = {"school_name": school, "course": course, "department_or_course": dep, "cells": c}
                rows.append(row)
                block.append(row)
    return rows, totals, subs


rows, totals, subs = adm_table("2261572.pdf", 8)
adm = [{"school_name": r["school_name"], "course": r["course"], "department_or_course": r["department_or_course"],
        "capacity": num(r["cells"][2]), "recruit": num(r["cells"][3]), "applicants": num(r["cells"][7])}
       for r in rows]
cols = (("capacity", 2), ("recruit", 3), ("applicants", 7))
for course in ("全日制", "定時制"):
    for k, i in cols:
        ok &= check(f"入試 {course} {k}", sum(a[k] or 0 for a in adm if a["course"] == course), num(totals[course][i]))
bad = 0
for school, course, c, _ in subs:
    for k, i in cols:
        got = sum(a[k] or 0 for a in adm if a["school_name"] == school and a["course"] == course)
        bad += got != num(c[i])
ok &= check(f"入試 学校ごとの小計（{len(subs)}校課程）の不一致数", bad, 0)

# 募集人員（確定, 2月9日）の資料と学科ごとに比べる
rows2, _, _ = adm_table("2260215.pdf", 4)
a2 = {(r["school_name"], r["course"], r["department_or_course"]): (num(r["cells"][2]), num(r["cells"][3]))
      for r in rows2}
diff = [a for a in adm
        if a2.get((a["school_name"], a["course"], a["department_or_course"])) != (a["capacity"], a["recruit"])]
print(f"募集人員（確定）との照合: {len(adm) - len(diff)}/{len(adm)} 行が同じ")
for a in diff:
    k = (a["school_name"], a["course"], a["department_or_course"])
    print("  違い:", k, (a["capacity"], a["recruit"]), a2.get(k))

order = {n: i for i, n in enumerate(NAMES)}
key = lambda r: (order[r["school_name"]], ["全日制", "定時制", "通信制"].index(r["course"]))
school_list.sort(key=key)
extra.sort(key=key)
write("school_list.csv", ["school_name", "course", "students", "male", "female", "teachers", "classes"], school_list)
write("extra.csv", list(extra[0].keys()), extra)
write("admissions.csv", ["school_name", "course", "department_or_course", "capacity", "recruit", "applicants"], adm)

got = {r["school_name"] for r in school_list}
print(f"school_list {len(got)}校 {len(school_list)}行 / 台帳 {len(NAMES)}校 / 台帳のみ: {sorted(set(NAMES) - got)}")
a_s = {a["school_name"] for a in adm}
print(f"admissions {len(a_s)}校 {len(adm)}行 / 入試資料に無い学校: {sorted(set(NAMES) - a_s)}")
print("全照合 OK" if ok else "合わない照合あり")
