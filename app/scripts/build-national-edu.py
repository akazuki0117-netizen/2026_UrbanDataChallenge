"""千葉・北海道以外の「学校の基本情報」（src/data/eduNational.js）を、都道府県ごとの表から作る。

  python -I -X utf8 app/scripts/build-national-edu.py         # 掲載を断られた県（公開の可否が NG）は入れない
  python -I -X utf8 app/scripts/build-national-edu.py --all   # チーム確認用。すべての県を入れる

千葉は src/data/schools.js、北海道は src/data/national.js にあるので、ここでは作らない。

入力：analysis/dataset/national-hs-edu/ の *-HS-EDU-2026.csv、項目一覧、B項目出典.csv
値の時点と数え方は県で違う。画面では、県の中だけで比べる（lib/edu.js の local）。
"""
import csv
import glob
import json
import os
import re
import sys
from collections import Counter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
DATASET = os.path.join(ROOT, "analysis", "dataset")
EDU = os.path.join(DATASET, "national-hs-edu")
OUT = os.path.join(ROOT, "app", "src", "data", "eduNational.js")
ELSEWHERE = {1, 12}  # 北海道と千葉
COLS = ["A04", "A08", "A14", "B01", "B04", "B08", "C02", "C04", "D01", "D03", "D05", "D06", "D07", "D08"]
VALUES = [c for c in COLS if c not in ("A04", "A08", "D01", "D07")]
# 入試の値が、定時制なども足した学校の合計になっている県（README_近畿・中国・九州・沖縄）
EXAM_ALL = set(range(24, 36)) | set(range(40, 48))


def read(path):
    with open(path, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def part_time(text):
    return "定時制" in text or "通信制" in text


def sources():
    """出典と時点。{県: {項目: 文}}"""
    out = {}
    for path in glob.glob(os.path.join(EDU, "項目一覧_*.csv")):
        for r in read(path):
            if r["項目コード"] in VALUES and r["出典"] and r["出典"] != "未収集":
                text = re.sub(r"（\d{4}-\d\d-\d\d取得）", "", r["出典"])
                text = re.sub(r"（(?:processed/|専攻科は extra)[^）]*）", "", text)
                out.setdefault(r["都道府県"], {})[r["項目コード"]] = text + (f"［時点：{r['時点']}］" if r["時点"] else "")
    return out


def main():
    everything = "--all" in sys.argv
    perm = {int(r["prefecture_code"]): r["permission"] for r in read(os.path.join(DATASET, "national-kousoku-data", "prefecture_permission.csv"))}
    listed = sources()
    rows, source, left = [], {}, Counter()
    for path in sorted(glob.glob(os.path.join(EDU, "*-HS-EDU-2026.csv")) + glob.glob(os.path.join(EDU, "*", "*-HS-EDU-2026.csv"))):
        table = read(path)[1:]  # 1行目の次は日本語の見出し
        pref, name = int(table[0]["A01"]), table[0]["A02"]
        if pref in ELSEWHERE or (perm[pref] == "NG" and not everything):
            continue
        books = os.path.join(os.path.dirname(path), "B項目出典.csv")
        books = {r["school_code"]: r for r in read(books)} if os.path.dirname(path) != EDU and os.path.exists(books) else {}
        source[pref] = dict(listed.get(name, {}))
        used = [b for b in books.values() if b["items"] and b["reference_date"]]
        if used:
            titles = Counter((b["source_title"], b["reference_date"]) for b in used)
            (title, when), _ = titles.most_common(1)[0]
            more = "ほか。時点は学校によって違います" if len({w for _, w in titles}) > 1 else "ほか" if len({t for t, _ in titles}) > 1 else ""
            for c in ("B01", "B04", "B08"):
                source[pref][c] = f"{name}『{title}』［時点：{when}］{more}"
        for r in table:
            scope = books.get(r["A05"], {}).get("course_scope", "")
            course = r["A08"]
            # サイトは全日制の高校を見せる。定時制・通信制だけの学校は入れない
            if (course and "全日制" not in course) or (not course and part_time(scope) and "全日制" not in scope):
                left["定時制・通信制だけ"] += 1
                continue
            if not any(r[c] for c in VALUES):
                left["値がない"] += 1
                continue
            mixed = part_time(scope) if scope else part_time(course)
            flags = ("B" if mixed and r["B01"] else "") + ("C" if pref in EXAM_ALL and part_time(course) and r["C02"] else "")
            rows.append([r["A05"], *[r[c] for c in COLS], flags])
    rows.sort()
    assert len({r[0] for r in rows}) == len(rows)
    for r in rows:
        for c in VALUES[1:]:
            v = r[1 + COLS.index(c)]
            assert not v or re.fullmatch(r"\d+(\.\d+)?", v), (r[0], c, v)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// app/scripts/build-national-edu.py が作るファイル。手で直さない\n")
        f.write("// 千葉・北海道以外の学校の基本情報。1行 = [学校コード, EDU_COLS の値…, 定時制・通信制も足した値の種類（B=生徒数など、C=入試）]。空は「データなし」\n")
        f.write(f"export const EDU_COLS = {json.dumps(COLS)};\n")
        f.write(f"export const EDU_SOURCE = {json.dumps(source, ensure_ascii=False, separators=(',', ':'))};\n")
        f.write("export const EDU_NATIONAL = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows))
        f.write("\n];\n")
    print(len(rows), "校", len(source), "県", dict(left), os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
