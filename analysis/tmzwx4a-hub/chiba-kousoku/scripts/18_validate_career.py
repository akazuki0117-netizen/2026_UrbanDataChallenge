"""AI が抜き出した進路の数字（processed/career/<番号>.json）を確かめる。

確かめること：JSON として読めるか、欄がそろっているか、数字が整数（人）か 0〜100（％）か、
内訳の合計が卒業者数を超えていないか、根拠の抜粋が原文（raw/career_text/<番号>.txt）の一部で100字以内か。
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/18_validate_career.py 013 097 ... / --all
"""
import json
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
COUNTS = ["graduates", "university_4yr", "junior_college", "univ_and_jc", "vocational_school", "other_schools",
          "employment", "other", "national_public_passes", "private_passes"]
PCTS = ["university_4yr_pct", "employment_pct"]
REQ = ["school_no", "graduation_year", "destinations_year", "passes_year", "passes_include_ronin", "source_kind",
       *COUNTS, *PCTS, "passes_summed", "years_available", "evidence", "confidence", "notes"]


def squash(s):
    return re.sub(r"\s+", "", s or "")


def check(p):
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        return [f"JSON として読めない: {e}"]
    errs = [f"欄がない: {k}" for k in REQ if k not in d]
    if d.get("source_kind") not in ("destinations", "passes", "both", "none"):
        errs.append(f"source_kind が違う: {d.get('source_kind')}")
    for k in COUNTS:
        v = d.get(k)
        if v is not None and (not isinstance(v, int) or v < 0):
            errs.append(f"{k} は0以上の整数か null: {v!r}")
    for k in PCTS:
        v = d.get(k)
        if v is not None and not (isinstance(v, (int, float)) and 0 <= v <= 100):
            errs.append(f"{k} は0〜100か null: {v!r}")
    parts = [d.get(k) or 0 for k in ("university_4yr", "junior_college", "univ_and_jc", "vocational_school",
                                     "other_schools", "employment", "other")]
    if d.get("graduates") and sum(parts) > d["graduates"] * 1.02:
        errs.append(f"内訳の合計 {sum(parts)} が卒業者数 {d['graduates']} を超える（延べ数が混ざっていないか）")
    src = BASE / "raw" / "career_text" / f"{d.get('school_no', p.stem)}.txt"
    text = squash(src.read_text(encoding="utf-8")) if src.exists() else ""
    for k, ev in (d.get("evidence") or {}).items():
        ex = ev.get("excerpt", "")
        if len(ex) > 100:
            errs.append(f"evidence.{k}: 抜粋が100字を超える")
        if ex and squash(ex) not in text:
            errs.append(f"evidence.{k}: 抜粋が原文に見つからない")
    if d.get("confidence") not in ("high", "medium", "low"):
        errs.append("confidence が違う")
    if len(d.get("notes") or "") > 60:
        errs.append("notes が60字を超える")
    return errs


def main():
    folder = BASE / "processed" / "career"
    args = sys.argv[1:]
    paths = sorted(folder.glob("*.json")) if "--all" in args else [folder / f"{a}.json" for a in args]
    ng = 0
    for p in paths:
        errs = check(p) if p.exists() else ["ファイルがない"]
        print(("NG " if errs else "OK ") + p.stem)
        for e in errs:
            print("   ", e)
        ng += bool(errs)
    print(f"{len(paths)} 件中 NG {ng} 件")
    sys.exit(1 if ng else 0)


if __name__ == "__main__":
    main()
