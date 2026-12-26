"""兵庫県の令和8年度の公表資料（dl_r8/）から out/ の CSV を作り直す。実行：python -I -X utf8 parse.py
要るもの：PyMuPDF、openpyxl。生徒数の .xls は Excel の既定の保護が掛かっていて xlrd で開けないので、
Excel（Windows）で開いて .xlsx に保存し直したものを読む（無ければ自動で作る）。ネットには接続しない。"""
import csv
import glob
import os
import subprocess
import sys

import fitz
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(HERE, "dl_r8")
OUT = os.path.join(HERE, "out")
XLSX = os.path.join(DL, "r8_seito_converted.xlsx")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")


def one(pattern):
    found = glob.glob(os.path.join(glob.escape(DL), pattern))
    if len(found) != 1:
        sys.exit(f"資料が1つに決まらない：{pattern} {found}")
    return found[0]


def full(name):
    return f"兵庫県立{name}高等学校"


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない {label}：資料 {want}・読み取り {got}")
    print(f"一致 {label}：{got}")


def convert():
    """マクロを無効にし、読み取り専用で開いて .xlsx に保存する"""
    ps = ("$ErrorActionPreference='Stop';$x=New-Object -ComObject Excel.Application;"
          "try{$x.DisplayAlerts=$false;$x.AutomationSecurity=3;"
          "$w=$x.Workbooks.Open($env:HY_SRC,0,$true,[Type]::Missing,'no-password');"
          "$w.SaveAs($env:HY_DST,51,'');$w.Close($false)}finally{$x.Quit()}")
    env = dict(os.environ, HY_SRC=one("*.xls"), HY_DST=XLSX)
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], env=env, check=True)


def school_list():
    if not os.path.exists(XLSX):
        convert()
    ws = openpyxl.load_workbook(XLSX, data_only=True)["簡易版"]  # 表示されているシートだけを読む
    check("基準日の表記", ws.oddHeader.left.text, "令和８年５月１日現在高等学校在籍生徒数")
    v = lambda r, c: ws.cell(r, c).value
    text = lambda r, c: str(v(r, c) or "").strip()
    rows, extra, totals = [], [], {}

    def add(name, course, students, classes):
        rows.append({"school_name": full(name), "course": course, "students": students, "male": "", "female": "",
                     "teachers": "", "classes": classes})

    # 県立全日制：A〜C列と E〜G列
    for c in (1, 5):
        for r in range(4, ws.max_row + 1):
            name = text(r, c)
            if "県立全日制" in name:
                totals["全日制"] = (v(r, c + 1), v(r, c + 2))
            elif name and "地区" not in name and "計" not in name and isinstance(v(r, c + 2), int):
                add(name, "全日制", v(r, c + 2), v(r, c + 1))
    # I〜K列：定時制・通信制・専攻科・中等教育学校・大学附属が縦に並ぶ
    section = "定時制"
    for r in range(4, ws.max_row + 1):
        name = text(r, 9)
        if "通信制" in name and "県立高校" in name:
            section = "通信制"
        elif "専攻科" in name and "県立高校" in name:
            section = "専攻科"
        elif "中等教育" in name:
            section = "中等"
        elif "参考" in name:
            section = "大学"
        elif "県立定時制" in name:
            totals["定時制"] = (v(r, 10), v(r, 11))
        elif "通信制" in name and "計" in name:
            totals["通信制"] = v(r, 10)
        elif name and "計" not in name and section == "通信制" and isinstance(v(r, 10), int):
            add(name, section, v(r, 10), "")  # 通信制は J 列が生徒数で、学級数は無い
        elif name and "計" not in name and name != "学校名" and isinstance(v(r, 11), int):
            if section == "定時制":
                add(name, section, v(r, 11), v(r, 10))
            elif section == "専攻科":
                extra.append({"school_name": full(name), "course": "全日制", "item": "専攻科の生徒数", "value": v(r, 11)})
            elif section == "大学":
                add(name, "全日制", v(r, 11), v(r, 10))
    for course in ("全日制", "定時制"):
        sel = [x for x in rows if x["course"] == course and x["school_name"] != full("大学附属")]
        check(f"{course}（学級数・生徒数）", (sum(x["classes"] for x in sel), sum(x["students"] for x in sel)),
              totals[course])
    check("通信制（生徒数）", sum(x["students"] for x in rows if x["course"] == "通信制"), totals["通信制"])
    return rows, extra


def admissions():
    doc = fitz.open(one("*志願者数.pdf"))
    out, totals = [], {}
    # (ページ, 課程, 定員の列, 募集人員の列, 志願者数の列, 区分)
    pages = [(i, "全日制", None, 2, 4, "全日制") for i in (1, 2, 3, 4)]
    pages += [(8, "定時制", None, 2, 4, "定時制"), (9, "定時制", 2, 3, 5, "多部制")]
    for pi, course, ci, ri, ai, kind in pages:
        school = ""
        for row in doc[pi].find_tables().tables[0].extract():
            cells = [(c or "").replace("\n", "").strip() for c in row]
            name, dept = cells[0].replace(" ", "").replace("　", ""), cells[1]
            if not cells[ri].isdigit():
                continue
            cap = int(cells[ci]) if ci is not None else ""
            vals = (cap, int(cells[ri]), int(cells[ai]))
            if "計" in name:  # 総計の行
                if "学区" not in name:  # 学区別の小計は総計ではない
                    totals[kind] = vals
                continue
            school = name or school
            out.append({"school_name": school, "course": course, "department_or_course": dept,
                        "capacity": cap, "recruit": vals[1], "applicants": vals[2], "kind": kind})
    # 1ページ目の概況の値（全日制・定時制）と、各表の総計の行、読み取りの合計（市立を含む）を比べる
    check("全日制の総計の行", totals["全日制"][1:], (21150, 20567))
    check("多部制の総計の行", totals["多部制"], (920, 305, 137))
    head = doc[0].get_text().split()
    for n in ("21150", "20567", "1560", "738"):
        assert n in head, n
    totals.setdefault("定時制", ("", 1560, 738))  # 定時制の表の計の行は学校名の欄が空のことがある
    for kind, want in totals.items():
        sel = [x for x in out if x["kind"] == kind]
        got = (sum(x["capacity"] for x in sel) if kind == "多部制" else "",
               sum(x["recruit"] for x in sel), sum(x["applicants"] for x in sel))
        check(f"入試{kind}（定員・募集人員・志願者、市立を含む）", got, want)
    doc.close()
    return [{k: (full(v) if k == "school_name" else v) for k, v in x.items() if k != "kind"}
            for x in out
            if not x["school_name"].startswith("市") and x["school_name"] != "姫路市立"]  # 市立は除く


def listed_schools():
    """高等学校一覧の県立（全日制）の学校名だけを読む。電話番号・住所の欄は読まない"""
    doc = fitz.open(one("①*.pdf"))
    names = {full(w[4]) for i in (0, 1) for w in doc[i].get_text("words")
             if 38 <= w[0] < 50 and not w[4].isdigit() and w[4] not in ("高等学校",)
             and not w[4].startswith(("※", "＜", "１")) and "。" not in w[4]}  # 脚注の行を除く
    doc.close()
    return names


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    sl, extra = school_list()
    ad = admissions()
    with open(MASTER, encoding="utf-8-sig") as f:
        ledger = {r["school_name"] for r in csv.DictReader(f)
                  if r["school_name"].startswith("兵庫県立") and r["school_type"] == "高等学校"}
    for label, rows in (("school_list", sl), ("admissions", ad)):
        names = {r["school_name"] for r in rows}
        print(label, len(rows), "行", len(names), "校・台帳", len(ledger), "校のうち一致", len(names & ledger))
        print(" 台帳に無い：", sorted(names - ledger))
        print(" 資料に無い：", sorted(ledger - names))
    listed = listed_schools()
    print("高等学校一覧（全日制の県立）", len(listed), "校。台帳に無い：", sorted(listed - ledger))
    full_names = {x["school_name"] for x in sl if x["course"] == "全日制"}
    print(" 一覧にあって生徒数の全日制に無い：", sorted(listed - full_names))
    print(" 生徒数の全日制にあって一覧に無い：", sorted(full_names - listed))
    write("school_list.csv", sl)
    write("admissions.csv", ad)
    write("extra.csv", extra)


main()
