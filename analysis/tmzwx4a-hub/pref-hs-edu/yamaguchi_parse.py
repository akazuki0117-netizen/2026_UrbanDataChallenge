"""山口県の公表資料（dl/ の PDF 2つ）から out/ の CSV を作り直す。

実行：python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF（fitz）
校長名・電話番号などの欄は読み取らない（学校名の欄と数値の欄だけを位置で取り出す）。
合計が資料の計と合わなければ止める。
"""
import collections
import csv
import os
import re
import sys

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(HERE, "dl"), os.path.join(HERE, "out")
BOOK = os.path.join(DL, "256312.pdf")             # R8 教育委員会・学校一覧
ADM = os.path.join(DL, "336653_647039_misc.pdf")  # R8 第一次募集入学志願者数（訂正）

BRANCH = {"坂上": "岩国高等学校坂上分校", "東分校": "岩国商業高等学校東分校", "東": "岩国商業高等学校東分校",
          "西市": "山口農業高等学校西市分校", "西市分校": "山口農業高等学校西市分校",
          "奈古": "萩高等学校奈古分校", "奈古分校": "萩高等学校奈古分校", "坂上分校": "岩国高等学校坂上分校",
          "岩国商業（東分校）": "岩国商業高等学校東分校"}


def full(short):
    short = re.sub(r"[\s○〇]", "", short)
    if short == "山口松風館":
        return "山口県立山口松風館高等学校"
    return "山口県立" + BRANCH.get(short, short + "高等学校")


def num(s):
    s = s.replace(",", "")
    return int(s) if s.isdigit() else None


def lines(page, ymin, ymax):
    """単語を行ごと（縦 3pt 以内）にまとめる"""
    out = []
    for w in sorted(page.get_text("words"), key=lambda w: w[1]):
        if not ymin < w[1] < ymax:
            continue
        if out and w[1] - out[-1][0] <= 3:
            out[-1][1].append((w[0], w[4]))
        else:
            out.append((w[1], [(w[0], w[4])]))
    return [sorted(ws) for _, ws in out]


def chars(page):
    for b in page.get_text("rawdict")["blocks"]:
        for ln in b.get("lines", []):
            for sp in ln["spans"]:
                for c in sp["chars"]:
                    if c["c"].strip():
                        x0, y0, x1, y1 = c["bbox"]
                        yield x0, (y0 + y1) / 2, sp["size"], c["c"]


def pick(ws, a, b):
    return num("".join(t for x, t in ws if a <= x < b))


def students():
    doc = fitz.open(BOOK)
    rows = []
    # 全日制（PDF 73ページ）。男女別の計・学級数・学校名
    for ws in lines(doc[72], 80, 465):
        m, f, t = pick(ws, 430, 450), pick(ws, 450, 472), pick(ws, 472, 495)
        k = pick(ws, 495, 508)
        name = "".join(t_ for x, t_ in ws if x >= 508)
        if None in (m, f, t, k) or not name or "計" in name or name in ("下関商業", "公立大学法人立高校"):
            continue
        assert m + f == t, (name, m, f, t)
        rows.append({"school_name": full(name), "course": "全日制", "students": t, "male": m, "female": f,
                     "teachers": "", "classes": k})
    # 定時制（同じページの下の表）
    for ws in lines(doc[72], 528, 590):
        m, f, t = pick(ws, 300, 320), pick(ws, 320, 340), pick(ws, 340, 360)
        k = pick(ws, 360, 370)
        name = "".join(t_ for x, t_ in ws if x >= 370)
        if None in (m, f, t, k):
            continue
        # 東分校は学校名が2行（「岩国商業」「東分校」）で、数値は1行目にある
        if name == "岩国商業":
            name = "東分校"
        if name == "合計":
            assert (sum(r["male"] for r in rows if r["course"] == "定時制"),
                    sum(r["female"] for r in rows if r["course"] == "定時制"),
                    sum(r["students"] for r in rows if r["course"] == "定時制"),
                    sum(r["classes"] for r in rows if r["course"] == "定時制")) == (m, f, t, k) == (356, 326, 682, 43)
            continue
        assert m + f == t, (name, m, f, t)
        rows.append({"school_name": full(name), "course": "定時制", "students": t, "male": m, "female": f,
                     "teachers": "", "classes": k})
    # 通信制（PDF 17ページの表。山口松風館の1校だけ）
    text = re.sub(r"[ \t]", "", doc[16].get_text())
    assert "通信制課程" in text and "松風館" in text
    vals = {}
    for ws in lines(doc[16], 0, 900):
        xs = [t for x, t in ws if x < 200]
        label, n = "".join(xs[:-1]), num(xs[-1]) if xs else None
        if n in (544, 705, 1249):
            vals[n] = label
    assert len(vals) == 3 and 544 + 705 == 1249, vals
    rows.append({"school_name": full("山口松風館"), "course": "通信制", "students": 1249, "male": 544, "female": 705,
                 "teachers": "", "classes": ""})

    # 県立50校（周防大島を除く）の全日制の計と比べる
    z = [r for r in rows if r["course"] == "全日制" and "周防大島" not in r["school_name"]]
    got = tuple(sum(r[k] for r in z) for k in ("male", "female", "students", "classes"))
    assert got == (9475, 8804, 18279, 577), got

    # 本務教員数（PDF 70・71ページ）。学校名の欄と本務の欄だけを読む
    teachers, correspondence, total = {}, None, None
    for pi in (69, 70):
        cs = list(chars(doc[pi]))
        for w in doc[pi].get_text("words"):
            if not (435 <= w[0] < 462) or num(w[4]) is None:
                continue
            y = (w[1] + w[3]) / 2
            row = sorted((x, c) for x, cy, _, c in cs if abs(cy - y) < 4 and x < 112)
            head = "".join(c for _, c in row)
            n = num(w[4])
            if head.startswith("県立高校計"):
                total = n
                continue
            if head.startswith("山口松風館"):
                correspondence = n
                continue
            if head[:1] not in ("全", "定", "併"):
                continue
            name = re.sub(r"[○〇]", "", head[1:])
            if pi == 70 and name.startswith("大津緑洋"):
                name = "大津緑洋"
            teachers[full(name)] = n
        if pi == 70 and full("大津緑洋") not in teachers:
            # 大津緑洋は校舎が3つで行が高く、数値が学校名と別の高さにある
            v = [num(w[4]) for w in doc[pi].get_text("words") if 435 <= w[0] < 462 and 380 < w[1] < 395]
            assert len(v) == 1
            teachers[full("大津緑洋")] = v[0]
    ken = sum(v for k, v in teachers.items() if "周防大島" not in k and "下関商業" not in k)
    assert ken == total == 1879, (ken, total)
    assert correspondence == 23
    used = set()
    for r in rows:
        s = r["school_name"]
        if r["course"] == "通信制":
            r["teachers"] = correspondence
        elif s not in used:  # 併置校は学校全体の数なので、最初の行（全日制）にだけ入れる
            r["teachers"] = teachers[s]
            used.add(s)
    assert used == {r["school_name"] for r in rows}
    # 周防大島は公立大学法人立（山口県立大学附属）になっていて県立ではないので、ここでは返すだけで school_list に入れない
    uni = [r for r in rows if "周防大島" in r["school_name"]]
    assert len(uni) == 1
    return [r for r in rows if r not in uni], uni[0]


def admissions():
    doc = fitz.open(ADM)
    out, totals = [], {}
    for pi, course, sx, dx, cols in (
            (1, "全日制", (58, 111), (111, 188), None), (2, "全日制", (58, 111), (111, 188), None),
            (3, "全日制", (58, 111), (111, 188), None), (4, "定時制", (70, 128), (128, 187), None)):
        page = doc[pi]
        ax = (189, 250) if course == "全日制" else (188, 238)
        step = 41.5 if course == "全日制" else 50
        b = (ax[1], ax[1] + step)
        c = (b[1], b[1] + step)
        d = (c[1], c[1] + step)
        hl = [dr["rect"] for dr in page.get_drawings() if dr["rect"].height < 1.5 and dr["rect"].width > 5]

        def bounds(x0, x1):
            ys = sorted(r.y0 for r in hl if r.x0 <= x0 and r.x1 >= x1)
            m = []
            for y in ys:
                if not m or y - m[-1] > 2:
                    m.append(y)
            return m

        row_y = bounds(d[0] + 5, d[1] - 5)
        school_y = bounds(sx[0] + 5, sx[1] - 5)
        cs = list(chars(page))
        ws = page.get_text("words")

        def text(x0, x1, y0, y1, small=False):
            got = collections.defaultdict(list)
            for x, y, size, ch in cs:
                if x0 - 1 <= x < x1 - 1 and y0 < y < y1 and (size < 7) == small:
                    got[round(y)].append((x, ch))
            return [sorted(got[y]) for y in sorted(got)]

        def numbers(x0, x1, y0, y1):
            return [num(w[4]) for w in sorted(ws) if x0 <= w[0] < x1 and y0 < (w[1] + w[3]) / 2 < y1 and num(w[4]) is not None]

        for y0, y1 in zip(row_y, row_y[1:]):
            cap = numbers(*ax, y0, y1)
            app = numbers(*d, y0, y1)
            if not cap or not app:
                continue
            rec = numbers(*c, y0, y1)
            early = numbers(*b, y0, y1)
            capacity, recruit, applicants = cap[-1], rec[-1], app[-1]  # くくり募集は右端が合わせた定員
            assert capacity - (early[-1] if early else 0) == recruit, (pi, y0, capacity, early, recruit)
            dl = text(*dx, y0, y1)
            names = ["".join(ch for _, ch in ln) for ln in dl]
            first = "".join(names)
            if first == "計":
                totals[course] = (capacity, recruit, applicants)
                continue
            top = max(y for y in school_y if y <= y0 + 1)
            bottom = min(y for y in school_y if y >= y1 - 1)
            school = "".join(ch for ln in text(*sx, top, bottom) for _, ch in ln)
            label = "".join(ch for ln in text(*dx, y0, y1, small=True) for _, ch in ln)
            if len(cap) > 1:    # くくり募集
                dept = "・".join(names)
                if label == "文理探究":
                    dept = f"文理探究（{dept}）"
            else:
                dept = first
                if dl[0][0][0] > dx[0] + 13:  # 「文理探究」の縦書きの右にある学科
                    dept = "文理探究 " + dept
            out.append({"school_name": full(school), "course": course, "department_or_course": dept,
                        "capacity": capacity, "recruit": recruit, "applicants": applicants})
    for course, want in (("全日制", (7005, 4893, 4677)), ("定時制", (434, 377, 160))):
        got = tuple(sum(r[k] for r in out if r["course"] == course) for k in ("capacity", "recruit", "applicants"))
        assert got == totals[course] == want, (course, got, totals.get(course))
    city = [r for r in out if "下関商業" in r["school_name"]]
    assert len(city) == 1
    return [r for r in out if r not in city]


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    (sl, uni), ad = students(), admissions()
    write("school_list.csv", sl)
    write("admissions.csv", ad)
    # school_list に入れない値：専攻科（PDF 17ページの表）と、附属周防大島高校の本科（資料の名前で書く）
    u = "山口県立大学附属周防大島高等学校"
    ex = [{"school_name": n, "item": "専攻科の生徒数", "male": m, "female": f, "students": m + f, "teachers": "", "classes": ""}
          for n, m, f in ((u, 1, 5), (full("大津緑洋"), 15, 2), (full("防府"), 0, 78))]
    ex.append({"school_name": u, "item": "本科（全日制）", "male": uni["male"], "female": uni["female"],
               "students": uni["students"], "teachers": uni["teachers"], "classes": uni["classes"]})
    write("extra.csv", ex)
    for course in ("全日制", "定時制", "通信制"):
        r = [x for x in sl if x["course"] == course]
        print(course, len(r), "行", {k: sum(x[k] or 0 for x in r) for k in ("students", "male", "female", "teachers", "classes")})
    a = [x for x in ad]
    for course in ("全日制", "定時制"):
        r = [x for x in a if x["course"] == course]
        print("入試 県立", course, len(r), "行", [sum(x[k] for x in r) for k in ("capacity", "recruit", "applicants")])
    master = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
    with open(master, encoding="utf-8-sig", newline="") as f:
        led = {m["school_name"] for m in csv.DictReader(f) if m["school_name"].startswith("山口県立") and m["school_type"] == "高等学校"}
    got = {r["school_name"] for r in sl}
    print("台帳", len(led), "／school_list", len(got), "／一致", len(led & got))
    print("台帳のみ", sorted(led - got), "資料のみ", sorted(got - led))
    print("入試の学校", len({r["school_name"] for r in a}), "台帳に無い", sorted({r["school_name"] for r in a} - led))
    print("入試に無い", sorted(got - {r["school_name"] for r in a}))
    if "-v" in sys.argv:
        for r in sl + a:
            print(*r.values())


if __name__ == "__main__":
    main()
