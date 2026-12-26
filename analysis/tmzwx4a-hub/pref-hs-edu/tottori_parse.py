"""鳥取県の公表資料（PDF）から、県立高校の学校ごとの数値を読み取って out/ に CSV を作る。

実行： python -I -X utf8 parse.py
要るもの：Python 3、PyMuPDF。dl/ に次の2つの PDF があること（URL は sources.md）。
読むのは学校名・課程・学科名と数値だけ（氏名・電話番号は読み取らない）。合計が資料と合わなければ止める。
"""
import collections
import csv
import os
import re
import sys

import fitz

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(HERE, "dl")
OUT = os.path.join(HERE, "out")
LIST_PDF = os.path.join(DL, "R8%20kouritu%20koukou.pdf")
ADM_PDF = os.path.join(DL, "R08_ippan_saisyuu_shigansya.pdf")
LEDGER = os.path.join(HERE, "..", "..", "UDC", "analysis", "dataset", "national-school-master", "school_master.csv")
PREFIX, SUFFIX = "鳥取県立", "高等学校"
GRADE_X = ((228, 265), (265, 305), (305, 345))  # 1〜3年の欄の横位置
COURSE = {"全日": "全日制", "定時": "定時制", "通信": "通信制"}


def num(s):
    s = s.replace(",", "")
    return int(s) if s.isdigit() else None


def total(values):
    return sum(v for v in values if v is not None)


def check(label, got, want):
    if got != want:
        sys.exit(f"合計が合わない（{label}）：資料 {want}・読み取り {got}")
    print(f"一致 {label}：{got}")


def ledger_names():
    with open(LEDGER, encoding="utf-8-sig", newline="") as f:
        return {r["school_name"] for r in csv.DictReader(f)
                if r["prefecture_code"].zfill(2) == "31" and r["school_type"] == "高等学校"
                and r["establishment_type"] == "公立" and r["school_name"].startswith(PREFIX)}


def char_lines(page):
    """1文字ずつの位置から、横1行ごとの [(x, 文字)] を作る（y の小さい順）"""
    cs = []
    for b in page.get_text("rawdict")["blocks"]:
        for ln in b.get("lines", []):
            for sp in ln["spans"]:
                for c in sp["chars"]:
                    if c["c"].strip():
                        cs.append(((c["bbox"][1] + c["bbox"][3]) / 2, c["bbox"][0], c["c"]))
    out = []
    for y, x, c in sorted(cs):
        if out and y - out[-1][0] <= 3:
            out[-1][1].append((x, c))
        else:
            out.append((y, [(x, c)]))
    return [(y, sorted(v)) for y, v in out]


def header_bottom(lines):
    """表の見出し（「校長」の「長」がある行）の下端。ページごとに高さが違う"""
    return next(y for y, cs in lines if "長" in col(cs, 440, 500)) + 5


def name_part(chars):
    return re.sub(r"[^一-龥ぁ-んァ-ヶ]", "", col(chars, 0, 88))


def col(chars, a, b):
    return "".join(c for x, c in chars if a <= x < b)


def parse_school_list(names):
    doc = fitz.open(LIST_PDF)
    data = collections.OrderedDict()  # (学校, 課程) → 値
    school, subtotal = None, {}
    for pi in range(6):  # 6ページ目までが学校ごとの表。7・8ページ目は県立の合計
        lines = char_lines(doc[pi])
        top, used = header_bottom(lines), set()
        for i, (y, cs) in enumerate(lines):
            if y < top:
                continue
            part = name_part(cs)
            if part and i not in used:
                # 学校名が2行に分かれる学校は、後の行の文字をつなげて、最初の行から切り替える
                j = i
                while PREFIX + part + SUFFIX not in names and j + 1 < len(lines) and lines[j + 1][0] - y <= 30:
                    j += 1
                    part += name_part(lines[j][1])
                    used.add(j)
                if PREFIX + part + SUFFIX not in names:
                    sys.exit(f"台帳に無い学校名：{part}")
                school = PREFIX + part + SUFFIX
            tot = num(col(cs, 345, 380))
            if col(cs, 123, 190) == "計":
                above = [num(col(v, 345, 380)) for yy, v in reversed(lines[:i]) if 8 <= y - yy <= 22]
                grades = [num(col(cs, a, b)) or 0 for a, b in GRADE_X]
                subtotal[school] = (tot, next(n for n in above if n is not None), grades)
            course = COURSE.get(col(cs, 88, 123))
            if not course:
                continue
            if tot is None or school is None:
                sys.exit(f"読めない行：{pi + 1}ページ y={y}")
            r = data.setdefault((school, course), {"students": 0, "teachers": None, "classes": None, "grades": [0, 0, 0]})
            r["students"] += tot
            r["grades"] = [p + (num(col(cs, a, b)) or 0) for p, (a, b) in zip(r["grades"], GRADE_X)]
            t = num(col(cs, 775, 815))
            if t is not None:
                r["teachers"] = (r["teachers"] or 0) + t
            if course != "通信制":
                above = [num(col(v, 345, 380)) for yy, v in reversed(lines[:i]) if 8 <= y - yy <= 22]
                r["classes"] = (r["classes"] or 0) + next(n for n in above if n is not None)
    doc.close()

    combined = []
    for s, (students, classes, grades) in subtotal.items():
        keys = [k for k in data if k[0] == s]
        if len(keys) == 1:  # 学科の行をまたぐ欄（鳥取工業の1年）があるので、1課程の学校は「計」の行を使う
            r = data[keys[0]]
            if r["students"] != students:
                combined.append(s)
            r.update(students=students, classes=classes, grades=grades)
        else:
            check(f"{s}の計（全日制+定時制）", (total(data[k]["students"] for k in keys),
                  total(data[k]["classes"] for k in keys)), (students, classes))
    print("学科の行の和と「計」が違い「計」を使った学校：", combined)
    for c, students, classes, teachers in (("全日制", 9155, 288, 948), ("定時制", 419, 21, 75), ("通信制", 319, None, 18)):
        rs = [r for (_, k), r in data.items() if k == c]
        check(f"{c}の生徒数", total(r["students"] for r in rs), students)
        check(f"{c}の教員数", total(r["teachers"] for r in rs), teachers)
        if classes:
            check(f"{c}の学級数", total(r["classes"] for r in rs), classes)
            for i in range(3):
                want = {"全日制": (2983, 3138, 3034), "定時制": (219, 116, 84)}[c][i]
                check(f"{c}の{i + 1}年の生徒数", total(r["grades"][i] for r in rs), want)
    check("学校数", len({s for s, _ in data}), 24)
    return data


# 最終志願者数一覧の行（募集定員の欄がある行）の順。(学校, 課程, 学科・コース)
F, P = "全日制", "定時制"
ADM_PAGES = {
    4: [("鳥取東", F, "普通・理数"), ("鳥取西", F, "普通"), ("鳥取商業", F, "商業"),
        ("鳥取工業", F, "機械・電気・情報工学・建設工学"), ("鳥取湖陵", F, "食品システム"), ("鳥取湖陵", F, "緑地デザイン"),
        ("鳥取湖陵", F, "電子機械"), ("鳥取湖陵", F, "人間環境"), ("鳥取湖陵", F, "情報科学"), ("青谷", F, "総合"),
        ("岩美", F, "普通"), ("八頭", F, "普通"), ("智頭農林", F, "生産科学・森林科学")],
    5: [("倉吉東", F, "普通"), ("倉吉西", F, "普通"), ("倉吉農業", F, "生物"), ("倉吉農業", F, "食品"),
        ("倉吉農業", F, "環境"), ("倉吉総合産業", F, "機械"), ("倉吉総合産業", F, "電気"), ("倉吉総合産業", F, "ビジネス"),
        ("倉吉総合産業", F, "生活デザイン"), ("鳥取中央育英", F, "普通")],
    6: [("米子東", F, "普通（生命科学）"), ("米子東", F, "普通（普通）"), ("米子西", F, "普通"), ("米子", F, "総合"),
        ("米子南", F, "ITビジネス"), ("米子南", F, "生活創造（ライフデザイン）"), ("米子南", F, "生活創造（調理）"),
        ("米子工業", F, "機械"), ("米子工業", F, "電気"), ("米子工業", F, "情報電子"), ("米子工業", F, "環境エネルギー"),
        ("米子工業", F, "建設（土木）"), ("米子工業", F, "建設（建築）"), ("境", F, "普通"), ("境港総合技術", F, "海洋"),
        ("境港総合技術", F, "食品・ビジネス"), ("境港総合技術", F, "機械"), ("境港総合技術", F, "電気電子"),
        ("境港総合技術", F, "福祉"), ("日野", F, "総合")],
    7: [("鳥取緑風", P, "総合（午前・午後）"), ("鳥取緑風", P, "総合（夜間）"), ("倉吉東", P, "普通"),
        ("米子東", P, "普通"), ("米子白鳳", P, "総合（午前・午後）")],
}


def parse_admissions(names):
    doc = fitz.open(ADM_PDF)
    out = []
    for pi, spec in ADM_PAGES.items():
        lines = collections.defaultdict(list)
        for w in doc[pi].get_text("words"):
            lines[round((w[1] + w[3]) / 2)].append(((w[0] + w[2]) / 2, w[4]))
        caps, apps = [], []
        label = lambda y: re.sub(r"\s", "", "".join(t for _, t in sorted(lines[y])))
        sums_y = [y for y in lines if "学校計" in label(y)]  # 文字と数字の高さが1ポイントずれる
        end = min([y for y in lines if y >= 135 and ("小計" in label(y) or "県計" in label(y))], default=10 ** 6)
        for y in sorted(lines):
            if y < 135 or y >= end - 3 or any(abs(y - v) <= 3 for v in sums_y):
                continue
            pick = lambda a, b: next((num(t) for x, t in lines[y] if a <= x < b and num(t) is not None), None)
            cap, rec, app = pick(232, 260), pick(260, 290), pick(462, 492)
            if cap is not None:
                caps.append((y, cap, rec))
            if app is not None:
                apps.append((y, app))
        if len(caps) != len(spec):
            sys.exit(f"{pi + 1}ページの行数が違う：{len(caps)} / {len(spec)}")
        sums = [None] * len(caps)
        for y, a in apps:  # 中かっこでまとめた欄は、いちばん近い募集定員の行に足す
            i = min(range(len(caps)), key=lambda k: abs(caps[k][0] - y))
            sums[i] = (sums[i] or 0) + a
        for (s, c, d), (_, cap, rec), app in zip(spec, caps, sums):
            name = PREFIX + s + SUFFIX
            if name not in names or app is None:
                sys.exit(f"台帳に無いか値が無い：{s} {d}")
            out.append({"school_name": name, "course": c, "department_or_course": d,
                        "capacity": cap, "recruit": rec, "applicants": app})
    doc.close()
    for c, want in ((F, (3728, 2937, 2334)), (P, (220, 205, 121))):
        rs = [r for r in out if r["course"] == c]
        check(f"{c}の募集定員・実質募集定員・志願者",
              tuple(total(r[k] for r in rs) for k in ("capacity", "recruit", "applicants")), want)
    return out


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    names = ledger_names()
    data = parse_school_list(names)
    adm = parse_admissions(names)
    write("school_list.csv", [{"school_name": s, "course": c, "students": r["students"], "male": "", "female": "",
                               "teachers": r["teachers"], "classes": r["classes"]} for (s, c), r in data.items()])
    write("admissions.csv", adm)
    write("extra.csv", [{"school_name": s, "course": c, "grade1": r["grades"][0], "grade2": r["grades"][1],
                         "grade3": r["grades"][2]} for (s, c), r in data.items() if c != "通信制"])
    listed = {s for s, _ in data}
    print(f"school_list {len(data)}行・{len(listed)}校（台帳 {len(names)}校のうち一致 {len(listed & names)}校）／admissions {len(adm)}行")


if __name__ == "__main__":
    main()
