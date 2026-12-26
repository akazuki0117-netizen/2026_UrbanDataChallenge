"""全国版モックの学校データ（schools.js）を作る。

  python -I -X utf8 idea/akazuki0117-netizen/kosoku-zenkoku/mock2/build_schools.py

入力：
  - 千葉：analysis/dataset/chiba-kousoku-data/kousoku.json（校則データ v1）
          analysis/dataset/processed/chiba/school_geo.csv（学校の位置・市区町村）
          analysis/dataset/national-hs-edu/chiba-hs-edu/CHIBA-HS-EDU-2026.csv と chiba-high-schools-data の 06・12（学校のデータ）
  - 千葉以外：analysis/dataset/processed/kousoku_national/worksheet_*.csv（担当ごとの作業表。AI の下書き・人の確認前）
          analysis/dataset/national-school-master/school_master.csv（学校の位置・市区町村コード・所在地）
          analysis/dataset/national-hs-edu/hokkaido-hs-edu/HOKKAIDO-HS-EDU-2026.csv（北海道の学校のデータ。千葉と同じ項目コード）
          analysis/dataset/national-kousoku-data/prefecture_permission.csv（都道府県ごとの公開の可否。先に national_kousoku_data.py で作る）
出力：idea/akazuki0117-netizen/kosoku-zenkoku/mock2/schools.js（手で直さない。元のデータを直して作り直す）

全日制（課程が空の行を含む）だけを入れる。作業表で値が入っている学校（全部・一部）だけを入れる。
校則の本文は元のデータにも無く、ここにも入れない。
公開の可否（permission）が NG の県は、学校の名前と場所だけを入れ、校則の値・根拠・リンクは入れない（coverage は「非掲載」）。
学校のデータ：所在地（市区町村・住所）は全国。生徒数・入試・進路などは千葉と北海道だけ。
"""
import csv
import glob
import json
import math
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "..", "..")
DATASET = os.path.join(ROOT, "analysis", "dataset")
OUT = os.path.join(HERE, "schools.js")

# script.js の ITEMS と同じ18項目
ITEMS = [
    "reason_stated", "revision_procedure", "student_voice", "penalty_stated",
    "jige_shomei", "hair_dye", "black_dye", "hairstyle",
    "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    "smartphone", "part_time_job", "motorbike", "club_required",
]

# 地図（geo.js）では、沖縄本島を左上にずらして描いている。学校の位置も同じだけずらす
# （千葉以外の位置と市区町村は、画面で全国の台帳 national.js の値に置きかえる。ここの値は台帳に無いときの控え）
OKINAWA_SHIFT = (3745, -12220)

# 画面の言葉（script.js の ITEMS の values）にそろえる
SHOWN = {"抽象的な表現のみ": "あいまい"}


def shown(value):
    return SHOWN.get(value, value) if value else None


def xy(lat, lon, pref):
    x = (float(lon) - 122) * math.cos(math.radians(36)) * 1000
    y = (46 - float(lat)) * 1000
    if pref == 47:
        x, y = x + OKINAWA_SHIFT[0], y + OKINAWA_SHIFT[1]
    return round(x, 1), round(y, 1)


def place_text(raw, doc_count):
    """`2:p.1・p.4`（2番目の文書の p.1 と、1番目の文書の p.4）を、読める形にする"""
    if doc_count < 2 and ":" not in raw:
        return raw
    docs = {}
    for place in re.split(r"[・,、]", raw):
        m = re.fullmatch(r"(\d+):(.+)", place.strip())
        no, where = (int(m[1]), m[2]) if m else (1, place.strip())
        docs.setdefault(no, []).append(where)
    return "／".join(f"文書{no} {'・'.join(docs[no])}" for no in sorted(docs))


def city_name(address, pref_name):
    rest = address[len(pref_name):] if address.startswith(pref_name) else address
    m = re.match(r"(.+?郡.+?[町村]|.+?市|.+?区|.+?[町村])", rest)
    return m[1] if m else ""


def load_chiba_module():
    """千葉の行は、mock6 の build_schools.py（このフォルダの build_chiba.py）と同じ作り方にする（学校のデータを含む）"""
    import importlib.util
    spec = importlib.util.spec_from_file_location("chiba_build", os.path.join(HERE, "build_chiba.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.DATASET = DATASET  # mock6 よりフォルダが1段深い
    return mod


def chiba_rows():
    mod = load_chiba_module()
    with open(os.path.join(DATASET, "chiba-kousoku-data", "kousoku.json"), encoding="utf-8") as f:
        data = json.load(f)
    with open(os.path.join(DATASET, "processed", "chiba", "school_geo.csv"), encoding="utf-8-sig") as f:
        geo = {row["学校名"]: row for row in csv.DictReader(f)}
    edu = mod.read_edu()
    rows = []
    for s in data["schools"]:
        if s["course"] != "全日制":
            continue
        g = geo[s["school_name"]]
        doc = s["document"]
        urls = doc["urls"] or []
        x, y = xy(g["緯度"], g["経度"], 12)
        rows.append({
            "id": "12-" + s["school_no"],
            # 文部科学省の学校コード。national.js の全国の台帳とつなぐ（mock6 と同じ）
            "code": edu[s["school_name"]]["A05"],
            "no": "12-" + s["school_no"],
            "pref": 12,
            "prefName": "千葉県",
            "fullName": s["school_name"],
            "name": s["short_name"] + "高校",
            "short": s["short_name"],
            "course": s["course"],
            "city": mod.city_code(g["市区町村コード"]),
            "x": x,
            "y": y,
            "docTitle": doc["title"],
            "docRevised": doc["revised"],
            "checkedOn": doc["checked_on"],
            "coverage": s["coverage_status"],
            "draft": False,
            "listUrl": doc["list_url"],
            "docUrls": urls,
            "values": {i: shown(s["rules"][i]) for i in ITEMS},
            "evidence": {i: place_text(s["evidence"][i], len(urls)) for i in ITEMS if s["evidence"].get(i)},
            "edu": edu[s["school_name"]],
        })
    return rows, data["data_version"], list(next(iter(edu.values())).keys())


def hokkaido_edu(edu_keys):
    path = os.path.join(DATASET, "national-hs-edu", "hokkaido-hs-edu", "HOKKAIDO-HS-EDU-2026.csv")
    with open(path, encoding="utf-8-sig") as f:
        codes, _, *body = csv.reader(f)
    out = {}
    for r in body:
        row = dict(zip(codes, r))
        out[row["A05"]] = {k: row.get(k, "") for k in edu_keys}
    return out


def national_rows(edu_keys):
    hok = hokkaido_edu(edu_keys)
    with open(os.path.join(DATASET, "national-school-master", "school_master.csv"), encoding="utf-8-sig") as f:
        master = {r["school_code"]: r for r in csv.DictReader(f)}
    seen = {}
    files = sorted(glob.glob(os.path.join(DATASET, "processed", "kousoku_national", "worksheet_*.csv")))
    for path in files:
        with open(path, encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                if r["coverage_status"] not in ("全部", "一部") or r["course"] not in ("", "全日制"):
                    continue
                if r["prefecture_code"] == "12" or r["school_code"] in seen:
                    continue
                m = master.get(r["school_code"])
                if not m or not m["latitude"]:
                    continue
                seen[r["school_code"]] = (r, m)
    rows = []
    counter = {}
    for code, (r, m) in sorted(seen.items()):
        pref = int(r["prefecture_code"])
        counter[pref] = counter.get(pref, 0) + 1
        urls = [u.strip() for u in r["doc_url"].split(";") if u.strip().startswith("http")]
        evidence = {}
        for part in r["evidence"].split(";"):
            if "=" in part:
                key, where = part.split("=", 1)
                if key.strip() in ITEMS and where.strip():
                    evidence[key.strip()] = place_text(where.strip(), len(urls))
        short = r["short_name"] or re.sub(r"^.+?[都道府県]立|高等学校$", "", r["school_name"])
        x, y = xy(m["latitude"], m["longitude"], pref)
        no = f"{pref:02d}-{counter[pref]:03d}"
        rows.append({
            "id": no,
            "no": no,
            "code": code,
            "pref": pref,
            "prefName": r["prefecture_name"],
            "fullName": r["school_name"],
            "name": short + "高校",
            "short": short,
            "course": "全日制",
            "city": m["municipality_code"],
            "cityName": city_name(m["address"], r["prefecture_name"]),
            "x": x,
            "y": y,
            "docTitle": r["doc_title"],
            "docRevised": r["doc_revised"] or "書いていない",
            "checkedOn": r["checked_on"],
            "coverage": r["coverage_status"],
            "draft": not r["worker"],
            "listUrl": r["list_url"] or r["hp_url"] or (urls[0] if urls else ""),
            "docUrls": urls,
            "values": {i: shown(r[i]) for i in ITEMS},
            "evidence": evidence,
            "edu": edu_of(code, m, r, edu_keys, hok),
        })
    return rows


def edu_of(code, m, r, edu_keys, hok):
    """所在地は全国の台帳から。北海道は、北海道の教育データの値を使う"""
    if code in hok:
        return hok[code]
    edu = {k: "" for k in edu_keys}
    edu["A04"] = city_name(m["address"], r["prefecture_name"])
    edu["A10"] = m["address"]
    edu["A08"] = "全日制"
    return edu


def add_permission(rows):
    with open(os.path.join(DATASET, "national-kousoku-data", "prefecture_permission.csv"), encoding="utf-8-sig") as f:
        flags = {int(r["prefecture_code"]): r["permission"] for r in csv.DictReader(f)}
    for r in rows:
        r["permission"] = flags[r["pref"]]
        if r["permission"] == "NG":
            r.update(docTitle="掲載していません", docRevised="", checkedOn="", coverage="非掲載", draft=False,
                     listUrl="", docUrls=[], values={i: None for i in ITEMS}, evidence={})


def main():
    chiba, version, edu_keys = chiba_rows()
    rows = sorted(chiba + national_rows(edu_keys), key=lambda r: r["no"])
    add_permission(rows)
    prefs = sorted({(r["pref"], r["prefName"]) for r in rows})
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// build_schools.py が作るファイル。手で直さない。\n")
        f.write("// 千葉：校則データ v1（AI の下書きを文書と照らし合わせたもの）。千葉以外：全国の作業表の AI の下書き（人の確認前、draft: true）\n")
        f.write("// 校則の本文は含まない。null は「確かめられない」。位置：千葉は国土地理院、千葉以外は国土数値情報 学校データ（全国の学校の一覧から）\n")
        f.write("// edu：千葉は CHIBA-HS-EDU-2026、北海道は HOKKAIDO-HS-EDU-2026 の値。ほかは所在地だけで、空文字は「データなし」\n")
        f.write(f"const SCHOOL_DATA_VERSION = {json.dumps(version)};\n")
        f.write("const SCHOOL_DATA = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows))
        f.write("\n];\n")
    print(f"{len(rows)}校（{len(prefs)}都道府県） → {os.path.relpath(OUT)}")


if __name__ == "__main__":
    main()
