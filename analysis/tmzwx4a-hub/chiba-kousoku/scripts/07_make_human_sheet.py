"""試行の学校のうち人が判定する3校について、空のシートを作る（AI の判定は見せない＝独立に判定する）。

codebook.md の表から item と選べる値を読み取り、学校×項目の行を作る。
出力:  processed/pilot/human_sheet.csv
       school_no, name, item, group, choices, value, conditions, excerpt, page, memo
       （value 以降を人が埋める。Excel で開ける UTF-8 BOM 付き）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/07_make_human_sheet.py
"""
import csv
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
# AI は試行の10校すべてを判定し、人はそのうち3校だけ判定する（短い・中くらい・長い校則から1校ずつ）
PILOT = ["001", "097", "025"]


def codebook_items():
    """codebook.md の §2（文書の情報）と §3（規定）の表から (group, item, choices) を取る。"""
    text = (BASE / "codebook.md").read_text(encoding="utf-8")
    items, group = [], ""
    for line in text.splitlines():
        if line.startswith("## 2."):
            group = "文書の情報"
        m = re.match(r"### 3-\d+\. (.+)", line)
        if m:
            group = m.group(1)
        if line.startswith("## 4."):
            break
        if not group or not line.startswith("| `"):  # §1 の欄の説明表は飛ばす
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        item = cells[0].strip("`")
        value_cell = cells[1] if group == "文書の情報" else cells[3]
        choices = re.findall(r"`([a-z0-9_]+)`", value_cell)
        if group != "文書の情報" and "not_mentioned" not in choices:
            choices.append("not_mentioned")
        if choices:
            items.append((group, item, " / ".join(choices + ["unclear"])))
    return items


def main():
    with (BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig") as f:
        names = {r["school_no"]: r["name"] for r in csv.DictReader(f)}
    items = codebook_items()
    out = BASE / "processed" / "pilot" / "human_sheet.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["school_no", "name", "item", "group", "choices", "value", "conditions", "excerpt", "page", "memo"])
        for no in PILOT:
            for group, item, choices in items:
                w.writerow([no, names[no], item, group, choices, "", "", "", "", ""])
    print(f"{len(PILOT)} 校 × {len(items)} 項目 = {len(PILOT) * len(items)} 行 -> {out}")


if __name__ == "__main__":
    main()
