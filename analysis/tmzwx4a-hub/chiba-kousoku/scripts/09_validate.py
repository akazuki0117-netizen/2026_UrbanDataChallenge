"""AI の判定結果（processed/coded/<番号>.json）が項目表に沿っているかを確かめる。

確かめること:
  - JSON として読めるか、必要な欄があるか
  - §3 の全項目が項目表の順に1回ずつあるか
  - value・conditions が項目表に書いた語か（共通の値 not_mentioned / unclear は可）
  - 文書の情報の値が項目表に書いた語か
  - excerpt が100字以内で、原文（raw/text/<番号>.txt）の一部か（空白を除いて照合）
  - detail が60字以内か
使い方（chiba-kousoku/ で）:
  python -I -X utf8 scripts/09_validate.py 001 097      # 指定した学校
  python -I -X utf8 scripts/09_validate.py --all        # processed/coded/ の全部
  python -I -X utf8 scripts/09_validate.py --dir processed/pilot/ai --all
"""
import json
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
COMMON = {"not_mentioned", "unclear"}


def load_codebook():
    """項目表から、文書の情報と規定の項目ごとに使える値・条件の語を取る。"""
    text = (BASE / "codebook.md").read_text(encoding="utf-8")
    doc, items, order, section = {}, {}, [], ""
    for line in text.splitlines():
        if line.startswith("## 2."):
            section = "doc"
        elif line.startswith("## 3."):
            section = "rule"
        elif line.startswith("## 4."):
            break
        if not section or not line.startswith("| `"):
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        name = cells[0].strip("`")
        if section == "doc":
            doc[name] = set(re.findall(r"`([a-z0-9_]+)`", cells[1]))
        else:
            items[name] = {"values": set(re.findall(r"`([a-z0-9_]+)`", cells[3])) | COMMON,
                           "conditions": set(re.findall(r"`([a-z0-9_]+)`", cells[4]))}
            order.append(name)
    return doc, items, order


def squash(s):
    return re.sub(r"\s+", "", s or "")


def check(path, doc_cb, items_cb, order):
    errs = []
    try:
        d = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        return [f"JSON として読めない: {e}"]
    no = d.get("school_no", path.stem)
    src = BASE / "raw" / "text" / f"{no}.txt"
    text = squash(src.read_text(encoding="utf-8")) if src.exists() else ""

    for k, allowed in doc_cb.items():
        if not allowed:  # doc_titles・doc_version は自由記述
            continue
        v = d.get("doc", {}).get(k)
        if v not in allowed:
            errs.append(f"doc.{k} = {v!r} は項目表にない")
    for k, ev in d.get("doc", {}).get("evidence", {}).items():
        ex = squash(ev.get("excerpt", ""))
        if len(ev.get("excerpt", "")) > 100:
            errs.append(f"doc.evidence.{k}: 抜粋が100字を超える")
        if ex and ex not in text:
            errs.append(f"doc.evidence.{k}: 抜粋が原文に見つからない")

    got = [it.get("item") for it in d.get("items", [])]
    if got != order:
        missing = [x for x in order if x not in got]
        extra = [x for x in got if x not in items_cb]
        dup = sorted({x for x in got if got.count(x) > 1})
        errs.append(f"項目の並び・過不足が違う（不足 {missing}、余分 {extra}、重複 {dup}）")
    for it in d.get("items", []):
        name = it.get("item")
        if name not in items_cb:
            continue
        cb = items_cb[name]
        if it.get("value") not in cb["values"]:
            errs.append(f"{name}: value {it.get('value')!r} は項目表にない")
        bad = [c for c in it.get("conditions", []) if c not in cb["conditions"]]
        if bad:
            errs.append(f"{name}: conditions {bad} は項目表にない")
        if len(it.get("excerpt", "")) > 100:
            errs.append(f"{name}: 抜粋が100字を超える")
        ex = squash(it.get("excerpt", ""))
        if ex and ex not in text:
            errs.append(f"{name}: 抜粋が原文に見つからない")
        if len(it.get("detail", "")) > 60:
            errs.append(f"{name}: detail が60字を超える")
        if it.get("value") != "not_mentioned" and not ex:
            errs.append(f"{name}: 記載ありなのに抜粋が空")
    return errs


def main():
    args = sys.argv[1:]
    folder = BASE / "processed" / "coded"
    if "--dir" in args:
        i = args.index("--dir")
        folder = BASE / args[i + 1]
        args = args[:i] + args[i + 2:]
    doc_cb, items_cb, order = load_codebook()
    paths = sorted(folder.glob("*.json")) if "--all" in args else [folder / f"{a}.json" for a in args]
    ng = 0
    for p in paths:
        errs = check(p, doc_cb, items_cb, order) if p.exists() else ["ファイルがない"]
        if errs:
            ng += 1
            print(f"NG {p.stem}:")
            for e in errs[:30]:
                print("   ", e)
        else:
            print(f"OK {p.stem}")
    print(f"{len(paths)} 件中 NG {ng} 件")
    sys.exit(1 if ng else 0)


if __name__ == "__main__":
    main()
