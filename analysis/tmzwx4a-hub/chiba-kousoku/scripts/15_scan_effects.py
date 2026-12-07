"""校則の各値と、学校の変数（地域・交通・人気）の関係を総当たりで洗い出す。

対象：原文がそろった全日制で、入試のデータがある学校。
やり方：項目ごと・値ごとに「その値の学校」と「それ以外の学校」に分け、変数の分布を Mann-Whitney の U で比べる。
  効果の大きさ＝順位双列相関 r（−1〜1。正なら「その値の学校」の方が変数が大きい）。p は正規近似の目安。
  比べる数が多い（数百）ので、p < 0.05 でも偶然の可能性がある。r の大きさと校数で読む。
入力:  processed/rules_wide.csv, schools_doc.csv, school_variables.csv
出力:  processed/analysis_effects.csv  item, value, n_value, n_other, variable, median_value, median_other, r, p
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/15_scan_effects.py
"""
import csv
import math
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
VARS = {"pop_density_habitable": "人口密度（人/km²、可住地）", "riders_within_3km": "半径3km内の駅の乗降客数",
        "station_dist_km": "最寄り駅までの距離（km）", "bus_routes_1km": "半径1km内のバス路線",
        "under15_share": "市町村の15歳未満の割合", "ratio": "志願倍率（R8）", "ratio_change_r5_r8": "志願倍率の変化（R5→R8）"}
DOC = ["has_rationale", "has_revision_procedure", "student_voice_in_revision", "guardian_voice_in_revision",
       "revision_frequency"]
MIN_N = 8


def read(name):
    with (BASE / "processed" / name).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def ranks(xs):
    order = sorted(range(len(xs)), key=lambda i: xs[i])
    r = [0.0] * len(xs)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def mann_whitney(a, b):
    n1, n2 = len(a), len(b)
    rk = ranks(a + b)
    u1 = sum(rk[:n1]) - n1 * (n1 + 1) / 2
    r = 2 * u1 / (n1 * n2) - 1  # 順位双列相関
    mu, sd = n1 * n2 / 2, math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12)
    z = (u1 - mu) / sd if sd else 0
    p = math.erfc(abs(z) / math.sqrt(2))
    return round(r, 3), round(p, 4)


def median(xs):
    s = sorted(xs)
    n = len(s)
    return round((s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2), 3)


def main():
    var = {r["school_no"]: r for r in read("school_variables.csv")}
    doc = {r["school_no"]: r for r in read("schools_doc.csv")}
    rows = [r for r in read("rules_wide.csv")
            if r["course"] == "全日制" and r["source_coverage"] == "complete" and var[r["school_no"]]["ratio"]]
    for r in rows:
        for k in DOC:
            r[k] = doc[r["school_no"]][k]
    items = [c for c in rows[0] if c not in ("school_code", "school_no", "name", "course", "source_coverage")]
    out = []
    for it in items:
        values = {}
        for r in rows:
            values.setdefault(r[it], []).append(r)
        for v, grp in values.items():
            if v in ("unclear",) or len(grp) < MIN_N or len(rows) - len(grp) < MIN_N:
                continue
            ids = {r["school_no"] for r in grp}
            for vk in VARS:
                a = [float(var[r["school_no"]][vk]) for r in grp if var[r["school_no"]][vk] != ""]
                b = [float(var[r["school_no"]][vk]) for r in rows if r["school_no"] not in ids and var[r["school_no"]][vk] != ""]
                if len(a) < MIN_N or len(b) < MIN_N:
                    continue
                rr, p = mann_whitney(a, b)
                out.append({"item": it, "value": v, "n_value": len(a), "n_other": len(b), "variable": vk,
                            "median_value": median(a), "median_other": median(b), "r": rr, "p": p})
    out.sort(key=lambda x: -abs(x["r"]))
    dest = BASE / "processed" / "analysis_effects.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    print(f"学校 {len(rows)}、比べた組 {len(out)}、|r|≥0.3 かつ p<0.01 は {sum(1 for x in out if abs(x['r']) >= .3 and x['p'] < .01)} -> {dest}")
    for x in out:
        if abs(x["r"]) >= 0.3 and x["p"] < 0.01:
            print(f"  {x['item']}={x['value']} (n={x['n_value']}) {VARS[x['variable']]}: {x['median_value']} 対 {x['median_other']}  r={x['r']} p={x['p']}")


if __name__ == "__main__":
    main()
