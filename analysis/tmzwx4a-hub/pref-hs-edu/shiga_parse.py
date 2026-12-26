"""滋賀県の公表資料（dl/）から out/ の CSV を作り直す。

実行： python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF、openpyxl
"""
import collections
import csv
import os
import re

import fitz
import openpyxl

BASE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(BASE, "dl"), os.path.join(BASE, "out")

XLSX = {"全日制": "20261207091428.xlsx", "定時制": "20261207091455.xlsx", "通信制": "20261207091521.xlsx"}
ADM = "5595441_1.pdf"      # 一次募集（3/9公表）
CAP = "5551052.pdf"        # 募集定員
TSUSHIN = "5595836.pdf"    # 通信制の出願者数
SUMMARY = "5595436_1.pdf"  # 公表資料の概要（照合用）


def norm(s):
    return re.sub(r"[\s　]", "", str(s or ""))


def full(name):
    name = norm(name).replace("高等学校", "").replace("馬場分校", "")
    branch = "馬場分校" if "馬場分校" in norm(name) else ""
    return "滋賀県立" + name + "高等学校" + branch


def school(name):
    n = norm(name).replace("高等学校", "")
    if n.endswith("馬場分校"):
        return "滋賀県立" + n[:-4] + "高等学校馬場分校"
    return "滋賀県立" + n + "高等学校"


def check(label, got, want):
    if got != want:
        raise SystemExit(f"合計が合わない {label}: {got} != {want}")
    print("一致", label, got)


def write(name, header, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


# ---- 生徒数・本務教員数・学級数 ----
def read_students():
    rows, extra = [], []
    for course, fn in XLSX.items():
        ws = openpyxl.load_workbook(os.path.join(DL, fn), data_only=True).active
        section, total, sums = None, None, [0, 0, 0]
        for r in range(1, ws.max_row + 1):
            v = lambda c: ws[f"{c}{r}"].value
            label = norm(v("C")) + norm(v("D"))
            if label == "県立計":
                total = [v("H"), v("I"), v("J")]
            elif label == "県立":
                section = "県立"
            elif label == "私立":
                section = "私立"
            elif section == "県立" and label and v("J") is not None:
                nums = [v("H"), v("I"), v("J")]
                sums = [a + b for a, b in zip(sums, nums)]
                rows.append([school(label), course, v("J"), "", "", v("H"), v("I")])
                grades = [v(c) if course != "通信制" else "" for c in "KLMN"]
                if course == "全日制":
                    grades[3] = ""
                extra.append([school(label), course] + grades)
        check(f"{course} 本務教員・学級・生徒（県立計）", sums, total)
    return rows, extra


# ---- 募集定員 ----
def read_capacity():
    cap, tsushin = {}, None
    doc = fitz.open(os.path.join(DL, CAP))
    for pno in (1, 2, 3):
        tables = doc[pno].find_tables().tables
        for ti, t in enumerate(tables):
            name, course = None, None
            for row in t.extract()[1:]:
                if row[0]:
                    name = norm(row[0])
                if name == "計":
                    continue
                dept = norm(row[1])
                value = int(re.sub(r"\D", "", row[2]))
                if pno < 3:
                    course = "全日制"
                elif ti == 0:
                    course = "定時制"
                else:
                    tsushin = (school(name), dept, value)
                    continue
                if "転入学者" in dept:
                    continue
                m = re.match(r"(.*?)（(昼間|夜間)）", dept)
                if m:
                    dept = m.group(1)
                    if name.startswith("能登川"):
                        dept += f"（{m.group(2)}部）"
                cap[(school(name), course, dept)] = value
    for course, want in (("全日制", 9480), ("定時制", 280)):
        # 定時制の計320は、大津清陵の転入学者・編入学者定員40を含む
        check(f"{course} 募集定員", sum(v for k, v in cap.items() if k[1] == course), want)
    return cap, tsushin


# ---- 一次募集 ----
def read_lines():
    """表の1行ごとに (課程, 学校の欄の文字, 列ごとの文字) を返す。"""
    out, totals, a_sum = [], {}, collections.Counter()
    for page in fitz.open(os.path.join(DL, ADM)):
        words = page.get_text("words")
        for t in page.find_tables().tables:
            if t.col_count != 13:
                continue
            xs = [c[0] for c in t.header.cells] + [t.header.cells[-1][2]]
            course = "定時制" if t.extract()[1][0].startswith("大津清陵") else "全日制"
            blocks = []
            for row in t.rows[1:]:
                c = row.cells[0]
                if c:
                    blocks.append((c[1], c[3]))

            def columns(y0, y1):
                cols = [[] for _ in range(13)]
                for w in words:
                    cx, cy = (w[0] + w[2]) / 2, (w[1] + w[3]) / 2
                    if y0 < cy < y1:
                        for i in range(13):
                            if xs[i] <= cx < xs[i + 1]:
                                cols[i].append(w)
                return cols

            for y0, y1 in blocks:
                cols = columns(y0, y1)
                name = "".join(w[4] for w in sorted(cols[0], key=lambda w: (round(w[1]), w[0])))
                # 確定出願者数の列にある数字の高さを、行の位置にする
                ys = sorted((w[1] + w[3]) / 2 for w in cols[8])
                lines = []
                for y in ys:
                    c = columns(y - 4, y + 4)
                    lines.append(["".join(w[4] for w in sorted(x, key=lambda w: w[0])) for x in c])
                # 募集人数aは2行にまたがるセルがあるので、学校の欄全体で足す
                if not name.startswith("計"):
                    text = sorted(cols[6], key=lambda w: (w[1], w[0]))
                    a_sum[course] += sum(num(w[4]) or 0 for w in text)
                if name.startswith("計"):
                    totals[course] = lines[0]
                else:
                    out.extend((course, name, line) for line in lines)
    return out, totals, a_sum


def num(s):
    s = re.sub(r"[(),（）]", "", s)
    return int(s) if s.isdigit() else None


def read_admissions(cap, tsushin):
    lines, totals, a_sum = read_lines()
    for course in ("全日制", "定時制"):
        ls = [l for c, _, l in lines if c == course]
        check(f"{course} 募集人数a", a_sum[course], num(totals[course][6]))
        for i, label in ((8, "確定出願者数"), (12, "入学許可予定者数")):
            check(f"{course} {label}", sum(num(l[i]) or 0 for l in ls), num(totals[course][i]))

    with_paren = {(c, n) for c, n, l in lines if l[6].startswith("(")}
    general, both, filled = {}, {}, collections.Counter()
    for course, name, l in lines:
        part = ""
        m = re.match(r"(.*?)(昼間部|夜間部|定時制)$", name)
        if m:
            name, part = m.group(1), m.group(2)
        sch = school(name)
        if name == "大津清陵" and part == "夜間部":
            sch = school("大津清陵馬場分校")
        is_general = l[6].startswith("(") or l[6] == "-" or (
            course == "定時制" and (course, name + part) not in with_paren)
        if not is_general:
            filled[(sch, course)] += num(l[12])
            continue
        label = norm(l[1] + l[2])
        if "両方" in label:
            both[(sch, course)] = num(l[8])
            continue
        depts = [k[2] for k in cap if k[:2] == (sch, course)]
        if len(depts) > 1:
            if course == "定時制":
                depts = [d for d in depts if part in d]
            else:
                depts = [d for d in depts if label.endswith(d)]
        if len(depts) != 1:
            raise SystemExit(f"学科が決まらない {sch} {label} {depts}")
        general[(sch, course, depts[0])] = (num(l[11]), num(l[8]))
        filled[(sch, course)] += num(l[11])

    rows = []
    for k, v in cap.items():
        rec, app = general.get(k, ("", ""))
        rows.append(list(k) + [v, rec, app])
        sch, course, dept = k
        last = [x for x in cap if x[:2] == (sch, course)][-1]
        if k == last and (sch, course) in both:
            rows.append([sch, course, "両方の学科", "", "", both[(sch, course)]])
    missing = set(general) - set(cap)
    assert not missing, missing

    # 募集定員 = 一般型の確定募集人数 + 学校独自型の入学許可予定者 + 併設型の80
    heisetsu = {school(n) for n in ("守山", "水口東", "河瀬")}
    for key in sorted({k[:2] for k in cap}):
        total = sum(v for k, v in cap.items() if k[:2] == key)
        got = filled[key] + (80 if key[0] in heisetsu and key[1] == "全日制" else 0)
        if got != total:
            print("定員との差", key, total - got)

    ippan = sum(num(l[6]) for _, _, l in lines if l[6].startswith("("))
    print("一般型の募集人数a（かっこ書き）の計", ippan)
    print("確定出願者数の計（出力した一般型）",
          {c: sum(r[5] for r in rows if r[1] == c and r[5] != "") for c in ("全日制", "定時制")})

    # 公表資料の概要の計と照合（一般型）
    summary = norm(fitz.open(os.path.join(DL, SUMMARY))[0].get_text(sort=True))
    for course in ("全日制", "定時制"):
        found = re.findall(rf"【{course}】一般型選抜([\d,]+)人([\d,]+)人", summary)
        applied = re.search(rf"【{course}】一般型選抜[\d,]+人[\d,]+人([\d,１５９]+)人", summary).group(1)
        recruit = found[-1][0]  # (7)の表の確定募集人数
        toint = lambda x: int(x.replace(",", ""))
        check(f"{course} 一般型の確定出願者数（概要）",
              sum(r[5] for r in rows if r[1] == course and r[5] != "" and r[2] != ""), toint(applied))
        check(f"{course} 一般型の確定募集人数（概要）",
              sum(r[4] for r in rows if r[1] == course and r[4] != ""), toint(recruit))

    # 通信制
    text = norm(fitz.open(os.path.join(DL, TSUSHIN))[0].get_text(sort=True))
    text = text.translate(str.maketrans("０１２３４５６７８９", "0123456789"))
    m = re.search(r"大津清陵普通320(\d{3})", text)
    sch, dept, value = tsushin
    rows.append([sch, "通信制", dept, value, "", int(m.group(1))])
    return rows


def main():
    os.makedirs(OUT, exist_ok=True)
    students, extra = read_students()
    for s, e in zip(students, extra):
        if s[1] != "通信制":
            assert sum(g or 0 for g in e[2:] if g != "") == s[2], (s, e)
    cap, tsushin = read_capacity()
    adm = read_admissions(cap, tsushin)
    write("school_list.csv", "school_name,course,students,male,female,teachers,classes".split(","), students)
    write("admissions.csv", "school_name,course,department_or_course,capacity,recruit,applicants".split(","), adm)
    write("extra.csv", "school_name,course,grade1,grade2,grade3,grade4".split(","), extra)

    master = os.path.join(BASE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
    with open(master, encoding="utf-8-sig") as f:
        ledger = {r["school_name"] for r in csv.DictReader(f)
                  if r["school_name"].startswith("滋賀県立") and r["school_type"] == "高等学校"
                  and r["establishment_type"] == "公立"}
    names = {r[0] for r in students}
    print("school_list", len(students), "行", len(names), "校／台帳", len(ledger), "／一致", len(names & ledger))
    print("台帳だけ", ledger - names, "資料だけ", names - ledger)
    anames = {r[0] for r in adm}
    print("admissions", len(adm), "行", len(anames), "校／台帳に無い", anames - ledger, "／入試の行が無い", ledger - anames)


main()
