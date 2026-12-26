"""福岡県の公表資料（dl/）から out/ の CSV を作り直す。
実行：python -I -X utf8 parse.py    要るもの：PyMuPDF(fitz)、openpyxl
"""
import collections
import csv
import io
import os
import re
import sys
import unicodedata
import warnings
import zipfile

import fitz
import openpyxl

warnings.filterwarnings("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
BRANCH = "福岡県立嘉穂総合高等学校嘉麻市立大隈城山校"  # 台帳の学校名そのまま。便覧では「◎大隈城山校」、志願状況では「※嘉穂総合」（定時制）


def full(short):
    return short if short == BRANCH else f"福岡県立{short}高等学校"


def clean(s):
    return re.sub(r"\s", "", str(s or "")).replace("\ue5b7", "猷")


def dept(s):
    s = unicodedata.normalize("NFKC", re.sub(r"[★◆※]", "", s or ""))
    return re.sub(r"\s+", " ", s.replace("\n", " ")).strip()


def num(s):
    s = re.sub(r"[,<>\s]", "", str(s if s is not None else ""))
    return int(s) if s.isdigit() else None


def check(label, got, want):
    print(f"{label}：読み取り {got} / 資料 {want} → {'一致' if got == want else '不一致'}")


# ---- 教育便覧（学校一覧・県立） ----
def binran():
    outer = zipfile.ZipFile(os.path.join(DL, "8.zip"))
    inner = zipfile.ZipFile(io.BytesIO(outer.read(outer.infolist()[0])))
    names = {i.filename: i.filename.encode("cp437", "replace").decode("cp932", "replace") for i in inner.infolist()}
    target = next(k for k, v in names.items() if v.endswith("(5)高等学校.xlsx"))
    ws = openpyxl.load_workbook(io.BytesIO(inner.read(target)), data_only=True)["県立高校"]
    rows, extra, school, cur, senko = [], [], "", None, False
    for r in ws.iter_rows(values_only=True):
        r = list(r) + [None] * 14
        name, course = clean(r[1]), clean(r[4])
        if name and name.startswith("◎大隈"):
            school = BRANCH
        elif name and not any(t in name for t in ("学校", "高等", "学校名", "◎")):
            school = name
        if course in ("全", "定", "通"):
            cur = {"school_name": full(school), "course": {"全": "全日制", "定": "定時制", "通": "通信制"}[course],
                   "students": num(r[8]), "male": "", "female": "", "teachers": num(r[13]), "classes": num(r[7])}
            rows.append(cur)
            extra.append({"school_name": cur["school_name"], "course": cur["course"],
                          "grade1": num(r[9]), "grade2": num(r[10]), "grade3": num(r[11]), "grade4": num(r[12]),
                          "advanced_course_students": 0})
            senko = False
        elif "専攻科" in clean(r[6]):
            senko = True
        elif senko and num(r[8]) is not None and clean(r[6]):
            extra[-1]["advanced_course_students"] += num(r[8])
    return rows, extra


# ---- 全日制の確定志願者数 ----
def adm_full():
    doc = fitz.open(os.path.join(DL, "806459_62802786_misc.pdf"))
    groups, total = [], None  # 学校ごとに [学校名, 学校の行, 学科の行の並び]
    for page in doc:
        for tb in page.find_tables().tables:
            for r in tb.extract():
                head = r[0]
                if head is None:
                    if groups and r[1] is not None:
                        groups[-1][2].append(r)
                    continue
                first = head.split("\n")[0]
                if clean(first).startswith("県立合計"):
                    total = (num(r[2]), num(r[5]), num(r[8]))
                elif "学 校 名" not in first:
                    groups.append([clean(re.sub(r"\s*計$", "", first)), r, []])
    out, naitei = [], []
    for school, top, subs in groups:
        merged = []  # ※★ の付く行（くくり募集）は1つにまとめる
        for r in (subs or [top]):
            mark = next((m for m in "※★" if m in (r[1] or "")), None)
            item = {"d": [dept(r[1])], "cap": num(r[2]), "app": num(r[5]), "nai": num(r[8]), "mark": mark}
            if mark and merged and merged[-1]["mark"] == mark:
                p = merged[-1]
                p["d"] += item["d"]
                for k in ("cap", "app", "nai"):
                    if item[k] is not None:
                        p[k] = item[k] if p[k] is None else p[k] + (item[k] if k == "cap" else 0)
            else:
                merged.append(item)
        got = (sum(m["cap"] for m in merged), sum(m["app"] for m in merged))
        if got != (num(top[2]), num(top[5])):
            sys.exit(f"{school}：学科の和 {got} が学校の計と合わない")
        for m in merged:
            base = {"school_name": full(school), "course": "全日制", "department_or_course": "・".join(m["d"])}
            out.append({**base, "capacity": m["cap"], "recruit": "", "applicants": m["app"]})
            naitei.append({**base, "recommend_accepted": m["nai"]})
    check("全日制 学校数", len(groups), 90)
    check("全日制 定員・志願者・内定者", (sum(o["capacity"] for o in out), sum(o["applicants"] for o in out),
                                         sum(n["recommend_accepted"] or 0 for n in naitei)), total)
    return out, naitei


# ---- 定時制（学年制） ----
def adm_part():
    doc = fitz.open(os.path.join(DL, "806459_62802782_misc.pdf"))
    out, total = [], None
    for r in doc[0].find_tables().tables[0].extract():
        head = clean(r[0])
        if head == "県立計":
            total = (num(r[2]), num(r[5]))
        elif r[1] and r[0] and head != "学校名":
            school = BRANCH if head.startswith("※") else head
            out.append({"school_name": full(school), "course": "定時制", "department_or_course": dept(r[1]),
                        "capacity": num(r[2]), "recruit": "", "applicants": num(r[5])})
    pref = [o for o in out if o["school_name"] != full(BRANCH)]
    check("定時制 県立計 定員・志願者", (sum(o["capacity"] for o in pref), sum(o["applicants"] for o in pref)), total)
    return out


# ---- 定時制単位制（Ⅱ期） ----
def adm_credit():
    doc = fitz.open(os.path.join(DL, "806459_62802783_misc.pdf"))
    tables = [t.extract() for p in doc for t in p.find_tables().tables]
    tables = [t for t in tables if t[0][0] == "部"]  # 参考の内訳表は除く
    out = []
    for school, t in zip(["ひびき", "博多青松", "大牟田北", "西田川"], tables):
        rows, part, total = [], "", None
        for r in t[3:]:
            if r[0]:
                m = re.search(r"[ⅠⅡⅢ]部", r[0])
                part = m.group() if m else "合計"
            if part == "合計":
                if school != "博多青松" or r[1] is None:
                    total = (num(r[2]), num(r[5]))
                continue
            if r[1] is None:  # 部ごとの計
                continue
            rows.append({"school_name": full(school), "course": "定時制", "department_or_course": f"{part} {dept(r[1])}",
                         "capacity": num(r[2]), "recruit": "", "applicants": num(r[5])})
        check(f"定時制単位制 {school} 定員・志願者", (sum(o["capacity"] for o in rows), sum(o["applicants"] for o in rows)), total)
        out += rows
    return out


def write(name, rows):
    with io.open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    os.makedirs(OUT, exist_ok=True)
    sl, extra = binran()
    full_time, naitei = adm_full()
    adm = full_time + adm_part() + adm_credit()

    tot = collections.Counter()
    for r in sl:
        if r["school_name"] != full(BRANCH):  # 便覧の集計では大隈城山校は市立
            tot[r["course"]] += r["students"]
    for c, want in (("全日制", 61196), ("定時制", 3454), ("通信制", 1678)):
        check(f"生徒数 県立 {c}", tot[c], want)
    check("専攻科（生徒数に含めない）", sum(e["advanced_course_students"] for e in extra), 59)
    for e, s in zip(extra, sl):
        if sum(e[f"grade{i}"] or 0 for i in range(1, 5)) not in (0, s["students"]):
            print("学年の和が生徒数と違う：", s["school_name"], s["course"])
    print("教員数の和（大隈城山校を除く）：", sum(r["teachers"] for r in sl if r["school_name"] != full(BRANCH)))
    print("学級数の和：", sum(r["classes"] or 0 for r in sl))

    with io.open(MASTER, encoding="utf-8-sig") as f:
        master = {x["school_name"] for x in csv.DictReader(f) if x["prefecture_code"] == "40" and x["school_type"] == "高等学校"
                  and x["establishment_type"] == "公立" and x["school_name"].startswith("福岡県立")}
    for label, rows in (("school_list", sl), ("admissions", adm)):
        names = {r["school_name"] for r in rows}
        print(f"{label}：{len(names)}校・{len(rows)}行／台帳 {len(master)}校・一致 {len(names & master)}")
        print("  台帳のみ", sorted(master - names), "資料のみ", sorted(names - master))

    write("school_list.csv", sl)
    write("admissions.csv", adm)
    write("extra.csv", extra)
    write("extra_recommend.csv", naitei)


if __name__ == "__main__":
    main()
