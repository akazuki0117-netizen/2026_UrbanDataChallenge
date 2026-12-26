"""佐賀県の公表資料（dl/ に保存済み）から out/*.csv を作り直す。
実行：python -I -X utf8 parse.py   要るもの：openpyxl, PyMuPDF
合計が資料の合計と合わなければ止める。"""
import csv
import os
import re
import sys

import fitz
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
R8_STUDENTS = "3_119670_404703_up_dromz514.xlsx"
R8_LIST = "3_119670_404704_up_6ss44c5j.xlsx"
R7_DETAIL = "3_114103_up_ctvbswpw.xlsx"
ADM = "3_118261_381978_up_jpwwphq6.pdf"
# 台帳で別の行になっている校舎（それ以外の校舎は本校の行にまとめる）
BRANCH = {("鹿島", "大手門学舎"): "鹿島高等学校大手門学舎", ("嬉野", "嬉野校舎"): "嬉野高等学校嬉野校舎",
          ("白石", "商業科キャンパス"): "白石高等学校商業科キャンパス"}
ORDER = {"全日制": 0, "定時制": 1, "通信制": 2}


def check(label, got, want):
    if got != want:
        sys.exit(f"合わない {label}：読み取り {got}・資料 {want}")
    print(f"一致 {label}：{got}")


def full(short, campus=""):
    short = {"佐賀工": "佐賀工業", "鳥栖工": "鳥栖工業", "有田工": "有田工業", "佐賀商": "佐賀商業", "唐津商": "唐津商業"}.get(short, short)
    return "佐賀県立" + BRANCH.get((short, campus), short + "高等学校")


def txt(v):
    return "" if v is None else re.sub(r"\s", "", str(v))


def n(v):
    return v if isinstance(v, int) else 0


def add(d, key, **vals):
    row = d.setdefault(key, {})
    for k, v in vals.items():
        row[k] = row.get(k, 0) + v


def r8_school_list():
    wb = openpyxl.load_workbook(os.path.join(DL, R8_STUDENTS), data_only=True)
    d = {}
    ws = wb["高等学校（全日制）"]
    school = campus = ""
    for r in ws.iter_rows(min_row=6, values_only=True):
        a, b, c, dd = (txt(x) for x in r[:4])
        if a.startswith("合計"):
            check("R8全日制 生徒数・学級数", (sum(v["students"] for v in d.values()), sum(v["classes"] for v in d.values())), (r[7], r[8]))
            break
        if a:
            school, campus = a, ""
        if b:
            campus = b
        # 学科ごとの行だけ足す（「計」の行は使わない）
        if c == "計" or dd == "計" or r[7] is None:
            continue
        add(d, (full(school, campus), "全日制"), students=n(r[7]), classes=n(r[8]))
    ws = wb["高等学校（定時制・通信制）"]
    school, part = "", "定時制"
    for r in ws.iter_rows(min_row=4, values_only=True):
        a, b, c = (txt(x) for x in r[:3])
        if a == "<通信制>":
            part, school = "通信制", ""
        elif a.startswith("合計"):
            got = tuple(sum(v[k] for (_, co), v in d.items() if co == part) for k in ("students", "classes"))
            check(f"R8{part} 生徒数・学級数", got, (r[7], r[8]))
        elif a != "学校名":
            if a:
                school = a
            # 定時制は小学科の「計」と学校の「計」を除く。学級数は学科の先頭行にある
            if b == "計" or c == "計" or r[7] is None or not school:
                continue
            add(d, (full(school), part), students=n(r[7]), classes=n(r[8]))
    return d


def cross_check_list(d):
    """同じ基準日の別の資料（学校一覧）の学校ごとの値と比べる"""
    ws = openpyxl.load_workbook(os.path.join(DL, R8_LIST), data_only=True).worksheets[2]
    school, got = "", {}
    for r in ws.iter_rows(min_row=19, values_only=True):
        a = txt(r[0])
        if a.startswith("（私立）"):
            break
        campus = ""
        if a.endswith("高"):
            school = a[:-1]
        elif a:
            campus = a
        if r[6] is None and r[7] is None and r[8] is None:
            continue
        for course, cls, stu in (("全日制", r[4], r[6]), ("定時制", r[5], r[7]), ("通信制", None, r[8])):
            if n(stu):
                add(got, (full(school, campus), course), students=stu, classes=n(cls))
    check("学校ごとの生徒数（2資料の照合・行数）", {k: v["students"] for k, v in got.items()} == {k: v["students"] for k, v in d.items()} and len(got), len(d))
    check("学校ごとの学級数（全日制・定時制、2資料の照合）", all(got[k]["classes"] == v["classes"] for k, v in d.items() if k[1] != "通信制"), True)


def r7_extra():
    wb = openpyxl.load_workbook(os.path.join(DL, R7_DETAIL), data_only=True)
    d = {}
    ws = wb["●(6)①県立高校生徒数"]
    school = campus = ""
    for r in ws.iter_rows(min_row=6, values_only=True):
        a, b, c, dd = (txt(x) for x in r[:4])
        if a.startswith("合計"):
            check("R7全日制 男・女・計・学級数", tuple(sum(v[k] for v in d.values()) for k in ("male", "female", "students", "classes")),
                  (r[13], r[14], r[15], r[16]))
            break
        if a:
            school, campus = a, ""
        if b:
            campus = b
        if c == "計" or dd == "計" or r[15] is None:
            continue
        add(d, (full(school, campus), "全日制"), male=n(r[13]), female=n(r[14]), students=n(r[15]), classes=n(r[16]))
    ws = wb["●(6)②③県立高校生徒数"]
    school = ""
    for r in ws.iter_rows(min_row=6, max_row=14, values_only=True):
        a = txt(r[0])
        if a == "合計":
            got = tuple(sum(v[k] for (_, co), v in d.items() if co == "定時制") for k in ("male", "female", "students", "classes"))
            check("R7定時制 男・女・計・学級数", got, (r[14], r[15], r[16], r[17]))
            break
        school = a or school
        add(d, (full(school), "定時制"), male=n(r[14]), female=n(r[15]), students=n(r[16]), classes=n(r[17]))
    # 通信制は年齢別の表の「男」「女」の行の計（AG列）。佐賀北の普通科と被服科
    sex = [(txt(r[20]), r[32]) for r in ws.iter_rows(min_row=7, max_row=12, values_only=True)]
    male, female = (sum(v for k, v in sex if k == s) for s in ("男", "女"))
    check("R7通信制 計", male + female, ws["AG15"].value)
    d[(full("佐賀北"), "通信制")] = {"male": male, "female": female, "students": male + female}

    ws = wb["●(6)④県立高校教職員"]
    school, part, got = "", "全日制", {}
    for r in ws.iter_rows(min_row=8, values_only=True):
        b, c = txt(r[1]), txt(r[2]).strip("（）")
        if b == "（定時制）":
            part = "定時制"
        elif b == "（通信制）":
            part = "通信制"
        elif b == "合計":
            check(f"R7{part} 本務教員数", sum(v for (_, co), v in got.items() if co == part), r[14])
        elif r[14] is not None:
            school = school if b in ("", "実業") else b
            campus = {"大手門": "大手門学舎", "嬉野": "嬉野校舎", "商業": "商業科キャンパス" if school == "白石" else ""}.get(c, "")
            key = (full("伊万里実業" if school == "伊万里" and c else school, campus), part)
            got[key] = got.get(key, 0) + r[14]
    for k, v in got.items():
        d[k]["teachers"] = v
    return d


def admissions():
    doc = fitz.open(os.path.join(DL, ADM))
    out, tables = [], [t.extract() for i in (0, 1) for t in doc[i].find_tables().tables]
    if len(tables) != 3:
        sys.exit("表の数が変わった")
    for ti, rows in enumerate(tables):
        course = "定時制" if ti == 2 else "全日制"
        school = ""
        for r in rows[3:]:
            if r[0] and r[0].replace(" ", "") == "合計":
                mine = [o for o in out if o["course"] == course]
                got = tuple(sum(o[k] or 0 for o in mine) for k in ("capacity", "recruit", "applicants"))
                check(f"入試{course} 定員・募集人員・志願者数", got, tuple(int(r[i].replace(",", "")) for i in (3, 5, 11)))
                continue
            school = txt(r[1]) or school
            dept = "・".join(txt(x) for x in r[2].split("\n"))
            cap, rec, app = (int(r[i]) if r[i] else None for i in (3, 5, 11))
            if rec is None:  # くくり募集などで募集人員の欄が上の行と結合：1行にまとめる
                prev = out[-1]
                if prev["school_name"] != full(school) or app is not None:
                    sys.exit(f"結合の形が想定外：{school} {dept}")
                prev["department_or_course"] += "・" + dept
                prev["capacity"] += cap or 0
                continue
            if cap is None:  # 唐津青翔：定員80が2学科で結合（募集人員・志願者数は別）。1行にまとめる
                prev = out[-1]
                if prev["school_name"] != full(school):
                    sys.exit(f"結合の形が想定外：{school} {dept}")
                prev["department_or_course"] += "・" + dept
                prev["recruit"] += rec
                prev["applicants"] += app
                continue
            out.append({"school_name": full(school), "course": course, "department_or_course": dept,
                        "capacity": cap, "recruit": rec, "applicants": app})
    return out


def write(name, cols, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, cols, lineterminator="\n", restval="")
        w.writeheader()
        w.writerows(rows)


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(MASTER, encoding="utf-8-sig", newline="") as f:
        master = [r["school_name"] for r in csv.DictReader(f)
                  if r["prefecture_code"] == "41" and r["establishment_type"] == "公立" and r["school_type"] == "高等学校"
                  and r["school_name"].startswith("佐賀県立")]
    idx = lambda k: (master.index(k[0]), ORDER[k[1]])
    lst, extra, adm = r8_school_list(), r7_extra(), admissions()
    cross_check_list(lst)
    names = {k[0] for k in lst}
    print("台帳", len(master), "school_list", len(names), "一致", len(names & set(master)),
          "台帳だけ", set(master) - names, "資料だけ", names - set(master))
    print("入試の学校数", len({o["school_name"] for o in adm}), "行", len(adm),
          "台帳に無い", {o["school_name"] for o in adm} - set(master))
    write("school_list.csv", ["school_name", "course", "students", "male", "female", "teachers", "classes"],
          [{"school_name": k[0], "course": k[1], **lst[k]} for k in sorted(lst, key=idx)])
    write("admissions.csv", ["school_name", "course", "department_or_course", "capacity", "recruit", "applicants"], adm)
    write("extra.csv", ["school_name", "course", "as_of", "students", "male", "female", "teachers", "classes"],
          [{"school_name": k[0], "course": k[1], "as_of": "2025-05-01", **extra[k]} for k in sorted(extra, key=idx)])


if __name__ == "__main__":
    main()
