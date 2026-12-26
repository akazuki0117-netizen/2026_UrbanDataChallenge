"""岡山県の公表資料（PDF 2つ）から、県立高校の学校ごとの CSV を作り直す。

実行：python -X utf8 parse.py   （要るもの：PyMuPDF）
- dl/420028.pdf                  教育行政便覧（令和8年度）… school_list
- dl/1069709_10367503_misc.pdf   令和8年度一般入学者選抜 志願者数 … admissions
校長名・電話番号などは読み取らない。
"""
import csv
import os
import re

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
LIST_PDF = os.path.join(HERE, "dl", "420028.pdf")
ADM_PDF = os.path.join(HERE, "dl", "1069709_10367503_misc.pdf")
OUT = os.path.join(HERE, "out")


def full(name):
    return f"岡山県立{name}高等学校"


def num(s):
    s = s.replace(",", "")
    return int(s) if s.isdigit() else None


def chars(page):
    out = []
    for b in page.get_text("rawdict")["blocks"]:
        for ln in b.get("lines", []):
            for sp in ln["spans"]:
                for c in sp["chars"]:
                    if c["c"].strip():
                        out.append((c["bbox"][0], c["bbox"][1], c["c"]))
    return out


def words(page):
    """(中心x, 上端y, 文字)"""
    return [((w[0] + w[2]) / 2, w[1], w[4]) for w in page.get_text("words")]


def text_in(cs, x0, x1, y0, y1):
    sel = [c for c in cs if x0 <= c[0] < x1 and y0 < c[1] <= y1]
    return "".join(c[2] for c in sorted(sel, key=lambda c: (round(c[1]), c[0])))


# ---------- 学校一覧 ----------

def parse_school_list():
    doc = fitz.open(LIST_PDF)
    rows = []
    # 県立全日制：見開き5組。左ページ＝学校名・生徒数（男）、右ページ＝女・計・学級数・教員数
    for li in (89, 91, 93, 95, 97):
        left, right = doc[li], doc[li + 1]
        lw, rw, cs = words(left), words(right), chars(left)
        ban = [w for w in lw if w[2] == "番"][0]          # 番号の列
        dept = [w for w in lw if w[2] == "学" and 280 < w[0] < 330][0]
        male_x = max(w[0] for w in lw if w[2] == "男")    # 3学年分の後の「計」の男
        head_y = max(w[1] for w in lw if w[2] == "男")
        r_female = [w for w in rw if w[2] == "女" and w[0] < 70][0]
        r_total = [w for w in rw if w[2] == "計" and r_female[0] < w[0] < 90][0]
        r_class = [w for w in rw if w[2] == "数" and r_total[0] < w[0] < 120][0]
        r_tt = [w for w in rw if w[2] == "計" and 370 < w[0] < 430]
        tx = max(w[0] for w in r_tt)                                   # 教員数の「計」の「計」
        ends = sorted(w[1] for w in lw if w[2] == "計" and abs(w[0] - (ban[0] + 268)) < 30 and w[1] > head_y)
        prev = head_y + 5
        senkos = [w[1] for w in lw if "専攻科" in w[2] and w[1] > head_y]  # ［専攻科］の行（計の行の下）
        for y in ends:
            def at(ws, x, y=y, tol=9):
                v = [num(w[2]) for w in ws if abs(w[0] - x) <= tol and abs(w[1] - y) < 3 and num(w[2]) is not None]
                return v[0] if v else 0
            sy = next((v for v in senkos if 0 < v - y < 20), None)
            end = y if sy is None else sy
            name = re.sub(r"[〒〔\[\]専攻科]", "", text_in(cs, ban[0] + 8, ban[0] + 62, prev, y))
            tl = sorted((w[1], num(w[2])) for w in rw
                        if abs(w[0] - tx) <= 9 and prev < w[1] <= y + 3 and num(w[2]) is not None)
            row_ = {"school_name": full(name), "course": "全日制", "students": at(rw, r_total[0]),
                    "male": at(lw, male_x), "female": at(rw, r_female[0]),
                    "teachers": tl[0][1], "classes": at(rw, r_class[0])}
            if sy is not None:  # 専攻科は計の行に含まれないので足す
                for k, ws_, x in (("students", rw, r_total[0]), ("male", lw, male_x),
                                  ("female", rw, r_female[0]), ("classes", rw, r_class[0])):
                    row_[k] += at(ws_, x, sy)
            rows.append(row_)
            prev = end + 3
    # 定時制（県立は烏城の1校）
    lw, rw = words(doc[105]), words(doc[106])
    y = min(w[1] for w in lw if w[2] == "計" and w[1] > 200 and 260 < w[0] < 340)
    nums = [num(w[2]) for w in sorted(lw) if abs(w[1] - y) < 3 and num(w[2]) is not None]
    male, female = nums[-2], nums[-1]
    rn = [num(w[2]) for w in sorted(rw) if abs(w[1] - y) < 3 and num(w[2]) is not None]
    total, classes = rn[0], rn[1]
    tx = max(w[0] for w in rw if w[2] == "計" and 370 < w[0] < 430 and w[1] < y)   # 教員数の「計」の「計」
    teachers = min((w[1], num(w[2])) for w in rw if abs(w[0] - tx) <= 9 and 150 < w[1] <= y and num(w[2]) is not None)[1]
    rows.append({"school_name": full("烏城"), "course": "定時制", "students": total, "male": male,
                 "female": female, "teachers": teachers, "classes": classes})
    # 通信制（岡山操山）：右ページ下の「在籍者数・教員数」の表。学級数は資料に無い
    rw = words(doc[110])
    y = max(w[1] for w in rw if w[2].replace(",", "") == "1130")
    v = [num(w[2]) for w in sorted(rw) if abs(w[1] - y) < 3 and num(w[2]) is not None]
    rows.append({"school_name": full("岡山操山"), "course": "通信制", "students": v[2], "male": v[0],
                 "female": v[1], "teachers": v[3], "classes": ""})
    doc.close()
    return rows


# ---------- 志願状況 ----------

# くくり募集（波かっこで募集人員・志願者数がまとめて書かれた学科）。資料の表の見た目から指定
GROUPS = {
    "岡山一宮": ["普通", "理数"],
    "西大寺": ["普通", "国際情報"],
    "東岡山工業": ["機械", "電子機械", "電気"],
    "岡山東商業": ["ビジネス創造", "情報ビジネス"],
    "倉敷中央": ["普通", "普通＜子ども＞", "普通＜健康スポーツ＞"],
    "玉島": ["普通", "理数"],
    "倉敷商業": ["商業", "国際経済", "情報処理"],
    "津山": ["普通", "理数"],
    "津山商業": ["地域ビジネス", "情報ビジネス"],
}


def school_edges(page):
    """学校の区切りの横線（表の左端から引かれた線）のy"""
    ys = []
    for g in page.get_drawings():
        for it in g["items"]:
            if it[0] == "re" and it[1].height < 1.5 and it[1].x0 < 85 and it[1].width > 300:
                ys.append(it[1].y0)
    return sorted(set(round(y, 1) for y in ys))


def parse_admissions():
    doc = fitz.open(ADM_PDF)
    out = []
    # 県立全日制：3〜6ページ。県立定時制：6ページの「（県立定時制）」
    for pi in (2, 3, 4, 5):
        page = doc[pi]
        ws, cs = words(page), chars(page)
        a = min((w for w in ws if w[2] == "(A)"), key=lambda w: w[1])
        ax = a[0]
        edges = [y for y in school_edges(page) if y > a[1] + 3]
        edges = [a[1] + 8] + edges
        if pi == 5:  # 県立全日制の計の行より下は別の表
            stop = min(w[1] for w in ws if w[2] == "計")
            edges = [y for y in edges if y < stop]
        for y0, y1 in zip(edges, edges[1:]):
            name = text_in(cs, ax - 170, ax - 113, y0 - 2, y1 - 2)
            if not name:
                continue
            block = [w for w in ws if y0 - 2 < w[1] <= y1 - 2]

            def col(dx):
                return [(w[1], w[2]) for w in block
                        if abs(w[0] - (ax + dx)) <= 14 and (num(w[2]) is not None or w[2] == "－")]
            cap, rec, app = col(18), col(118), col(168)
            spec = col(68)
            lines = []  # 学科名の行
            for y in sorted(set(round(c[1]) for c in cs if ax - 113 <= c[0] < ax - 24 and y0 - 2 < c[1] <= y1 - 2)):
                if lines and y - lines[-1] <= 3:
                    continue
                lines.append(y)
            depts = [(y, text_in(cs, ax - 113, ax - 24, y - 3, y + 3)) for y in lines]
            group = GROUPS.get(name, [])
            members = [(y, d) for y, d in depts if d in group]
            if group and len(members) != len(group):
                raise SystemExit(f"くくり募集の学科が見つからない：{name} {depts}")

            def one(values, y, lo=None, hi=None):
                lo, hi = (y - 4, y + 4) if lo is None else (lo, hi)
                v = [t for yy, t in values if lo <= yy <= hi]
                return v

            done = False
            for y, d in depts:
                if d in group:
                    if done:
                        continue
                    done = True
                    lo, hi = members[0][0] - 4, members[-1][0] + 4
                    c = [num(t) for t in one(cap, y, lo, hi) if num(t) is not None]
                    r = one(rec, y, lo, hi)
                    p = one(app, y, lo, hi)
                    if len(r) != 1 or len(p) != 1:
                        raise SystemExit(f"くくり募集の値が読めない：{name} {r} {p}")
                    out.append(row(name, "全日制", "・".join(group), sum(c), r[0], p[0]))
                else:
                    c, r, p, s = one(cap, y), one(rec, y), one(app, y), one(spec, y)
                    if not (c or r or p or s):
                        continue  # 系列名などの行
                    if not (c and r and p):
                        raise SystemExit(f"学科の行が読めない：{name} {d} {y} {c} {r} {p}")
                    out.append(row(name, "全日制", d, num(c[0]), r[0], p[0]))
    # 県立定時制（烏城）
    ws = words(doc[5])
    head = [w[1] for w in ws if w[2] == "（県立定時制）"][0]
    a = min((w for w in ws if w[2] == "(A)" and w[1] > head), key=lambda w: w[1])
    end = min(w[1] for w in ws if w[2] == "計" and w[1] > a[1])
    got = []
    for y in sorted(set(w[1] for w in ws if a[1] + 8 < w[1] < end - 3 and abs(w[0] - (a[0] + 18)) <= 14 and num(w[2]) is not None)):
        v = {dx: [w[2] for w in ws if abs(w[1] - y) < 4 and abs(w[0] - (a[0] + dx)) <= 14] for dx in (18, 118, 168)}
        got.append((v[18][0], v[118][0], v[168][0]))
    if len(got) != 2:
        raise SystemExit(f"烏城の行が読めない：{got}")
    for d, (c, r, p) in zip(("普通（昼間部）", "普通（夜間部）"), got):
        out.append(row("烏城", "定時制", d, num(c), r, p))
    doc.close()
    return out


def row(name, course, dept, cap, rec, app):
    return {"school_name": full(name), "course": course, "department_or_course": dept, "capacity": cap,
            "recruit": "" if num(rec) is None else num(rec), "applicants": "" if num(app) is None else num(app)}


def total(rows, key):
    return sum(r[key] or 0 for r in rows)


def check(label, got, want):
    print(("一致" if got == want else "不一致"), label, "読み取り", got, "資料", want)


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    sl = parse_school_list()
    ad = parse_admissions()
    z = [r for r in sl if r["course"] == "全日制"]
    print("学校一覧", len(sl), "行", len({r["school_name"] for r in sl}), "校")
    for r in sl:
        if r["male"] + r["female"] != r["students"]:
            print("男女の和が合わない", r)
    check("全日制 生徒・男・女・学級（専攻科を含む）", [total(z, k) for k in ("students", "male", "female", "classes")], [29522, 14794, 14728, 822])
    check("全日制 本務教員", total(z, "teachers"), 2451)
    t = [r for r in sl if r["course"] == "定時制"][0]
    check("定時制 生徒・男・女・学級・本務教員", [t[k] for k in ("students", "male", "female", "classes", "teachers")], [380, 155, 225, 17, 45])
    az = [r for r in ad if r["course"] == "全日制"]
    at = [r for r in ad if r["course"] == "定時制"]
    print("志願状況", len(ad), "行", len({r["school_name"] for r in ad}), "校")
    check("全日制 定員・募集人員・志願者", [total(az, k) for k in ("capacity", "recruit", "applicants")], [10625, 5698, 5650])
    check("定時制 定員・募集人員・志願者", [total(at, k) for k in ("capacity", "recruit", "applicants")], [140, 78, 75])
    write("school_list.csv", sl)
    write("admissions.csv", ad)


if __name__ == "__main__":
    main()
