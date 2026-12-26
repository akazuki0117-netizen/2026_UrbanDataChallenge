"""広島県の公表資料（dl/）から out/ の CSV を作り直す。
実行：python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF（fitz）、openpyxl
合計が資料の合計と合わなければ止める。"""
import csv
import html
import os
import re
import sys
import unicodedata

import fitz
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
COURSE = {"(全)": "全日制", "(定)": "定時制", "(通)": "通信制", "(専)": "専攻科"}
BUNKO = "広島県立加計高等学校芸北分校"


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない {label}：読み取り {got}・資料 {want}")
    print(f"一致 {label}：{got}")


def full(short):
    return f"広島県立{short}高等学校"


def master_names():
    with open(MASTER, encoding="utf-8-sig", newline="") as f:
        return [r["school_name"] for r in csv.DictReader(f)
                if r["prefecture_name"] == "広島県" and r["establishment_type"] == "公立"
                and r["school_type"] == "高等学校" and r["school_name"].startswith("広島県立")]


def school_list():
    """学校別基本数（課程別）の県立の部分。B=学校名 C=課程 D=学級数 E=生徒数 F=男 G=女 H,J,L,N=学年別 P=本務教員"""
    wb = openpyxl.load_workbook(os.path.join(DL, "681552.xlsx"), data_only=True, read_only=True)
    ws = wb[wb.sheetnames[0]]
    rows, totals, section, school = [], {}, "", ""
    for r in ws.iter_rows(values_only=True):
        r = list(r) + [None] * 16
        a, b, c = (str(v).strip() if v is not None else "" for v in r[:3])
        if a in ("県立", "市立"):
            section = a
        if section != "県立" or c not in COURSE:
            if section == "市立":
                break
            continue
        school = b or school
        v = dict(zip(("classes", "students", "male", "female"), (int(x) for x in r[3:7])))
        v.update(teachers=int(r[15]), grades=[int(r[i] or 0) for i in (7, 9, 11, 13)])
        if school == "県立計":
            totals[COURSE[c]] = v
            continue
        if school == "（分）芸北":
            name = BUNKO
        else:
            name = full(school.replace("祗", "祇"))
        rows.append(dict(school_name=name, course=COURSE[c], **v))
    for course, t in totals.items():
        for k, label in (("students", "生徒数"), ("male", "男"), ("female", "女"), ("teachers", "本務教員"), ("classes", "学級数")):
            check(f"{course} {label}", sum(x[k] for x in rows if x["course"] == course), t[k])
    # 専攻科は全日制の行に足す
    out, extra = [], []
    for x in rows:
        extra.append(dict(school_name=x["school_name"], course=x["course"], grade1=x["grades"][0],
                          grade2=x["grades"][1], grade3=x["grades"][2], grade4=x["grades"][3]))
        if x["course"] == "専攻科":
            base = next(o for o in out if o["school_name"] == x["school_name"] and o["course"] == "全日制")
            for k in ("students", "male", "female", "teachers", "classes"):
                base[k] += x[k]
            continue
        out.append({k: x[k] for k in ("school_name", "course", "students", "male", "female", "teachers", "classes")})
    return out, extra


def lines_of(words):
    """縦位置が近い語を1行にまとめ、上から返す"""
    out, y = [], None
    for w in sorted(words, key=lambda w: ((w[1] + w[3]) / 2, w[0])):
        c = (w[1] + w[3]) / 2
        if y is None or c - y > 2:
            out.append([])
        out[-1].append((w[0], w[4]))
        y = c
    return [sorted(line) for line in out]


def join_braces(rows):
    """波かっこでまとめた学科：学科名の無い数値の行に、直前と直後の学科名だけの行をつなぐ"""
    out, pending, open_row = [], [], None
    for r in rows:
        if r["nums"] is None:
            if not r["dept"]:
                continue
            if open_row:
                open_row["dept"].append(r["dept"])
                open_row = None
            else:
                pending.append(r["dept"])
            continue
        row = dict(r, dept=[r["dept"]] if r["dept"] else pending)
        open_row = None if r["dept"] else row
        pending = []
        out.append(row)
    return out


def norm_dept(s):
    s = unicodedata.normalize("NFKC", s).replace(" ", "")
    m = re.match(r"普通【(.+)】$", s)
    if m:
        return m.group(1)
    return s.replace("普通|普通", "普通").lstrip("|")


def capacities(short_names):
    """入学定員（全日制本校）。左右2段組みを別々に読む"""
    doc = fitz.open(os.path.join(DL, "635596.pdf"))
    caps, total = {}, 0
    by_length = sorted(short_names, key=len, reverse=True)
    for pi in (1, 2):
        words = doc[pi].get_text("words")
        for lo, hi, dept_x, cap_x, cap_end in ((0, 300, 143, 212, 240), (300, 600, 396, 460, 490)):
            school, rows = None, []
            for line in lines_of([w for w in words if lo <= w[0] < hi]):
                text = "".join(t for _, t in line)
                if "（定時制）" in text or "（全日制分校）" in text and lo == 0:
                    pass
                if pi == 2 and lo == 300:  # 3ページの右段は分校・定時制・通信制
                    break
                if pi == 2 and re.search("（注", text):
                    break
                left = "".join(t for x, t in line if x < dept_x)
                if "市立" in left:
                    school = "市立"
                else:
                    for s in by_length:
                        if left.endswith(s):
                            school = s
                            break
                dept = "".join(t for x, t in line if dept_x <= x < cap_x)
                nums = [t.replace(",", "") for x, t in line if cap_x <= x < cap_end]
                n = int(nums[0]) if nums and nums[0].isdigit() else None
                if "学科名" in dept or "定員" in text:
                    continue
                rows.append({"school": school, "dept": dept, "nums": n})
            # 学校名は学科名だけの行で切り替わることがあるので、まとめた後の行の学校を使う
            for r in join_braces(rows):
                total += r["nums"]
                if r["school"] and r["school"] != "市立":
                    for d in r["dept"]:
                        caps[(full(r["school"]), norm_dept(d))] = r["nums"]
    doc.close()
    check("入学定員 全日制本校（県立＋市立）", total, 15080)
    return caps


def admissions(short_names, caps):
    doc = fitz.open(os.path.join(DL, "655351.pdf"))
    head = unicodedata.normalize("NFKC", doc[0].get_text(sort=True)).replace(",", "")

    def want(label):
        m = re.search(label + r"[^\n]*?\s(\d+)\s+(\d+)\s+[\d.]+\s+(\d+)\s+[\d.]+", head)
        return int(m.group(1)), int(m.group(3))

    totals = {"本校": want(r"小\s*計"), "分校": want("全日制分校"), "定時制": want("定時制"), "フレキシブル": want("フレキシブル")}
    out, section, school = [], None, None
    for pg in doc[1:]:
        rows = []

        def flush():
            for r in join_braces(rows):
                out.append(r)
            rows.clear()

        for line in lines_of(pg.get_text("words")):
            text = "".join(t for _, t in line)
            if "帰国生徒" in text:
                break
            if text.startswith("【一次選抜】"):
                flush()
                section = next(k for k in ("本校", "分校", "定時制", "フレキシブル") if k in text)
                school = None
                continue
            if "学科" in text and "学校" in text or "志願" in text or "うち調整" in text:
                continue
            left = "".join(t for x, t in line if x < 160)
            if "市立" in left or "広島県尾道南" in left:
                school = "市立"
            for x, t in line:
                if 105 <= x < 160:
                    if t == "加計・芸北":
                        school = BUNKO
                    elif t in short_names and (len(t) > 1 or x >= 120):
                        school = full(t)
            dept = "".join(t for x, t in line if 160 <= x < 240)
            cap = "".join(t for x, t in line if 240 <= x < 265)
            if dept.endswith("１学級"):
                dept, cap = dept[:-3], "１学級"
            app = "".join(t for x, t in line if 410 <= x < 450).replace(",", "")
            nums = None
            if cap and app.isdigit():
                gakkyu = cap == "１学級"
                nums = (40 if gakkyu else int(cap), int(app), gakkyu)
            rows.append({"school": school, "dept": dept, "nums": nums, "section": section})
        flush()
    doc.close()
    for sec, (cap, app) in totals.items():
        rs = [r for r in out if r["section"] == sec]
        check(f"一次選抜定員・最終志願者 {sec}", (sum(r["nums"][0] for r in rs), sum(r["nums"][1] for r in rs)), (cap, app))
    result = []
    for r in out:
        if r["school"] in (None, "市立"):
            continue
        recruit, app, _ = r["nums"]
        course = "定時制" if r["section"] == "定時制" else "全日制"
        dept = "・".join(r["dept"])
        if r["section"] == "本校":
            found = {caps[(r["school"], norm_dept(d))] for d in r["dept"]}
            assert len(found) == 1, (r, found)
            capacity = found.pop()
        elif r["section"] == "定時制":
            capacity = 40  # 1学級=40人（資料の定時制計から確かめられる）
        else:
            capacity = ""  # 分校は学級数だけで人数が無い
        result.append(dict(school_name=r["school"], course=course, department_or_course=dept,
                           capacity=capacity, recruit=recruit, applicants=app))
    return result


def academy():
    """広島叡智学園は別の選抜。表の定員と、2つの選抜の志願者数の和"""
    with open(os.path.join(DL, "06senior-2nd-r3-nyuushi-r8-kou-heisetsuteiin-higa-shigan.html"), encoding="utf-8") as f:
        s = f.read()
    table = s[s.index('id="main_body"'):]
    table = html.unescape(re.sub(r"<[^>]+>", " ", table[table.index("<table"):table.index("</table>")]))
    table = unicodedata.normalize("NFKC", table)
    recruit = int(re.search(r"広島叡智学園高等学校\s*(\d+)人", table).group(1))
    apps = [int(n) for n in re.findall(r"選抜:\s*(\d+)人", table)]
    assert len(apps) == 2
    return dict(school_name=full("広島叡智学園"), course="全日制", department_or_course="",
                capacity="", recruit=recruit, applicants=sum(apps))


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    master = master_names()
    short = {m[len("広島県立"):-len("高等学校")] for m in master if m.endswith("高等学校")}
    lst, extra = school_list()
    adm = admissions(short, capacities(short)) + [academy()]
    names = {r["school_name"] for r in lst}
    print("school_list", len(names), "校", len(lst), "行／台帳", len(master), "一致", len(names & set(master)))
    print("台帳のみ", sorted(set(master) - names), "資料のみ", sorted(names - set(master)))
    anames = {r["school_name"] for r in adm}
    print("admissions", len(adm), "行", len(anames), "校／無い学校", sorted(set(master) - anames), "台帳外", sorted(anames - set(master)))
    for c in ("全日制", "定時制"):
        rs = [r for r in adm if r["course"] == c]
        print(c, "capacity", sum(r["capacity"] or 0 for r in rs), "recruit", sum(r["recruit"] for r in rs),
              "applicants", sum(r["applicants"] for r in rs))
    write("school_list.csv", lst)
    write("admissions.csv", adm)
    write("extra.csv", extra)


if __name__ == "__main__":
    main()
