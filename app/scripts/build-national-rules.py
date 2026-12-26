"""千葉以外の校則データ（src/data/rulesNational.js）を、担当ごとの作業表から作る。

  python -I -X utf8 app/scripts/build-national-rules.py

載せるのは、公開の可否が「公開OK」の県だけ（analysis/dataset/national-kousoku-data/prefecture_permission.csv）。
回答が来たら、analysis/成果物/教育委員会への問い合わせ文.md の5章を直し、analysis/src/process/national_kousoku_data.py を動かしてから作り直す。
src/lib/permission.js（リンクを出してよい県）も同じように直す。県が食い違うと、このスクリプトは止まる。

入力：analysis/dataset/processed/kousoku_national/worksheet_*.csv（作業表）
      analysis/dataset/national-school-master/school_master.csv（所在地・位置）
校則の本文は、入力にも出力にも無い。
"""
import csv
import glob
import json
import math
import os
import re
from collections import Counter

# 値を付けた文書が定時制・通信制のもの。サイトは全日制の校則として見せるので載せない（作業表の note で確かめた）
NOT_FULL_TIME = {
    "D121220100090",  # 岐阜商業（定時制の文書）
    "D121220200053",  # 大垣商業（定時制の文書）
    "D122210000288",  # 三島長陵
    "D122210000607",  # 静岡中央
    "D124210050169",  # 北星
    "D124210050294",  # みえ夢学園
    "D124210050436",  # 伊勢まなび
    "D130210000288",  # 新宮（定時制の値）
    "D130210000340",  # 伊都中央（定時制の値）
    "D130210000377",  # 南紀
}

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
DATASET = os.path.join(ROOT, "analysis", "dataset")
OUT = os.path.join(ROOT, "app", "src", "data", "rulesNational.js")
OKINAWA_SHIFT = (3745, -12220)  # 地図では沖縄本島をずらして描いている
SHOWN = {"抽象的な表現のみ": "あいまい"}  # 画面の言葉にそろえる


def publish_prefs():
    with open(os.path.join(DATASET, "national-kousoku-data", "prefecture_permission.csv"), encoding="utf-8-sig") as f:
        prefs = {int(r["prefecture_code"]): r["prefecture_name"] for r in csv.DictReader(f) if r["permission"] == "公開OK"}
    with open(os.path.join(ROOT, "app", "src", "lib", "permission.js"), encoding="utf-8") as f:
        granted = {int(n) for n in re.search(r"GRANTED = new Set\(\[(.*?)\]\)", f.read())[1].split(",")}
    if granted != set(prefs):
        raise SystemExit(f"NG permission.js の GRANTED と公開OKの県が違う：{sorted(granted ^ set(prefs))}")
    return prefs


PUBLISH = publish_prefs()
ITEMS = [
    "reason_stated", "revision_procedure", "student_voice", "penalty_stated",
    "jige_shomei", "hair_dye", "black_dye", "hairstyle",
    "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    "smartphone", "part_time_job", "motorbike", "club_required",
]
EDU = ["A04", "A05", "A08", "A10", "A14"] + [f"B0{i}" for i in range(1, 9)] + [f"C0{i}" for i in range(1, 7)] + [f"D0{i}" for i in range(1, 9)]


def xy(lat, lon, pref):
    x = (float(lon) - 122) * math.cos(math.radians(36)) * 1000
    y = (46 - float(lat)) * 1000
    if pref == 47:
        x, y = x + OKINAWA_SHIFT[0], y + OKINAWA_SHIFT[1]
    return round(x, 1), round(y, 1)


def place_text(raw, doc_count):
    """根拠の場所。文書が複数あるときは「文書1 p3」の形にする"""
    if doc_count < 2:
        return "・".join(re.sub(r"^\d+:", "", p.strip()) for p in re.split(r"[・,、]", raw) if p.strip())
    docs = {}
    for place in re.split(r"[・,、]", raw):
        m = re.fullmatch(r"(\d+):(.+)", place.strip())
        no, where = (int(m[1]), m[2]) if m else (1, place.strip())
        docs.setdefault(no, []).append(where)
    return "／".join(f"文書{no} {'・'.join(docs[no])}" for no in sorted(docs))


def city_name(address, pref_name):
    rest = address.removeprefix(pref_name)
    m = re.match(r"(.+?郡.+?[町村]|.+?市|.+?区|.+?[町村])", rest)
    return m[1] if m else ""


def main():
    with open(os.path.join(DATASET, "national-school-master", "school_master.csv"), encoding="utf-8-sig") as f:
        master = {r["school_code"]: r for r in csv.DictReader(f)}
    sheet = {}
    for path in sorted(glob.glob(os.path.join(DATASET, "processed", "kousoku_national", "worksheet_*.csv"))):
        with open(path, encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                if int(r["prefecture_code"]) in PUBLISH and r["course"] in ("", "全日制") and r["school_code"] not in sheet:
                    sheet[r["school_code"]] = r
    rows, no, skipped = [], Counter(), []
    for code, r in sorted(sheet.items()):
        pref = int(r["prefecture_code"])
        pref_name = PUBLISH[pref]
        no[pref] += 1  # 値の有無によらず県の中で数えるので、学校が増えても番号は変わらない
        if r["coverage_status"] not in ("全部", "一部") or code in NOT_FULL_TIME:
            continue
        m = master.get(code)
        if not m:
            skipped.append(r["school_name"])
            continue
        urls = [u.strip() for u in r["doc_url"].split(";") if u.strip().startswith("http")]
        evidence = {}
        for part in r["evidence"].split(";"):
            key, _, where = part.partition("=")
            if key.strip() in ITEMS and where.strip():
                evidence[key.strip()] = place_text(where.strip(), len(urls))
        short = r["short_name"] or re.sub(r"^.+?[都道府県]立|高等学校$", "", r["school_name"])
        name = short + "高校"
        if "高等学校" in short:  # 「熊野青藍高等学校木本校舎」→「熊野青藍高校 木本校舎」
            short, _, campus = short.partition("高等学校")
            name = f"{short}高校 {campus}"
        # 位置が分からない学校は、一覧には出し、地図のピンだけ出さない
        x, y = xy(m["latitude"], m["longitude"], pref) if m["latitude"] else (None, None)
        edu = dict.fromkeys(EDU, "")
        edu.update(A04=city_name(m["address"], pref_name), A05=code, A08="全日制", A10=m["address"])
        rows.append({
            "id": code, "code": code, "no": f"{pref:02d}-{no[pref]:03d}", "pref": pref,
            "fullName": r["school_name"], "name": name, **({} if name == short + "高校" else {"short": short}),  # short は name から作れないときだけ
            "course": "全日制",
            "city": m["municipality_code"], "x": x, "y": y,
            "docTitle": r["doc_title"] or None, "docRevised": r["doc_revised"] or "書いていない",
            "checkedOn": r["checked_on"], "coverage": r["coverage_status"], "draft": not r["reviewer"],
            "listUrl": r["list_url"] or r["hp_url"] or (urls[0] if urls else ""),
            "docUrls": urls,
            "values": {i: SHOWN.get(r[i], r[i]) or None for i in ITEMS},
            "evidence": evidence, "edu": edu,
        })
    rows.sort(key=lambda r: r["no"])
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// app/scripts/build-national-rules.py が作るファイル。手で直さない\n")
        f.write("// 教育委員会から「差し支えない」と回答があった県だけ。校則の本文は含まない。null は「確かめられない」\n")
        f.write("export const NATIONAL_RULES = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows))
        f.write("\n];\n")
    print(len(rows), "校", dict(Counter(PUBLISH[r["pref"]] for r in rows)), "台帳に無く外した:", skipped)


if __name__ == "__main__":
    main()
