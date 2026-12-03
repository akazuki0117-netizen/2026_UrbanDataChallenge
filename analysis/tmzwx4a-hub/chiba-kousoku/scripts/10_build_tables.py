"""AI の判定結果（processed/coded/<番号>.json）を、配れる表にまとめる。

出力（いずれも本文は入れない。抜粋は100字以内）:
  processed/rules_long.csv    学校×課程×項目の縦長の表（API の土台）
    school_code, school_no, name, course, item, group, value, conditions, detail, excerpt,
    source_url, source_file, page, doc_version, confidence, codebook_version, coder, retrieved_at
  processed/rules_wide.csv    学校×課程ごとに1行、項目ごとに値だけを並べた表（分析・可視化用）
  processed/schools_doc.csv   学校×課程ごとの文書の情報（版・原文の有無・理由の説明・見直しの手続き など）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/10_build_tables.py
"""
import csv
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DOC_KEYS = ["doc_titles", "doc_version", "source_coverage", "has_rationale", "has_revision_procedure",
            "student_voice_in_revision", "guardian_voice_in_revision", "revision_frequency"]


def item_groups():
    """項目表 §3 から item → グループ名（頭髪・服装 など）と、項目の順番を取る。"""
    groups, order, group = {}, [], ""
    for line in (BASE / "codebook.md").read_text(encoding="utf-8").splitlines():
        m = re.match(r"### 3-\d+\. (.+)", line)
        if m:
            group = m.group(1)
        if line.startswith("## 4."):
            break
        if group and line.startswith("| `"):
            name = line.strip("|").split("|")[0].strip().strip("`")
            groups[name] = group
            order.append(name)
    return groups, order


def main():
    groups, order = item_groups()
    with (BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig") as f:
        schools = {r["school_no"]: r for r in csv.DictReader(f)}

    long_rows, wide_rows, doc_rows = [], [], []
    for p in sorted((BASE / "processed" / "coded").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        no = d["school_no"]
        s = schools.get(no, {})
        base = {"school_code": d.get("school_code") or s.get("school_code", ""), "school_no": no,
                "name": s.get("name", ""), "course": d.get("course", "")}
        doc = d.get("doc", {})
        doc_rows.append({**base, **{k: (" / ".join(doc[k]) if isinstance(doc.get(k), list) else doc.get(k, ""))
                                    for k in DOC_KEYS}})
        wide = dict(base, source_coverage=doc.get("source_coverage", ""))
        for it in d["items"]:
            long_rows.append({
                **base, "item": it["item"], "group": groups.get(it["item"], ""), "value": it["value"],
                "conditions": ";".join(it.get("conditions", [])), "detail": it.get("detail", ""),
                "excerpt": it.get("excerpt", ""), "source_url": it.get("source_url", ""),
                "source_file": it.get("source_file", ""), "page": it.get("page") or "",
                "doc_version": it.get("doc_version", ""), "confidence": it.get("confidence", ""),
                "codebook_version": d.get("codebook_version", ""), "coder": "ai:claude",
                "retrieved_at": s.get("retrieved_at", ""),
            })
            wide[it["item"]] = it["value"]
        wide_rows.append(wide)

    out = BASE / "processed"
    for name, rows, fields in [
        ("rules_long.csv", long_rows, list(long_rows[0].keys()) if long_rows else []),
        ("rules_wide.csv", wide_rows, ["school_code", "school_no", "name", "course", "source_coverage"] + order),
        ("schools_doc.csv", doc_rows, ["school_code", "school_no", "name", "course"] + DOC_KEYS),
    ]:
        with (out / name).open("w", newline="", encoding="utf-8-sig") as f:
            w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
            w.writeheader()
            w.writerows(rows)
        print(f"{name}: {len(rows)} 行")


if __name__ == "__main__":
    main()
