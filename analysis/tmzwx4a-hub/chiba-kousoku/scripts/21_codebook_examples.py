"""項目表（codebook.md）の各項目・各値について、定義と、実際にその値になった校則の書き方の例（判定の抜粋）を並べた手引きを作る。

人が判定するとき・判定結果を読むときに、「どう書いてあったらどの値になるか」を例で確かめるためのもの。
例は AI の判定（processed/coded/）のうち確からしさが high のものから、短い抜粋を最大3つ（学校名つき）選ぶ。
入力:  codebook.md, processed/coded/*.json, processed/school_codes.csv
出力:  codebook_guide.md
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/21_codebook_examples.py
"""
import csv
import importlib.util
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("ins", BASE / "scripts" / "20_insights.py")
_ins = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ins)
GENERIC = _ins.VALUE_LABEL  # 説明が空の値には、共通の日本語名を使う
DOC_KEYS = ["source_coverage", "has_rationale", "has_revision_procedure", "student_voice_in_revision",
            "guardian_voice_in_revision", "revision_frequency"]


def parse_codebook():
    """§2・§3 の表から、項目ごとに（グループ、名前、内容、値の定義 [(値, 説明)]、条件の語）を取る。"""
    text = (BASE / "codebook.md").read_text(encoding="utf-8")
    out, section, group = [], "", ""
    for line in text.splitlines():
        if line.startswith("## 2."):
            section, group = "doc", "文書の情報"
        elif line.startswith("## 3."):
            section = "rule"
        elif line.startswith("## 4."):
            break
        m = re.match(r"### 3-\d+\. (.+)", line)
        if m:
            group = m.group(1)
        if not section or not line.startswith("| `"):
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        name = cells[0].strip("`")
        if section == "doc":
            desc_cell = cells[1]
            what = desc_cell.split("：")[0] if "：" in desc_cell else desc_cell
            vals_cell = desc_cell.split("：", 1)[1] if "：" in desc_cell else ""
            conds = ""
        else:
            what, vals_cell, conds = cells[1], cells[3], cells[4]
        values = []
        for m in re.finditer(r"`([a-z0-9_]+)`\s*([^/`]*)", vals_cell):
            meaning = m.group(2).strip()
            meaning = re.split(r"[。]", meaning)[0].strip().strip("（）()").strip()
            values.append((m.group(1), meaning or GENERIC.get(m.group(1), "")))
        if not values:  # 自由記述の欄（文書名・版）は手引きに出さない
            continue
        out.append({"section": section, "group": group, "item": name, "what": re.sub(r"`|\*\*", "", what),
                    "values": values, "conditions": re.sub(r"`", "", conds)})
    return out


def main():
    names = {r["school_no"]: r["name"] for r in csv.DictReader((BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig"))}
    examples, counts = {}, {}
    for p in sorted((BASE / "processed" / "coded").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        if d["doc"].get("source_coverage") != "complete":
            continue
        no = d["school_no"]
        for k in DOC_KEYS:
            v = d["doc"].get(k)
            counts[(k, v)] = counts.get((k, v), 0) + 1
        for k, ev in (d["doc"].get("evidence") or {}).items():
            v = d["doc"].get(k)
            if ev.get("excerpt"):
                examples.setdefault((k, v), []).append((names.get(no, no), ev["excerpt"]))
        for it in d["items"]:
            key = (it["item"], it["value"])
            counts[key] = counts.get(key, 0) + 1
            if it.get("excerpt") and it.get("confidence") in ("high", "medium"):
                tag = "" if it["confidence"] == "high" else "※確からしさ中"
                examples.setdefault(key, []).append((names.get(no, no) + (f"、{tag}" if tag else ""), it["excerpt"],
                                                     it["confidence"]))
    for k in examples:  # 確からしさ high の例を先に
        examples[k].sort(key=lambda x: 0 if len(x) < 3 or x[2] == "high" else 1)
    total = len([p for p in (BASE / "processed" / "coded").glob("*.json")
                 if json.loads(p.read_text(encoding="utf-8"))["doc"].get("source_coverage") == "complete"])

    lines = ["# 項目表の手引き（値の定義と、実際の書き方の例）", "",
             f"- 元の項目表：[`codebook.md`](codebook.md)（v0.2）。この手引きは `scripts/21_codebook_examples.py` で作り直せる",
             f"- 例は、原文がそろった {total} 件の AI の判定から選んだ短い抜粋（確からしさ high を優先し、なければ中。中のものは「※確からしさ中」）。**AI の判定なので、例そのものが間違っていることもある**。値どうしで似た文が並んでいたら、判定がぶれている印（項目表 v0.3 で直す候補）",
             "- 「校数」はその値になった学校（課程）の数", "",
             "## 判定の共通ルール（要点）", "",
             "1. 書いてあることだけで判定する。書いていなければ `not_mentioned`（記載なし）",
             "2. 「華美でないもの」「高校生らしい」など基準があいまいなら `vague`",
             "3. 原則禁止で例外があるとき、例外が許可なら `permission`（許可制）、届出なら `notification`（届出制）、例外なしなら `banned`（禁止）",
             "4. 1つの規定が複数の観点に当たるときは、いちばん強い制限を値にし、残りを条件（conditions）に入れる",
             "5. 文書が食い違うときは新しい版。同じ版なら規程（細かい定め）を心得（心構え）より優先",
             "6. 定時制・通信制は全日制と別に判定する",
             "7. 項目が重なるときは狭い方に入れる（スマホの預かり → スマホの条件。持ち物検査は持ち物全般だけ）",
             "8. 原文が取れていないときは `not_mentioned` にせず、文書の情報の `source_coverage` を partial / missing にする", ""]
    group = None
    for e in parse_codebook():
        if e["group"] != group:
            group = e["group"]
            lines += [f"## {group}", ""]
        lines += [f"### `{e['item']}` — {e['what']}", ""]
        if e["conditions"] and e["conditions"] != "—":
            lines += [f"条件の語：{e['conditions']}", ""]
        lines += ["| 値 | 意味 | 校数 | こう書いてあったらこの値（例） |", "|---|---|---|---|"]
        vals = e["values"] + ([] if any(v == "not_mentioned" for v, _ in e["values"]) or e["section"] == "doc"
                              else [("not_mentioned", "記載なし")])
        for v, meaning in vals:
            ex = examples.get((e["item"], v), [])[:3]
            ex_txt = "<br>".join(f"「{x[1]}」（{x[0]}）" for x in ex) if ex else ("—" if v != "not_mentioned" else "その項目に当たる記述がない")
            lines.append(f"| `{v}` | {meaning} | {counts.get((e['item'], v), 0)} | {ex_txt} |")
        lines.append("")
    (BASE / "codebook_guide.md").write_text("\n".join(lines), encoding="utf-8")
    print("->", BASE / "codebook_guide.md", len(lines), "行")


if __name__ == "__main__":
    main()
