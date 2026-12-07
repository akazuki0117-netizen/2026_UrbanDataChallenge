"""試行の10校で、AI の判定（processed/pilot/ai/<番号>.json）と人の判定（processed/pilot/human_sheet.csv）の一致を測る。

value（値）だけを比べる。人のシートで value が空の行は、まだ判定していないものとして飛ばす。
出力:
  processed/pilot/agreement.json        全体と項目ごとの一致率・Cohen の κ、件数
  processed/pilot/disagreements.csv     食い違った行（school_no, item, ai, human, ai_excerpt, human_memo）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/08_agreement.py
"""
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
PILOT = BASE / "processed" / "pilot"
DOC_ITEMS = ["has_rationale", "has_revision_procedure", "student_voice_in_revision",
             "guardian_voice_in_revision", "revision_frequency"]


def load_ai():
    ai = {}
    for p in sorted((PILOT / "ai").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        no = d["school_no"]
        for k in DOC_ITEMS:
            ai[(no, k)] = (d["doc"].get(k, ""), d["doc"].get("evidence", {}).get(k, {}).get("excerpt", ""))
        for it in d["items"]:
            ai[(no, it["item"])] = (it["value"], it.get("excerpt", ""))
    return ai


def kappa(pairs):
    """Cohen の κ（2人の判定者、名義尺度）。"""
    n = len(pairs)
    if n == 0:
        return None
    po = sum(a == b for a, b in pairs) / n
    ca, cb = Counter(a for a, _ in pairs), Counter(b for _, b in pairs)
    pe = sum(ca[k] * cb.get(k, 0) for k in ca) / (n * n)
    return None if pe == 1 else round((po - pe) / (1 - pe), 3)


def main():
    ai = load_ai()
    with (PILOT / "human_sheet.csv").open(encoding="utf-8-sig") as f:
        human = [r for r in csv.DictReader(f) if r["value"].strip()]

    by_item, pairs, dis = defaultdict(list), [], []
    for r in human:
        key = (r["school_no"], r["item"])
        if key not in ai:
            continue
        a, h = ai[key][0], r["value"].strip()
        pairs.append((a, h))
        by_item[r["item"]].append((a, h))
        if a != h:
            dis.append({"school_no": key[0], "item": key[1], "ai": a, "human": h,
                        "ai_excerpt": ai[key][1], "human_memo": r.get("memo", "")})

    result = {
        "compared": len(pairs),
        "agreement": round(sum(a == b for a, b in pairs) / len(pairs), 3) if pairs else None,
        "kappa": kappa(pairs),
        "by_item": {k: {"n": len(v), "agreement": round(sum(a == b for a, b in v) / len(v), 3), "kappa": kappa(v)}
                    for k, v in sorted(by_item.items())},
    }
    (PILOT / "agreement.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    with (PILOT / "disagreements.csv").open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=["school_no", "item", "ai", "human", "ai_excerpt", "human_memo"])
        w.writeheader()
        w.writerows(dis)
    print(f"比べた行 {result['compared']}、一致率 {result['agreement']}、κ {result['kappa']}、食い違い {len(dis)}")
    worst = sorted(result["by_item"].items(), key=lambda kv: kv[1]["agreement"])[:8]
    for k, v in worst:
        print(f"  {k}: {v['agreement']} (n={v['n']})")


if __name__ == "__main__":
    main()
