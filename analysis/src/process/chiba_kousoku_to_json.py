"""確定した校則データ（CSV＝正本）から、アプリが読む JSON を作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/chiba_kousoku_to_json.py --version v1.0 [CSV] [JSON]
  CSV を省くと analysis/成果物/data/kousoku_items.csv、JSON を省くと analysis/成果物/data/kousoku.json
  先に検証スクリプトを流し、ERROR があれば作らない。--draft を付けると、ERROR があっても作る（試し用。公開しない）
要るもの：Python 3 だけ（標準ライブラリ）

JSON の決まり：
- 空欄（確かめられない）は null。「書いていない」とは別なので、アプリは null を「制限なし」と見せない
- 値ごとに中立な区分（制限・条件つき・抽象的な表現のみ・制限なし・記述なし など）を rule_kinds に入れる（色分け用。良し悪しではない）。null の区分は「確かめられない」
- 外の基準は criteria_mapping.csv のうち「確認済み」だけを入れる
- worker・reviewer（人の名前）と note（自由記述）は入れない
正本は CSV。JSON は手で直さず、CSV を直してから作り直す。
"""
import csv
import io
import json
import os
import subprocess
import sys
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DATA = os.path.join(ROOT, "analysis", "成果物", "data")
SCHEMA = os.path.join(DATA, "kousoku_items_schema.csv")
CRITERIA = os.path.join(DATA, "criteria_mapping.csv")
VALIDATE = os.path.join(ROOT, "analysis", "src", "process", "chiba_kousoku_validate.py")


def read(path):
    with io.open(path, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def school_id(no):
    """URL に日本語を入れないための id（app/design-drafts/openapi.yaml の SchoolId）。001 / 定01→teiji-01 / 通017→tsushin-017"""
    if no.startswith("定"):
        return "teiji-" + no[1:]
    if no.startswith("通"):
        return "tsushin-" + no[1:]
    return no


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--version" not in sys.argv:
        sys.exit("--version（例：v1.0）を付ける")
    version = sys.argv[sys.argv.index("--version") + 1]
    args = [a for a in args if a != version]
    src = args[0] if args else os.path.join(DATA, "kousoku_items.csv")
    out = args[1] if len(args) > 1 else os.path.join(DATA, "kousoku.json")

    check = subprocess.run([sys.executable, "-I", "-X", "utf8", VALIDATE, src], capture_output=True, text=True,
                           encoding="utf-8")
    last = check.stdout.strip().splitlines()[-1] if check.stdout.strip() else "検証の結果が無い"
    if check.returncode != 0 and "--draft" not in sys.argv:
        sys.exit(f"検証で ERROR があるので作らない：{last}\n（試しに作るなら --draft）")

    schema = read(SCHEMA)
    items = [r for r in schema if r["counted"] == "はい" or r["column"] == "off_campus_kinds"]
    rule_cols = [r["column"] for r in schema if r["counted"] == "はい" and r["group"] != "文書の情報"]
    kinds = {r["column"]: dict(zip(r["values"].split("/"), r["value_kinds"].split("/")))
             for r in schema if r.get("value_kinds")}
    criteria = [r for r in read(CRITERIA) if r["verification_status"] == "確認済み"]

    schools = []
    for r in read(src):
        ev = {}
        for e in r["evidence"].split(";"):
            if "=" in e:
                k, v = e.split("=", 1)
                ev[k.strip()] = v.strip()
        schools.append({
            "id": school_id(r["school_no"]),
            "school_no": r["school_no"],
            "course": r["course"],
            "school_code": r["school_code"],
            "school_name": r["school_name"],
            "short_name": r["short_name"],
            "coverage_status": r["coverage_status"] or None,
            "coverage_note": r["coverage_note"] or None,
            "document": {
                "urls": [u.strip() for u in r["doc_url"].split(";") if u.strip()],
                "title": r["doc_title"] or None,
                "format": r["doc_format"] or None,
                "revised": r["doc_revised"] or None,
                "checked_on": r["checked_on"] or None,
                "list_url": r["list_url"],
                "link_direct": r["link_direct"] or None,
                "revised_after_notice": r["revised_after_notice"] or None,
            },
            "rules": {c: (r[c] or None) for c in rule_cols},
            "rule_kinds": {c: (kinds.get(c, {}).get(r[c], r[c]) if r[c] else "確かめられない") for c in rule_cols},
            "off_campus_kinds": [k.strip() for k in r["off_campus_kinds"].split(";") if k.strip()],
            "evidence": ev,
            "reviewed": bool(r["review_result"]),
            "reviewed_on": r["reviewed_on"] or None,
        })

    data = {
        "data_version": version,
        "generated_on": date.today().isoformat(),
        "validation": last,
        "draft": check.returncode != 0,
        "about": "千葉県立高校の校則を、全校同じ項目・同じ値に整えたデータ。値と根拠の場所だけで、校則の本文は含まない。"
                 "null は確かめられない（文書が見つからない・一部しか読めない）で、「書いていない」とは別。",
        "sources_and_licenses": "analysis/成果物/出典と利用規約.md",
        "items": [{"id": r["column"], "label": r["label"], "group": r["group"],
                   "values": r["values"].split("/"),
                   "value_kinds": r["value_kinds"].split("/") if r.get("value_kinds") else None,
                   "counted": r["counted"] == "はい"} for r in items],
        "criteria": [{**{k: c[k] for k in ["item_id", "criteria_id", "kind", "criteria_name", "section", "source_url",
                                           "source_date", "summary"]},
                      "applies_to_values": None if c["applies_to_values"] in ("", "すべて")
                      else c["applies_to_values"].split(";")} for c in criteria],
        "schools": schools,
    }
    with io.open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"{len(schools)}校×課程を書いた：{out}（{version}、検証：{last}）")


if __name__ == "__main__":
    main()
