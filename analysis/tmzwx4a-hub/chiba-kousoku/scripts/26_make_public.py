"""リポジトリ（public）に入れる公開用の表を作る。原文の抜粋は入れず、値と根拠の場所（ファイル・ページ・URL）だけにする。

チームのルール（analysis/dataset/README.md）：校則の本文は無断転載禁止。値と根拠の場所だけを書き、本文は書かない。
県の資料（ガイドブック・3つの方針）も無断の複製・転用は禁止のため、文章は入れず、AI が自分の言葉で書いた要約とタグだけにする。
入力（手元だけ、.gitignore）: processed/rules_long.csv, processed/career/*.json, processed/profile/*.json
出力（git に入れる）:
  processed/public/rules_values.csv     学校×課程×項目の判定（値・条件・要約・根拠の場所）。抜粋なし
  processed/public/career_values.csv    進路の数字（人数・年度・確からしさ・注記）。根拠の抜粋なし
  processed/public/school_tags.csv      学校の学び・校風のタグ、紹介文・特色・こんな人に（AI の要約）。根拠の抜粋なし
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/26_make_public.py
"""
import csv
import json
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
OUT = BASE / "processed" / "public"


def write(name, rows):
    with (OUT / name).open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"{name}: {len(rows)} 行")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with (BASE / "processed" / "rules_long.csv").open(encoding="utf-8-sig") as f:
        rules = [{k: v for k, v in r.items() if k != "excerpt"} for r in csv.DictReader(f)]
    write("rules_values.csv", rules)

    career = []
    for p in sorted((BASE / "processed" / "career").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        row = {k: d.get(k) for k in ("school_no", "graduation_year", "destinations_year", "passes_year", "source_kind",
                                     "graduates", "university_4yr", "junior_college", "univ_and_jc", "vocational_school",
                                     "other_schools", "employment", "other", "university_4yr_pct", "employment_pct",
                                     "national_public_passes", "private_passes", "passes_summed", "passes_include_ronin",
                                     "confidence", "notes")}
        row["evidence_sources"] = " / ".join(sorted({e.get("source", "") for e in (d.get("evidence") or {}).values() if e.get("source")}))
        career.append(row)
    write("career_values.csv", career)

    tags = []
    for p in sorted((BASE / "processed" / "profile").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        tags.append({"school_no": d["school_no"], "summary": d.get("summary", ""), "programs": " / ".join(d.get("programs", [])),
                     "learn_tags": " / ".join(d.get("learn_tags", [])), "style_tags": " / ".join(d.get("style_tags", [])),
                     "for_students": " / ".join(d.get("for_students", [])), "highlights": " / ".join(d.get("highlights", [])),
                     "sources": "県立高校ガイドブック（R6.7）・３つの方針（R4.12）"})
    write("school_tags.csv", tags)


if __name__ == "__main__":
    main()
