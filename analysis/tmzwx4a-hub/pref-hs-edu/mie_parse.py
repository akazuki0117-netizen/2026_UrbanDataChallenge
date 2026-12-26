"""三重県の公表資料（dl/）から、県立高校の学校ごとの数値を読み取って out/ の CSV にする。
実行: python -I -X utf8 parse.py
要るもの: Python 3、PyMuPDF
名簿からは学校名と生徒数・学級数・教員数の位置の文字だけを取り出す（他の欄は使わない）。
"""
import csv
import os
import re
import sys

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
MEIBO = os.path.join(DL, "001153698.pdf")
ADM = os.path.join(DL, "001243656.pdf")
MASTER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
errors = []


def check(label, got, want):
    if got != want:
        errors.append(f"{label}: 読み取り {got} / 資料 {want}")
    else:
        print(f"一致 {label}: {got}")


def full_name(short):
    m = re.match(r"(南伊勢)（?(度会校舎|南勢校舎)）?$", short)
    if m:
        return f"三重県立{m[1]}高等学校　{m[2]}"
    m = re.match(r"(熊野青藍)(.+校舎)$", short)
    if m:
        return f"三重県立{m[1]}高等学校{m[2]}"
    return f"三重県立{short}高等学校"


def num(s):
    s = s.replace(",", "")
    return int(s) if s.isdigit() else ""


# ---------- 学校名簿（高等学校の 3 ページ） ----------
def parse_meibo():
    doc = fitz.open(MEIBO)
    school, extra, totals = [], [], {}
    course = None
    for pi in (31, 32, 33):
        chars = []
        for b in doc[pi].get_text("rawdict")["blocks"]:
            for ln in b.get("lines", []):
                for sp in ln["spans"]:
                    for c in sp["chars"]:
                        if c["c"].strip():
                            x0, y0, x1, y1 = c["bbox"]
                            chars.append(((x0 + x1) / 2, (y0 + y1) / 2, c["c"]))
        lines = []  # [y, chars]
        for c in sorted(chars, key=lambda c: c[1]):
            if lines and c[1] - lines[-1][0] <= 3:
                lines[-1][1].append(c)
            else:
                lines.append([c[1], [c]])
        col = lambda cs, a, b: "".join(t for x, _, t in sorted(cs) if a <= x < b)
        rows = []  # 数のある行
        digits = []  # 右の3欄の文字だけで行を作る（ほかの欄の小さい字で行がずれないように）
        for c in sorted((c for c in chars if 495 <= c[0] < 580 and c[2] in "0123456789,－"), key=lambda c: c[1]):
            if digits and c[1] - digits[-1][0] <= 4:
                digits[-1][1].append(c)
            else:
                digits.append([c[1], [c]])
        heads = [(y, "".join(t for _, _, t in sorted(cs))) for y, cs in lines]
        for y, cs in digits:
            course_at = None
            for hy, head in heads:
                if hy < y and head[:1] in "アイウエ":
                    for key, val in (("全日制専攻科", "専攻科"), ("定時制", "定時制"), ("通信制", "通信制"), ("全日制", "全日制")):
                        if key in head:
                            course_at = val
                            break
            nums = (col(cs, 495, 524), col(cs, 524, 549), col(cs, 549, 580))
            if re.fullmatch(r"[\d,]+", nums[0]):
                rows.append((y, course_at or course, nums))
                course = course_at or course
        # 学校名の欄（2段に折り返す名前は、近い行にまとめる）
        names = {i: [] for i in range(len(rows))}
        for x, y, t in chars:
            if 33 <= x < 94:
                i = min(range(len(rows)), key=lambda i: abs(rows[i][0] - y))
                if abs(rows[i][0] - y) <= 8:
                    names[i].append((round(y / 4), x, t))
        for i, (y, crs, (st, cl, te)) in enumerate(rows):
            name = "".join(t for _, _, t in sorted(names[i]))
            rec = (num(st), num(cl), num(te))
            if name == "計":
                totals[crs] = rec
                continue
            r = {"school_name": full_name(name), "course": crs, "students": rec[0], "male": "", "female": "",
                 "teachers": rec[2], "classes": rec[1]}
            (extra if crs == "専攻科" else school).append(r)
    for crs, rows in (("全日制", school), ("定時制", school), ("通信制", school), ("専攻科", extra)):
        rs = [r for r in rows if r["course"] == crs]
        got = tuple(sum(r[k] or 0 for r in rs) for k in ("students", "classes", "teachers"))
        check(f"名簿 {crs} {len(rs)}行 (生徒, 学級, 教員)", got, totals.get(crs))
    return school, extra


# ---------- 後期選抜 志願状況（最終） ----------
def parse_adm():
    doc = fitz.open(ADM)
    out, course, grand = [], "全日制", {}
    for pi in range(4):
        words = [((w[0] + w[2]) / 2, (w[1] + w[3]) / 2, w[0], w[4].strip()) for w in doc[pi].get_text("words") if w[4].strip()]
        for w in list(words):
            m = re.match(r"(熊野青藍|南伊勢)?(.+?校舎)(.+)$", w[3])
            if m:  # 学校名・校舎名・学科名が1語になっている
                words.remove(w)
                words += [(110, w[1], 100, m[2]), (170, w[1], 157, m[3])]
                if m[1]:
                    words.append((70, w[1], 60, m[1]))
        lines = []
        for w in sorted(words, key=lambda w: w[1]):
            if lines and w[1] - lines[-1][0] <= 2.5:
                lines[-1][1].append(w)
            else:
                lines.append([w[1], [w]])
        block = []
        for y, ws in lines:
            ws.sort()
            text = re.sub(r"\s", "", "".join(w[3] for w in ws))
            if "通信制課程" in text:
                course, block = "通信制", []
                continue
            if "定時制課程" in text:
                course, block = "定時制", []
                continue
            if "志願者数" in text:
                block = []
                continue
            vals = lambda a, b: [num(w[3]) for w in ws if a <= w[0] < b and num(w[3]) != ""]
            if text.startswith("学校計") or text.startswith("総計"):
                c, r, a = vals(300, 365), vals(435, 475), vals(490, 530)
                total = (c[0] if c else "", r[0] if r else 0, a[0] if a else 0)
                if text.startswith("総"):
                    grand[course] = total
                else:
                    flush(out, block, course, total)
                    block = []
                continue
            block.append((y, ws))
    for crs, total in grand.items():
        rs = [r for r in out if r["course"] == crs]
        got = tuple(sum(r[k] or 0 for r in rs) for k in ("capacity", "recruit", "applicants"))
        check(f"入試 {crs} {len(rs)}行 (定員, 後期募集, 志願者)", got, total)
    check("入試の総計の行がある課程", sorted(grand), sorted(["全日制", "定時制", "通信制"]))
    return out


def flush(out, block, course, total):
    """1校分の行。くくり募集は、学科ごとの小さい定員欄を足して大きい定員欄になる並びを1行にする"""
    school, campus, depts, merged, nums = "", "", [], [], []
    autumn = None
    for y, ws in block:
        sch = "".join(w[3] for w in ws if w[2] < 90)
        cam = "".join(w[3] for w in ws if 90 <= w[2] < 150)
        school = school or sch
        dept = "".join(w[3] for w in ws if 150 <= w[2] < 270 and num(w[3]) == "")
        small = [num(w[3]) for w in ws if 265 <= w[0] < 300 and num(w[3]) != ""]
        big = [num(w[3]) for w in ws if 300 <= w[0] < 365 and num(w[3]) != ""]
        rec = [num(w[3]) for w in ws if 435 <= w[0] < 475 and num(w[3]) != ""]
        app = [num(w[3]) for w in ws if 490 <= w[0] < 530 and num(w[3]) != ""]
        mark = next((w for w in ws if "秋期" in w[3]), None)
        if mark:
            m = re.search(r"秋期[）)](\d+)", mark[3])
            after = [num(w[3]) for w in ws if mark[0] < w[0] < 365 and num(w[3]) != ""]
            if m or after:  # 通信制: 同じ行に人数
                autumn = int(m[1]) if m else after[0]
                if not m:
                    big.remove(autumn)
            else:  # 定時制: 次の行に人数
                autumn = -1
        elif autumn == -1 and big and not dept:
            autumn, big = big[0], []
        if dept:
            if cam:
                campus = cam
            depts.append({"y": y, "name": dept, "campus": campus, "small": small[0] if small else None,
                          "cap": big[0] if big and not small else (small[0] if small else ""), "rec": "", "app": ""})
            if big and small:
                merged.append((y, big[0]))
        elif big:
            merged.append((y, big[0]))
        nums.append((y, rec[0] if rec else "", app[0] if app else ""))
    groups, pool = [], [d for d in depts if d["small"] is not None]
    for y, cap in merged:
        g = []
        while pool and sum(d["small"] for d in g) < cap:
            g.append(pool.pop(0))
        if sum(d["small"] for d in g) != cap:
            errors.append(f"くくり募集の定員が合わない: {school}")
        groups.append((y, cap, g))
    grouped = {id(d) for _, _, g in groups for d in g}
    rows = []
    for d in depts:
        if id(d) in grouped:
            continue
        near = [n for n in nums if abs(n[0] - d["y"]) <= 2.5]
        rows.append((d["y"], d["campus"], d["name"], d["cap"], near[0][1] if near else "", near[0][2] if near else ""))
    for y, cap, g in groups:
        near = [n for n in nums if abs(n[0] - y) <= 3.5 and n[1] != ""]
        rows.append((g[0]["y"], g[0]["campus"], "／".join(d["name"] for d in g), cap,
                     near[0][1] if near else "", near[0][2] if near else ""))
    if autumn is not None:
        rows.append((10 ** 6, "", "（秋期入学者選抜の募集分）", autumn, "", ""))
    rows.sort(key=lambda r: r[0])
    for _, camp, dept, cap, rec, app in rows:
        out.append({"school_name": full_name(school + camp), "course": course, "department_or_course": dept,
                    "capacity": cap, "recruit": rec, "applicants": app})
    mine = out[-len(rows):]
    got = tuple(sum(r[k] or 0 for r in mine) for k in ("capacity", "recruit", "applicants"))
    if got != total:
        errors.append(f"学校計が合わない: {school} {course} 読み取り {got} / 資料 {total}")


def write(name, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    school, extra = parse_meibo()
    adm = parse_adm()
    with open(MASTER, encoding="utf-8-sig") as f:
        ledger = {r["school_name"] for r in csv.DictReader(f)
                  if r["school_name"].startswith("三重県立") and r["school_type"] == "高等学校" and r["establishment_type"] == "公立"}
    for label, rows in (("school_list", school), ("admissions", adm)):
        names = {r["school_name"] for r in rows}
        print(f"{label}: {len(names)}校 {len(rows)}行 / 台帳 {len(ledger)}校, 一致 {len(names & ledger)}")
        print("  台帳にだけ:", sorted(ledger - names))
        print("  資料にだけ:", sorted(names - ledger))
    if errors:
        sys.exit("\n".join(errors))
    os.makedirs(OUT, exist_ok=True)
    write("school_list.csv", school)
    write("admissions.csv", adm)
    write("extra.csv", [{"school_name": r["school_name"], "course": "全日制専攻科", "students": r["students"],
                         "classes": r["classes"], "teachers": r["teachers"]} for r in extra])


main()
