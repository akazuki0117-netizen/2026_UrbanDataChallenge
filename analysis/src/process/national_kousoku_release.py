"""全国 校則公開状況データの公開版を、調査用データから作る

  python -I -X utf8 analysis/src/process/national_kousoku_release.py

入力：analysis/成果物/work/national_kousoku/（調査用。公開しない）
出力：analysis/dataset/national-kousoku-status/（公開版）

調査用からの変更（手で列を消さず、ここでだけ変える）：
- prefecture_policy_draft.csv → prefecture_kousoku_status.csv（名前から draft を外す）
- 未確認の候補だけの列 `candidates` を外す
- 県名しかないファイルに `prefecture_code` を足す（47都道府県の表から。表に無い県名は止める）
- 学校別の公開例は、学校コードの3〜4桁目が県コードと一致することを確かめる
"""
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "成果物" / "work" / "national_kousoku"
OUT = ROOT / "dataset" / "national-kousoku-status"


def read(name):
    with open(SRC / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def write(name, rows, fields):
    with open(OUT / name, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pref = read("prefecture_policy_draft.csv")
    code_of = {r["prefecture_name"]: f"{int(r['prefecture_code']):02d}" for r in pref}
    if len(code_of) != 47 or sorted(code_of.values()) != [f"{i:02d}" for i in range(1, 48)]:
        print("NG 47都道府県の表がそろっていない")
        return 1

    fields = [c for c in pref[0] if c != "candidates"]
    for r in pref:
        r["prefecture_code"] = code_of[r["prefecture_name"]]
    write("prefecture_kousoku_status.csv", pref, fields)

    problems = []
    for name in ("publication_rate_observations.csv", "prefecture_school_portals.csv",
                 "school_rule_publication_samples.csv", "school_check_unresolved.csv"):
        rows = read(name)
        for r in rows:
            if r["prefecture_name"] not in code_of:
                problems.append(f"{name}：表に無い県名 {r['prefecture_name']}")
                continue
            r["prefecture_code"] = code_of[r["prefecture_name"]]
            if r.get("school_code") and r["school_code"][2:4] != r["prefecture_code"]:
                problems.append(f"{name}：学校コードと県コードが合わない {r['school_code']} {r['prefecture_name']}")
        cols = list(rows[0])
        cols.insert(cols.index("prefecture_name"), "prefecture_code")
        write(name, rows, cols)

    qa = read("qa_domains.csv")
    write("qa_domains.csv", qa, list(qa[0]))

    if problems:
        print("\n".join("NG " + p for p in problems))
        return 1
    print(f"OK 公開版を書いた：{OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
