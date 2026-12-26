"""全国の校則データ（1つの表）と、都道府県ごとの公開の可否の表を作る

  python -I -X utf8 analysis/src/process/national_kousoku_data.py

入力：analysis/成果物/教育委員会への問い合わせ文.md の「5. 送った記録」（回答の正本。回答が来たらここを直す）
      analysis/dataset/processed/kousoku_national/worksheet_*.csv（千葉以外の作業表）
      analysis/dataset/chiba-kousoku-data/kousoku_items.csv（千葉）
出力：analysis/dataset/national-kousoku-data/（手で直さない）
      - prefecture_permission.csv：47都道府県の公開の可否（permission）
      - kousoku_items.csv：全国の学校の値と根拠の場所に、permission を付けたもの

- permission が NG の県は、学校の行だけを残し、文書の情報・校則の値・根拠を空にする
- 作業した人の名前とメモの列は出さない
"""
import csv
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RECORD = ROOT / "成果物" / "教育委員会への問い合わせ文.md"
SHEETS = ROOT / "dataset" / "processed" / "kousoku_national"
CHIBA = ROOT / "dataset" / "chiba-kousoku-data" / "kousoku_items.csv"
OUT = ROOT / "dataset" / "national-kousoku-data"

# 記録の状態 → 公開の可否。「反対なし」「学校に確認」は、許可でも拒否でもないので「要確認」にする
FLAGS = {
    "差し支えない": "公開OK",
    "差し支えない（条件つき）": "公開OK",
    "返事待ち": "回答待ち",
    "反対なし": "要確認",
    "学校に確認": "要確認",
    "利用できない": "NG",
}
KEEP_FOR_NG = {"prefecture_code", "prefecture_name", "permission", "school_code", "course", "school_name", "short_name"}
RULES = ["reason_stated", "revision_procedure", "student_voice", "guardian_voice", "penalty_stated", "jige_shomei",
         "hair_dye", "black_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup",
         "accessories", "smartphone", "part_time_job", "motorbike", "club_required", "off_campus", "off_campus_kinds",
         "political_activity", "gender_split"]
FIELDS = ["prefecture_code", "prefecture_name", "permission", "school_code", "course", "school_name", "short_name",
          "list_url", "doc_url", "doc_title", "doc_format", "doc_revised", "checked_on", "coverage_status",
          "value_status"] + RULES + ["evidence"]


def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def write(name, rows, fields):
    with open(OUT / name, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def permissions(code_of):
    """記録の表の行（日付・県・方法・担当・回答日・回答・**状態**）から、県ごとに1行にする"""
    out = {}
    for line in RECORD.read_text(encoding="utf-8").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        m = re.fullmatch(r"\*\*(.+?)\*\*", cells[-1])
        if not line.startswith("| 20") or len(cells) != 7 or not m or cells[1] not in code_of:
            continue
        if m[1] not in FLAGS:
            raise SystemExit(f"NG 知らない状態：{cells[1]} {m[1]}")
        if cells[1] in out:
            raise SystemExit(f"NG 同じ県が2行ある：{cells[1]}")
        out[cells[1]] = {
            "prefecture_code": code_of[cells[1]], "prefecture_name": cells[1], "permission": FLAGS[m[1]],
            "answer": m[1], "asked_on": cells[0],
            "answered_on": "" if "回答待ち" in cells[4] else re.sub(r"\s*までに回答$", " まで", cells[4]),
            "answer_note": cells[5],
        }
    missing = set(code_of) - set(out)
    if missing:
        raise SystemExit(f"NG 記録が無い県：{sorted(missing)}")
    return out


def main():
    code_of = {r["prefecture_name"]: r["prefecture_code"].zfill(2)
               for r in read(ROOT / "dataset" / "national-kousoku-status" / "prefecture_kousoku_status.csv")}
    perm = permissions(code_of)
    rows, seen = [], set()
    for path in sorted(SHEETS.glob("worksheet_*.csv")):
        for r in read(path):
            key = (r["school_code"], r["course"])
            if key in seen:
                raise SystemExit(f"NG 学校が重なっている：{key} {path.name}")
            seen.add(key)
            r["value_status"] = ("" if r["coverage_status"] not in ("全部", "一部")
                                 else "人が確認" if r["reviewer"] else "AIの値・人の確認前")
            rows.append(r)
    for r in read(CHIBA):
        r.update(prefecture_code="12", prefecture_name="千葉県",
                 value_status="文書と照合ずみ" if r["coverage_status"] in ("全部", "一部") else "")
        rows.append(r)
    for r in rows:
        r["prefecture_code"] = r["prefecture_code"].zfill(2)
        r["permission"] = perm[r["prefecture_name"]]["permission"]
        if r["permission"] == "NG":
            for c in FIELDS:
                if c not in KEEP_FOR_NG:
                    r[c] = ""
    rows.sort(key=lambda r: (r["prefecture_code"], r["school_code"], r["course"]))

    OUT.mkdir(parents=True, exist_ok=True)
    write("kousoku_items.csv", rows, FIELDS)
    schools, filled = Counter(), Counter()
    for r in rows:
        schools[r["prefecture_name"]] += 1
        filled[r["prefecture_name"]] += bool(r["value_status"])
    table = sorted(perm.values(), key=lambda p: p["prefecture_code"])
    for p in table:
        p.update(rows=schools[p["prefecture_name"]], rows_with_values=filled[p["prefecture_name"]])
    write("prefecture_permission.csv", table,
          ["prefecture_code", "prefecture_name", "permission", "answer", "asked_on", "answered_on", "answer_note",
           "rows", "rows_with_values"])
    for flag in ("公開OK", "回答待ち", "要確認", "NG"):
        names = [p["prefecture_name"] for p in table if p["permission"] == flag]
        print(flag, len(names), "都道府県", sum(schools[n] for n in names), "行 値あり", sum(filled[n] for n in names))
    print("合計", len(rows), "行 値あり", sum(filled.values()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
