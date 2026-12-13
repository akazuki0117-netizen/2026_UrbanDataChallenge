"""学校ごとの特色と、校則の「地図」「型」を作る。

  校則の地図：各項目の判定を区分（禁止・指定／条件つき／基準があいまい／認める・自由／記載なし）の 0/1 に直し、
             主成分分析で2次元に縮める。近い点ほど校則が似ている
  校則の型  ：同じ 0/1 で k-means（k=4、何度か試して最もまとまりのよいもの）。型ごとに、ほかの型より多い規定を挙げる
  学校の特色：その学校の値が全体で少ない（25%以下）規定を、少ない順に。似ている学校は 0/1 の一致の多い順に3校
対象：原文がそろった全日制
入力:  processed/rules_wide.csv, schools_doc.csv, school_variables.csv, school_career.csv, school_locations.csv
出力:  reports/schools.html（地図・型・ヒートマップ・学校プロフィール）、reports/app.html（探す・比べるアプリ）、
       processed/school_profiles.csv
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/22_school_profiles.py
"""
import csv
import importlib.util
import json
from pathlib import Path

import numpy as np

BASE = Path(__file__).resolve().parent.parent


def load_module(name, file):
    spec = importlib.util.spec_from_file_location(name, BASE / "scripts" / file)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


dash = load_module("dash", "11_build_dashboard.py")
ins = load_module("ins", "20_insights.py")
CATS = ["strict", "conditional", "vague", "lenient", "not_mentioned"]


def read(name):
    p = BASE / "processed" / name
    if not p.exists():
        return []
    with p.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def kmeans(X, k, seed):
    rng = np.random.default_rng(seed)
    C = X[rng.choice(len(X), k, replace=False)]
    for _ in range(100):
        lab = ((X[:, None, :] - C[None]) ** 2).sum(-1).argmin(1)
        newC = np.array([X[lab == j].mean(0) if (lab == j).any() else C[j] for j in range(k)])
        if np.allclose(newC, C):
            break
        C = newC
    inertia = ((X - C[lab]) ** 2).sum()
    return lab, inertia


def main():
    rows = [r for r in read("rules_wide.csv") if r["course"] == "全日制" and r["source_coverage"] == "complete"]
    var = {r["school_no"]: r for r in read("school_variables.csv")}
    doc = {r["school_no"]: r for r in read("schools_doc.csv")}
    car = {r["school_no"]: r for r in read("school_career.csv")}
    loc = {r["school_code"]: r for r in read("school_locations.csv")}
    items = [c for c in rows[0] if c in dash.ITEM_LABEL]
    cat = lambda r, it: dash.category(r[it]) if dash.category(r[it]) in CATS else "vague"

    # 0/1 の行列（学校 × 項目×区分）
    cols = [(it, c) for it in items for c in CATS]
    X = np.array([[1.0 if cat(r, it) == c else 0.0 for it, c in cols] for r in rows])
    keep = X.std(0) > 0
    Xc = X[:, keep] - X[:, keep].mean(0)
    U, S, Vt = np.linalg.svd(Xc, full_matrices=False)
    pcs = U[:, :10] * S[:10]
    explained = (S ** 2 / (S ** 2).sum())[:2]
    best = min((kmeans(pcs, 4, s) for s in range(30)), key=lambda t: t[1])
    labels = best[0]
    # 型の番号を「地図の横軸（第1主成分）の平均」の順にそろえる
    order = np.argsort([pcs[labels == j, 0].mean() for j in range(4)])
    remap = {int(o): i for i, o in enumerate(order)}
    labels = np.array([remap[int(l)] for l in labels])

    # 型ごとの特徴：ほかの型より多い（区分）
    types = []
    for j in range(4):
        m = labels == j
        feats = []
        for ci, (it, c) in enumerate(cols):
            a, b = X[m, ci].mean(), X[~m, ci].mean()
            if a - b >= 0.25:
                feats.append({"item": dash.ITEM_LABEL[it], "cat": c, "in": round(a, 2), "out": round(b, 2), "d": round(a - b, 2)})
        feats.sort(key=lambda x: -x["d"])
        members = [rows[i] for i in np.where(m)[0]]
        num = lambda k: [float(var[r["school_no"]][k]) for r in members if var[r["school_no"]].get(k) not in ("", None)]
        med = lambda xs: round(float(np.median(xs)), 2) if xs else None
        types.append({"id": j, "n": int(m.sum()), "features": feats[:8],
                      "density": med(num("pop_density_habitable")), "ratio": med(num("ratio")),
                      "focus": sum(1 for r in members if var[r["school_no"]].get("academic_focus") == "1"),
                      "examples": [r["name"] for r in members][:12]})

    # 値ごとの割合（全体）
    share = {}
    for it in items:
        for r in rows:
            share[(it, r[it])] = share.get((it, r[it]), 0) + 1 / len(rows)

    profiles, out_csv = [], []
    for i, r in enumerate(rows):
        no = r["school_no"]
        v, c = var.get(no, {}), car.get(no, {})
        rare = sorted(((share[(it, r[it])], it) for it in items if share[(it, r[it])] <= 0.25), key=lambda x: x[0])
        feats = [{"item": dash.ITEM_LABEL[it], "value": ins.VALUE_LABEL.get(r[it], r[it]), "share": round(s, 2),
                  "cat": cat(r, it)} for s, it in rare[:7]]
        sims = np.argsort(-(X @ X[i]))  # 一致する 0/1 の数（自分を除く）
        similar = [rows[j]["name"] for j in sims if j != i][:3]
        app = sum(1 for it in dash.APPEARANCE if cat(r, it) == "strict")
        mun = v.get("municipality", "")
        p = {"no": no, "name": r["name"], "type": int(labels[i]), "x": round(float(pcs[i, 0]), 3), "y": round(float(pcs[i, 1]), 3),
             "district": ins.DISTRICT.get(mun, ""), "municipality": mun,
             "urban": bool(v.get("pop_density_habitable")) and float(v["pop_density_habitable"]) >= 3000,
             "density": float(v["pop_density_habitable"]) if v.get("pop_density_habitable") else None,
             "ratio": float(v["ratio"]) if v.get("ratio") else None,
             "ratio_change": float(v["ratio_change_r5_r8"]) if v.get("ratio_change_r5_r8") not in ("", None) else None,
             "dept": v.get("depts", ""), "focus": v.get("academic_focus") == "1", "integrated": v.get("integrated_jh") == "1",
             "career_type": c.get("career_type", "") or "未公開", "univ4": float(c["univ4_share"]) if c.get("univ4_share") else None,
             "employment": float(c["employment_share"]) if c.get("employment_share") else None,
             "appearance": app, "mentioned": sum(1 for it in items if cat(r, it) != "not_mentioned"),
             "features": feats, "similar": similar,
             "revision": doc.get(no, {}).get("has_revision_procedure", ""), "student_voice": doc.get(no, {}).get("student_voice_in_revision", ""),
             "rationale": doc.get(no, {}).get("has_rationale", ""), "version": doc.get(no, {}).get("doc_version", ""),
             "cells": {it: cat(r, it) for it in items}, "values": {it: ins.VALUE_LABEL.get(r[it], r[it]) for it in items},
             "raw": {it: r[it] for it in items}}
        profiles.append(p)
        out_csv.append({"school_no": no, "name": r["name"], "rule_type": int(labels[i]) + 1, "map_x": p["x"], "map_y": p["y"],
                        "distinctive": " / ".join(f"{f['item']}：{f['value']}（全体の{round(f['share'] * 100)}%）" for f in feats),
                        "similar_schools": "・".join(similar)})

    # ヒートマップの列：区分のばらつきが大きい項目から
    spread = sorted(items, key=lambda it: -len({cat(r, it) for r in rows}) - np.std([CATS.index(cat(r, it)) for r in rows]))
    heat_items = [it for it in items if it in spread[:30]]
    heat_items.sort(key=lambda it: list(dash.ITEM_LABEL).index(it))

    with (BASE / "processed" / "school_profiles.csv").open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(out_csv[0].keys()))
        w.writeheader()
        w.writerows(out_csv)
    payload = {"profiles": profiles, "types": types, "explained": [round(float(e), 3) for e in explained],
               "heat_items": [{"item": it, "label": dash.ITEM_LABEL[it]} for it in heat_items],
               "item_labels": {it: dash.ITEM_LABEL[it] for it in items},
               "values_label": ins.VALUE_LABEL, "doc_label": {k: v[1] for k, v in dash.DOC_LABEL.items()}}
    data = json.dumps(payload, ensure_ascii=False)
    for tname, oname in (("schools_template.html", "schools.html"), ("app_template.html", "app.html")):
        tp = BASE / "scripts" / tname
        if tp.exists():
            (BASE / "reports" / oname).write_text(tp.read_text(encoding="utf-8").replace("/*__DATA__*/null", data), encoding="utf-8")
    print(f"{len(rows)} 校、説明できる割合 第1 {explained[0]:.0%} 第2 {explained[1]:.0%}")
    for t in types:
        print(f"型{t['id'] + 1}: {t['n']}校 密度 {t['density']} 倍率 {t['ratio']} 重点校 {t['focus']} 例 {'、'.join(t['examples'][:6])}")
        for f in t["features"][:6]:
            print(f"    {f['item']}={f['cat']} {f['in']} 対 {f['out']}")


if __name__ == "__main__":
    main()
