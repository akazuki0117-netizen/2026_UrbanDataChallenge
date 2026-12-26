"""宮崎県の公表資料（dl/ の PDF）から out/ の CSV を作り直す。
実行: python -I -X utf8 parse.py   （要 PyMuPDF）
合計が資料の値と合わなければ止まる。
"""
import csv
import os
import re

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
SCHOOL_PDF = os.path.join(DL, "38269_20260813113047-1.pdf")
ADM_PDF = os.path.join(DL, "99874_20260224160129-1.pdf")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
KEYS = ["g1m", "g1f", "g2m", "g2f", "g3m", "g3f", "g4m", "g4f", "male", "female", "students", "classes"]
COURSE = {"全日": "全日制", "定時": "定時制"}


def full(name):
    return f"宮崎県立{name}高等学校"


def check(label, got, want):
    if got != want:
        raise SystemExit(f"合計が合わない {label}: 読み取り {got} / 資料 {want}")
    print(f"一致 {label}: {want}")


def cluster(words):
    """y の近い語を同じ行にまとめる"""
    rows = []
    for w in sorted(words, key=lambda w: (w[1] + w[3])):
        y = (w[1] + w[3]) / 2
        if rows and y - rows[-1][0] <= 3:
            rows[-1][1].append(w)
        else:
            rows.append((y, [w]))
    return [sorted(ws, key=lambda w: w[0]) for _, ws in rows]


def parse_school_list():
    doc = fitz.open(SCHOOL_PDF)
    result, detail = [], []  # 学校×課程, 学科の行
    for pi in range(3):
        page = doc[pi]
        words = page.get_text("words")
        head = [w for w in words if w[4] in ("男", "女", "計", "数") and 168 < (w[1] + w[3]) / 2 < 180]
        cols = sorted((w[0] + w[2]) / 2 for w in head)
        assert len(cols) == 12, cols
        # 横の罫線（左端まで引かれたもの）が学校の区切り
        lines = sorted({round(d["rect"].y0) for d in page.get_drawings()
                        if d["rect"].height < 2.5 and d["rect"].x0 < 70 and d["rect"].width > 100})
        for top, bottom in zip(lines[1:], lines[2:]):
            block = [w for w in words if top < (w[1] + w[3]) / 2 < bottom]
            if not block or any(re.fullmatch(r"合\s+計", w[4]) and w[0] > 105 for w in block):
                continue
            name, course, rows = "", "", []
            for ws in cluster(block):
                label, vals = "", {}
                for w in ws:
                    text = w[4]
                    if w[0] > cols[0] - 12 and re.fullmatch(r"[\d,]+", text):
                        i = min(range(12), key=lambda k: abs(cols[k] - (w[0] + w[2]) / 2))
                        vals[KEYS[i]] = int(text.replace(",", ""))
                        continue
                    m = re.match(r"(.*?)(全日|定時)(.*)", text)
                    if m:
                        name += m.group(1)
                        course = COURSE[m.group(2)]
                        label += m.group(3)
                    elif w[0] < 105:
                        name += text
                    else:
                        label += text
                if label or vals:
                    rows.append((course, label, vals))
            if not name:
                continue
            for c in dict.fromkeys(r[0] for r in rows):
                mine = [r for r in rows if r[0] == c and r[2]]
                total = [r for r in mine if r[1] == "計"]
                depts = [r for r in mine if r[1] != "計"]
                summed = {k: sum(r[2].get(k, 0) for r in depts) for k in KEYS}
                for r in mine:
                    v = r[2]
                    assert sum(v.get(k, 0) for k in KEYS[0:8:2]) == v.get("male", 0), (name, r)
                    assert sum(v.get(k, 0) for k in KEYS[1:8:2]) == v.get("female", 0), (name, r)
                    assert v.get("male", 0) + v.get("female", 0) == v["students"], (name, r)
                if total:
                    t = {k: total[0][2].get(k, 0) for k in KEYS}
                    # 学科ごとの学級数が無い学校（延岡青朋）があるので、学級数は計の行を使う
                    assert all(t[k] == summed[k] for k in KEYS[:-1]), (name, c, t, summed)
                    assert summed["classes"] in (0, t["classes"]), (name, c, t, summed)
                    summed = t
                result.append({"school_name": full(name), "course": c, **summed})
    # 全日制・定時制の合計（3ページ目の最後の行）
    keys = ["g1m", "g1f", "g2m", "g2f", "g3m", "g3f", "g4m", "g4f", "male", "female", "students", "classes"]
    check("全日制+定時制 学年別男女・計・学級数", [sum(r[k] for r in result) for k in keys],
          [3387, 2922, 3378, 3033, 3249, 2896, 34, 19, 10048, 8870, 18918, 608])

    # 通信制（4ページ目）。併修者は含めない
    corr = []
    for ws in cluster([w for w in doc[3].get_text("words") if 250 < w[1] < 345]):
        nums = [int(w[4].replace(",", "")) for w in ws if re.fullmatch(r"[\d,]+", w[4]) and w[0] > 200]
        name = "".join(w[4] for w in ws if w[0] < 130)
        if len(nums) == 9 and name in ("宮崎東", "延岡青朋"):
            corr.append({"school_name": full(name), "course": "通信制",
                         "male": nums[0], "female": nums[1], "students": nums[2]})
    check("通信制 男・女・計（併修者を除く）",
          [sum(r[k] for r in corr) for k in ("male", "female", "students")], [475, 657, 1132])
    return result, corr


def parse_admissions():
    doc = fitz.open(ADM_PDF)
    out, sums = [], {}
    school = ""
    for page in doc:
        for table in page.find_tables().tables:
            rows = [[(c or "").replace("\n", "").strip() for c in r] for r in table.extract()]
            if len(rows[0]) != 12 or rows[0][0] != "学校名":
                continue
            course = "定時制" if any(r[0] == "定時制合計" for r in rows) else "全日制"
            for r in rows[2:]:
                if r[0].endswith("合計"):
                    sums[course] = [int(r[i]) for i in (2, 6, 8)]
                    continue
                school = r[0] or school
                out.append({"school_name": full(school), "course": course,
                            "department_or_course": r[1].replace("※", "").strip(),
                            "capacity": int(r[2]), "recruit": int(r[6]), "applicants": int(r[8])})
    for c, want in (("全日制", [7320, 3873, 2767]), ("定時制", [440, 389, 122])):
        got = [sum(r[k] for r in out if r["course"] == c) for k in ("capacity", "recruit", "applicants")]
        check(f"入試 {c} 定員・募集人員・志願者数", got, want)
        check(f"入試 {c} 表の合計行", sums[c], want)
    return out


def write(name, cols, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, cols, extrasaction="ignore", restval="", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    day, corr = parse_school_list()
    adm = parse_admissions()
    with open(MASTER, encoding="utf-8-sig", newline="") as f:
        master = [v for r in csv.DictReader(f) for v in r.values()
                  if isinstance(v, str) and re.fullmatch(r"宮崎県立.+高等学校", v)]
    order = {n: i for i, n in enumerate(master)}
    names = {r["school_name"] for r in day + corr}
    print("台帳", len(order), "校／school_list", len(names), "校／一致", len(names & set(order)))
    print("台帳のみ:", set(order) - names, "資料のみ:", names - set(order))
    print("入試のみで台帳外:", {r["school_name"] for r in adm} - set(order))
    key = lambda r: (order.get(r["school_name"], 999), ["全日制", "定時制", "通信制"].index(r["course"]))
    write("school_list.csv", ["school_name", "course", "students", "male", "female", "teachers", "classes"],
          sorted(day + corr, key=key))
    write("admissions.csv", ["school_name", "course", "department_or_course", "capacity", "recruit", "applicants"],
          sorted(adm, key=key))
    write("extra.csv", ["school_name", "course"] + KEYS[:8] + ["male", "female", "students"], sorted(day, key=key))
    print("school_list", len(day + corr), "行／admissions", len(adm), "行・", len({r["school_name"] for r in adm}), "校")


main()
