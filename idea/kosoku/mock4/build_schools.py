"""mock4 の学校データ（schools.js）を作る。

  python -I -X utf8 idea/kosoku/mock4/build_schools.py

入力：analysis/dataset/chiba-kousoku-data/kousoku.json（千葉県立高校 校則データ）
      analysis/dataset/processed/chiba/school_geo.csv（学校の緯度経度・市区町村コード）
出力：idea/kosoku/mock4/schools.js（手で直さない。元のデータを直して作り直す）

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
        })
    rows.sort(key=lambda r: r["no"])

    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// build_schools.py が作るファイル。手で直さない。\n")
        f.write("// 校則：千葉県教育委員会「校則一覧」と各校の校則の文書をもとに、項目ごとの値に整理（本文は含まない）。null は「確かめられない」\n")
        f.write("// 位置：国土地理院 住所検索・逆ジオコーダの結果。座標の作り方は geo.js と同じ\n")
        f.write(f"const SCHOOL_DATA_VERSION = {json.dumps(data['data_version'])};\n")
        f.write("const SCHOOL_DATA = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows))
        f.write("\n];\n")
    print(f"{len(rows)}校 → {os.path.relpath(OUT)}")


if __name__ == "__main__":
    main()
