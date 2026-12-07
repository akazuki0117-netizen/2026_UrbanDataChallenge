"""千葉県の校則一覧（学校番号）と teraren（文科省 13桁の学校コード）を、学校名で突き合わせる。

県の一覧は県立だけなので、teraren 側も「千葉県立〜」に絞り、「千葉県立」「高等学校／中学校」を外した名前で照合する。
定時制・通信制は、同じ学校の別の課程なので、全日制と同じ学校コードになる（多対1）。

入力:  processed/chiba_list.csv, raw/teraren_chiba_<日付>.json（いちばん新しいもの）
出力:  processed/school_codes.csv
       school_no, section, name, school_code, teraren_name, location, postal_code, match, rule_url, retrieved_at
       match = exact（名前が一致）/ manual（MANUAL で手で決めた）/ none（未対応・要確認）
使い方（chiba-kousoku/ で）: python -I scripts/03_match_codes.py
"""
import csv
import json
import re
import unicodedata
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent

# 名前だけでは決まらないものを手で決める: 県の学校番号 -> 13桁コード（理由をコメントで残す）
MANUAL: dict[str, str] = {}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKC", s)
    s = s.replace("ヶ", "ケ").replace("ケ", "ケ")
    s = re.sub(r"^千葉県立", "", s)
    s = re.sub(r"(高等学校|中学校|中等教育学校)$", "", s)
    return re.sub(r"\s+", "", s)


def main():
    raw = sorted((BASE / "raw").glob("teraren_chiba_*.json"))[-1]
    data = json.loads(raw.read_text(encoding="utf-8"))
    pref = [s for s in data["schools"] if s["name"].startswith("千葉県立")]

    by_key: dict[tuple[str, str], list[dict]] = {}
    for s in pref:
        kind = "中" if s["school_type"] == "C1" else "高"
        by_key.setdefault((kind, norm(s["name"])), []).append(s)
    by_code = {s["code"]: s for s in pref}

    rows = []
    with (BASE / "processed" / "chiba_list.csv").open(encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            kind = "中" if r["school_no"].startswith("中") else "高"
            key = norm(r["name"])
            if kind == "中":
                key = re.sub(r"中$", "", key)  # 県の一覧は「千葉中」「東葛飾中」と書く
            hit, match = None, "none"
            if r["school_no"] in MANUAL:
                hit, match = by_code.get(MANUAL[r["school_no"]]), "manual"
            else:
                cands = by_key.get((kind, key), [])
                if len(cands) == 1:
                    hit, match = cands[0], "exact"
            rows.append({
                "school_no": r["school_no"],
                "section": r["section"],
                "name": r["name"],
                "school_code": hit["code"] if hit else "",
                "teraren_name": hit["name"] if hit else "",
                "location": hit["location"] if hit else "",
                "postal_code": hit["postal_code"] if hit else "",
                "match": match,
                "rule_url": r["rule_url"],
                "retrieved_at": r["retrieved_at"],
            })

    out = BASE / "processed" / "school_codes.csv"
    with out.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    counts = {}
    for r in rows:
        counts[r["match"]] = counts.get(r["match"], 0) + 1
    print(counts, "->", out)
    for r in rows:
        if r["match"] == "none":
            print("  未対応:", r["school_no"], r["name"])
    used = {r["school_code"] for r in rows if r["school_code"]}
    rest = [s for s in pref if s["code"] not in used and s["school_type"] != "C1"]
    print(f"teraren 側で使われなかった県立高校 {len(rest)} 校:", ", ".join(s["name"] for s in rest))


if __name__ == "__main__":
    main()
