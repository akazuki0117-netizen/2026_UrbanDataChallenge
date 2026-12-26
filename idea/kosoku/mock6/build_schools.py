"""mock6 の学校データ（schools.js）を作る。

  python -I -X utf8 idea/kosoku/mock6/build_schools.py

入力：analysis/dataset/chiba-kousoku-data/kousoku.json（千葉県立高校 校則データ）
      analysis/dataset/processed/chiba/school_geo.csv（学校の緯度経度・市区町村コード）
      analysis/dataset/national-hs-edu/chiba-hs-edu/CHIBA-HS-EDU-2026.csv（校則以外の値。edu.js の「学校のデータ」で使う）
      analysis/dataset/chiba-high-schools-data/06・12（生徒数と入試を、全日制だけの値にする）
出力：idea/kosoku/mock6/schools.js（手で直さない。元のデータを直して作り直す）

全日制だけを入れる。校則の本文は元のデータにも無く、ここにも入れない。
"""
import csv
import json
import math
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATASET = os.path.join(HERE, "..", "..", "..", "analysis", "dataset")
OUT = os.path.join(HERE, "schools.js")

# script.js の ITEMS と同じ18項目
ITEMS = [
    "reason_stated", "revision_procedure", "student_voice", "penalty_stated",
    "jige_shomei", "hair_dye", "black_dye", "hairstyle",
    "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    "smartphone", "part_time_job", "motorbike", "club_required",
]

# 校則以外の値。項目コードは CHIBA-HS-EDU のまま。画面に出すかどうかは edu.js の show で決める
EDU = [
    "A04", "A05", "A08", "A10", "A14",
    "B01", "B02", "B03", "B04", "B05", "B06", "B07", "B08",
    "C01", "C02", "C03", "C04", "C05", "C06",
    "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08",
]


def read_edu():
    """1行目が項目コード、2行目が項目名、3行目からデータ"""
    with open(os.path.join(DATASET, "national-hs-edu", "chiba-hs-edu", "CHIBA-HS-EDU-2026.csv"), encoding="utf-8-sig") as f:
        codes, _, *body = csv.reader(f)
    rows = [dict(zip(codes, r)) for r in body]
    edu = {r["A06"]: {c: r[c] for c in EDU} for r in rows}
    fulltime(edu)
    return edu


def fulltime(edu):
    """生徒数（B01〜B04）と入試（C01〜C04）を、全日制だけの値に置き換える。

    CHIBA-HS-EDU は学校全体の値なので、定時制を併設する学校では定時制の分が入る（倍率が低く出る）。
    校則は全日制の値なので、元の課程別の表（chiba-high-schools-data の 06・12）から全日制だけを足し直す。
    全日制の行が無い学校（佐倉南）は空にする。教員・職員（B05〜B08）は課程別の表が無いので、そのまま。
    """
    hs = os.path.join(DATASET, "chiba-high-schools-data")
    with open(os.path.join(hs, "06_enrollment_by_program.csv"), encoding="utf-8-sig") as f:
        enr = {r["学校名"]: r for r in csv.DictReader(f) if r["課程"] == "全日制"}
    adm = {}
    with open(os.path.join(hs, "12_admissions_by_department.csv"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["課程"] != "全日制":
                continue
            a = adm.setdefault(r["学校名"], [0, 0, 0])
            a[0] += int(r["募集定員"])
            a[1] += int(r["募集人員"])
            a[2] += int(r["志願者確定数"])
    for name, row in edu.items():
        e = enr.get(name)
        total = int(e["生徒数"]) if e else 0
        row["B01"] = str(total) if e else ""
        row["B02"] = e["男子数"] if e else ""
        row["B03"] = e["女子数"] if e else ""
        row["B04"] = f"{int(e['女子数']) / total * 100:.2f}" if e and total else ""
        a = adm.get(name)
        row["C01"], row["C02"], row["C03"] = (str(n) for n in a) if a else ("", "", "")
        row["C04"] = f"{a[2] / a[1]:.2f}" if a and a[1] else ""


def place_text(raw, doc_count):
    """`2:p.1・p.4`（2番目の文書の p.1 と、1番目の文書の p.4）を、読める形にする"""
    if doc_count < 2 and ":" not in raw:
        return raw
    docs = {}
    for place in raw.split("・"):
        m = re.fullmatch(r"(\d+):(.+)", place)
        no, where = (int(m[1]), m[2]) if m else (1, place)
        docs.setdefault(no, []).append(where)
    return "／".join(f"文書{no} {'・'.join(docs[no])}" for no in sorted(docs))


def city_code(code):
    # 地図は千葉市の6つの区を1つにまとめている
    return "12100" if code.startswith("1210") else code


def main():
    with open(os.path.join(DATASET, "chiba-kousoku-data", "kousoku.json"), encoding="utf-8") as f:
        data = json.load(f)
    with open(os.path.join(DATASET, "processed", "chiba", "school_geo.csv"), encoding="utf-8-sig") as f:
        geo = {row["学校名"]: row for row in csv.DictReader(f)}

    edu = read_edu()

    rows = []
    for s in data["schools"]:
        if s["course"] != "全日制":
            continue
        g = geo[s["school_name"]]
        doc = s["document"]
        urls = doc["urls"] or []
        for url in urls + [doc["list_url"]]:
            if not url.startswith("https://"):
                raise SystemExit(f"{s['school_no']}：https でない URL {url}")
        rows.append({
            "id": s["school_no"],
            # 文部科学省の学校コード。national.js の全国の台帳とつなぐ
            "code": edu[s["school_name"]]["A05"],
            "no": s["school_no"],
            "fullName": s["school_name"],
            "name": s["short_name"] + "高校",
            "short": s["short_name"],
            "course": s["course"],
            "city": city_code(g["市区町村コード"]),
            # geo.js と同じ座標
            "x": round((float(g["経度"]) - 122) * math.cos(math.radians(36)) * 1000, 1),
            "y": round((46 - float(g["緯度"])) * 1000, 1),
            "docTitle": doc["title"],
            "docRevised": doc["revised"],
            "checkedOn": doc["checked_on"],
            "coverage": s["coverage_status"],
            "listUrl": doc["list_url"],
            "docUrls": urls,
            "values": {i: s["rules"][i] for i in ITEMS},
            "evidence": {i: place_text(s["evidence"][i], len(urls)) for i in ITEMS if s["evidence"].get(i)},
            "edu": edu[s["school_name"]],
        })
    rows.sort(key=lambda r: r["no"])

    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// build_schools.py が作るファイル。手で直さない。\n")
        f.write("// 校則：千葉県教育委員会「校則一覧」と各校の校則の文書をもとに、項目ごとの値に整理（本文は含まない）。null は「確かめられない」\n")
        f.write("// 位置：国土地理院 住所検索・逆ジオコーダの結果。座標の作り方は geo.js と同じ\n")
        f.write("// edu：CHIBA-HS-EDU-2026 の値（生徒数 B01〜B04 と入試 C01〜C04 は全日制だけ）。空文字は「データなし」\n")
        f.write(f"const SCHOOL_DATA_VERSION = {json.dumps(data['data_version'])};\n")
        f.write("const SCHOOL_DATA = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows))
        f.write("\n];\n")
    print(f"{len(rows)}校 → {os.path.relpath(OUT)}")


if __name__ == "__main__":
    main()
