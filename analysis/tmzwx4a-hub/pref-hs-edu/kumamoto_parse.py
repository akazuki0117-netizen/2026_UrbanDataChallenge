"""dl/ の熊本県の公表資料から out/ の CSV を作り直す。
実行：python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF（fitz）、openpyxl
読み取るのは学校名・課程・学科名と数値だけ（所在地・電話・校長名の欄は読まない）。
合計が資料の合計と合わなければ止める。
"""
import csv
import os
import re
import sys
import unicodedata

import fitz
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(HERE, "dl")
OUT = os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")

F_LIST = "278083_879845_misc.xlsx"   # 令和8年度 学校一覧（速報値）
F_LATE = "259416_786982_misc.pdf"    # 後期（一般）選抜 出願確定者数
F_CAP = "244283_715096_misc.pdf"     # 生徒募集定員
BRANCH = {"五木分校": "人吉高等学校五木分校", "倉岳校": "天草高等学校倉岳校", "泉分校": "八代農業高等学校泉分校"}


def norm(s):
    return re.sub(r"\s", "", unicodedata.normalize("NFKC", s or ""))


def num(s):
    s = norm(str(s if s is not None else "")).replace(",", "").lstrip("※")
    return int(s) if s.isdigit() else None


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない：{label}：資料 {want}・読み取り {got}")
    print(f"一致  {label}：{want}")


def full_name(short):
    s = norm(short).lstrip("〃")
    for k, v in BRANCH.items():
        if s.endswith(k):
            return "熊本県立" + v
    return f"熊本県立{s}高等学校"


def school_list(ledger):
    wb = openpyxl.load_workbook(os.path.join(DL, F_LIST), data_only=True, read_only=True)
    rows, course, totals = [], "", {}
    for r in wb.worksheets[0].iter_rows(values_only=True):
        r = list(r) + [None] * 13
        head = norm("".join(str(x) for x in r[:2] if x is not None))
        for c in ("全日制", "定時制", "通信制"):
            if head.startswith("(") and c + "高等学校" in head:
                course = c
        label = [norm(str(x)) for x in r[:8] if x is not None]
        if "県立計" in label:
            totals["県立計"] = (r[8], r[9], r[10])
        if norm(str(r[1] or "")) != "県立":
            continue
        rows.append({"school_name": full_name(r[2]), "course": course, "students": num(r[9]), "male": "",
                     "female": "", "teachers": num(r[8]), "classes": num(r[10])})

    def tot(c, k):
        return sum(x[k] or 0 for x in rows if x["course"] == c)

    both = lambda k: tot("全日制", k) + tot("定時制", k)
    check("学校一覧 全日制の県立計（教員・生徒・学級）",
          (tot("全日制", "teachers"), tot("全日制", "students"), tot("全日制", "classes")), totals["県立計"])
    # 参考資料1の総括表：県立（全日制＋定時制。専攻科の8人・2学級は別掲）
    ref = None
    for r in wb["参考資料１"].iter_rows(values_only=True):
        cells = [norm(str(x)) for x in r if x is not None]
        if "県立" in cells and "25090" in cells:
            ref = [num(x) for x in cells if num(x) is not None]
    if not ref:
        sys.exit("参考資料1の県立の行が見つからない")
    got = (len({x["school_name"] for x in rows if x["course"] in ("全日制", "定時制")}),
           both("classes"), both("students"), both("teachers"))
    # 並び：学校数・本校・分校・学級数・(専攻科)・生徒数…
    check("総括表の県立 学校数", got[0], ref[0])
    for label, v in zip(("学級数", "生徒数", "教員数"), got[1:]):
        check(f"総括表の県立 {label}", v if v in ref else (v, ref), v)
    missing = set(ledger) - {x["school_name"] for x in rows}
    extra = {x["school_name"] for x in rows} - set(ledger)
    print("台帳にだけある：", sorted(missing), "／資料にだけある：", sorted(extra))
    return rows


def capacities():
    """(学校, 課程, 学科) -> 募集定員。"""
    cap, course_tot = {}, {"全日制": 0, "定時制": 0}
    doc = fitz.open(os.path.join(DL, F_CAP))
    city = False
    for pi, page in enumerate(doc):
        chars = [c for bl in page.get_text("rawdict")["blocks"] for ln in bl.get("lines", [])
                 for sp in ln["spans"] for c in sp["chars"] if c["c"].strip()]
        for t in page.find_tables().tables:
            # 見出しの行のマスから列の境目を取る（学校名・学科名・学級数・募集定員）
            head = t.rows[0].cells
            if len(head) != 5 or "専攻科" in norm("".join(x or "" for x in t.extract()[0])):
                continue
            course = "定時制" if (pi == 1 and t.bbox[0] > page.rect.width / 2) else "全日制"
            xs = [h[0] for h in head] + [head[-1][2]]
            top, bottom = head[0][3], t.bbox[3]
            inside = sorted((( (c["bbox"][1] + c["bbox"][3]) / 2, (c["bbox"][0] + c["bbox"][2]) / 2, c["c"])
                             for c in chars), key=lambda v: v[0])
            lines = []
            for y, x, ch in inside:
                if not (top < y < bottom and xs[0] <= x < xs[-1]):
                    continue
                if not lines or y - lines[-1][0] > 3:
                    lines.append([y, []])
                lines[-1][1].append((x, ch))
            school, base = "", ""
            for _, cs in lines:
                col = lambda i: norm("".join(ch for x, ch in sorted(cs) if xs[i] <= x < xs[i + 1]))
                name, d, c = col(0), col(1), num(col(3))
                if "熊本市立" in name + d:
                    city = True
                if city and course == "全日制" and pi == 1:
                    break
                if "合計" in name + d or name == "計" or "地区" in name:
                    continue
                if name:
                    school, base = name, ""
                if not d or c is None:
                    continue
                if d.startswith("〃"):
                    d = base + d[1:]
                base = d.split("(")[0]
                key = (full_name(school), course, d)
                if key in cap:
                    sys.exit(f"募集定員の学科が重複：{key}")
                cap[key] = c
                course_tot[course] += c
    # 資料の合計：全日制公立 11,425 のうち市立 465、定時制 440
    check("募集定員 県立全日制（全日制公立合計−市立合計）", course_tot["全日制"], 11425 - 465)
    check("募集定員 定時制の計", course_tot["定時制"], 440)
    return cap


def admissions(cap):
    out, extra, subtotals, grand = [], [], [], {}
    doc = fitz.open(os.path.join(DL, F_LATE))
    course, school, base, city = "全日制", "", "", False
    for page in doc:
        for t in page.find_tables().tables:
            for r in t.extract():
                c0 = r[0] or ""
                if "熊本市立" in norm(c0):
                    city = True
                    continue
                if norm(c0) == "計":
                    grand[course] = (num(r[2]) or 0, num(r[3]), num(r[6]))
                    course, city, school = "定時制", False, ""
                    continue
                if city or "学校名" in norm(c0) or "地区" in c0 or (not r[0] and not r[1]):
                    continue
                if r[0]:
                    parts = c0.split("\n")
                    m = re.match(r"(.+?)\((.+)\)$", norm(parts[0]))
                    school = full_name(m.group(1) if m else parts[0])
                    if len(parts) > 1:  # 学校の小計の行
                        subtotals.append((school, course, num(r[2]) or 0, num(r[3]), num(r[6])))
                        base = ""
                        continue
                    dept = m.group(2)
                else:
                    dept = norm(r[1])
                    if dept.startswith("〃"):
                        dept = base + dept[1:]
                base = dept.split("(")[0]
                early = num(r[2]) or 0
                if num(r[3]) is None:  # くくり募集の2行目：直前の行にまとめる
                    out[-1]["department_or_course"] += "・" + dept
                    out[-1]["_parts"].append(dept)
                    extra[-1]["department_or_course"] += "・" + dept
                    extra[-1]["early_admitted"] += early
                    continue
                out.append({"school_name": school, "course": course, "department_or_course": dept,
                            "capacity": None, "recruit": num(r[3]), "applicants": num(r[6]), "_parts": [dept]})
                extra.append({"school_name": school, "course": course, "department_or_course": dept,
                              "early_admitted": early, "applicants_outside_district": num(r[7])})
    used = set()
    for o, e in zip(out, extra):
        keys = [(o["school_name"], o["course"], d) for d in o.pop("_parts")]
        for k in keys:
            if k not in cap:
                sys.exit(f"募集定員が対応しない：{k}")
        o["capacity"] = sum(cap[k] for k in keys)
        used.update(keys)
        # 併設型中学校のある3校（募集定員に内進予定者を含む）以外は、定員−内定者＝募集人員
        diff = o["capacity"] - e["early_admitted"] - o["recruit"]
        if diff:
            print(f"  定員−内定≠募集人員：{o['school_name']} {o['department_or_course']} 差 {diff}")
    if set(cap) - used:
        sys.exit(f"出願の表に無い学科：{set(cap) - used}")

    for s, c, early, rec, app in subtotals:
        rows = [(o, e) for o, e in zip(out, extra) if o["school_name"] == s and o["course"] == c]
        got = (sum(e["early_admitted"] for _, e in rows), sum(o["recruit"] for o, _ in rows),
               sum(o["applicants"] for o, _ in rows))
        if got != (early, rec, app):
            sys.exit(f"学校の小計が合わない：{s} {c}：資料 {(early, rec, app)}・読み取り {got}")
    print(f"一致  学校ごとの小計 {len(subtotals)}件（内定者・募集人員・出願確定者数）")

    def total(c):
        return (sum(e["early_admitted"] for e in extra if e["course"] == c),
                sum(o["recruit"] for o in out if o["course"] == c),
                sum(o["applicants"] for o in out if o["course"] == c))

    # 全日制の「計」は熊本市立を含むので、市立2校の行（必由館 152/153/309、千原台 100/60/112）を引く
    g = grand["全日制"]
    check("出願 県立全日制（内定・募集人員・確定者）", total("全日制"), (g[0] - 252, g[1] - 213, g[2] - 421))
    g = grand["定時制"]
    check("出願 定時制の計（内定・募集人員・確定者）", total("定時制"), g)
    return out, extra


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    with open(MASTER, encoding="utf-8-sig", newline="") as f:
        ledger = [r["school_name"] for r in csv.DictReader(f)
                  if r["prefecture_code"] == "43" and r["establishment_type"] == "公立"
                  and r["school_type"] == "高等学校" and r["school_name"].startswith("熊本県立")]
    sl = school_list(ledger)
    adm, extra = admissions(capacities())
    write("school_list.csv", sl)
    write("admissions.csv", adm)
    write("extra.csv", extra)
    names = {x["school_name"] for x in sl}
    anames = {x["school_name"] for x in adm}
    print(f"school_list {len(names)}校 {len(sl)}行（台帳 {len(ledger)}校のうち一致 {len(names & set(ledger))}）")
    print(f"admissions {len(anames)}校 {len(adm)}行／台帳に無い {sorted(anames - set(ledger))}／入試に無い {sorted(set(ledger) - anames)}")


if __name__ == "__main__":
    main()
