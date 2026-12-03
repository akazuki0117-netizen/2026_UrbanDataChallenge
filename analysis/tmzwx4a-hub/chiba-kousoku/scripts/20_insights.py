"""指標ごとに学校を2つに分けて、校則の違いを総当たりで比べ、差の大きいものを「インサイト」として文章にする。

比べる軸（学校の分け方）:
  都市部／郡部（市町村の人口密度の中央値で分ける）、人気の上位1/3／下位1/3（R8 志願倍率）、
  倍率が伸びた／下がった（R5→R8）、進学指導重点校／その他、普通科だけ／専門学科あり、
  大学進学中心／それ以外（進路の数字を公開している学校だけ）、駅の利用が多い／少ない（半径3km）
  ほかに、9つの学区のあいだで割合のばらつきが大きい規定も出す
比べるもの（指標）:
  規定の各項目について「その値か」（8校以上の値）と「禁止・指定か」「記載があるか」、文書の情報の各値
判定:
  割合の差（ポイント）と Fisher の正確検定の p。都市部／郡部以外の軸では、都市部と郡部に分けて同じ向きの差が
  残るかも見る（「地域をそろえても残る」）。比べる数が多いので、p < 0.05 でも偶然の可能性がある
対象：原文がそろった全日制
入力:  processed/rules_wide.csv, schools_doc.csv, school_variables.csv, school_career.csv
出力:  processed/insights.csv（全部の比較）、reports/insights.html（上位を文章と図で）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/20_insights.py
"""
import csv
import html
import importlib.util
import json
import math
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("dash", BASE / "scripts" / "11_build_dashboard.py")
dash = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dash)

DISTRICT = {  # 千葉県公立高校の学区（9学区）
    "千葉市": "第1学区（千葉）", **{m: "第2学区（葛南）" for m in ("市川市", "船橋市", "習志野市", "八千代市", "浦安市", "鎌ケ谷市")},
    **{m: "第3学区（東葛飾）" for m in ("松戸市", "柏市", "野田市", "流山市", "我孫子市")},
    **{m: "第4学区（印旛）" for m in ("成田市", "佐倉市", "四街道市", "八街市", "印西市", "白井市", "富里市")},
    **{m: "第5学区（香取・東総）" for m in ("銚子市", "旭市", "匝瑳市", "香取市", "多古町")},
    **{m: "第6学区（山武）" for m in ("東金市", "山武市", "大網白里市", "九十九里町")},
    **{m: "第7学区（夷隅・長生）" for m in ("茂原市", "いすみ市", "一宮町", "大多喜町")},
    **{m: "第8学区（安房）" for m in ("館山市", "鴨川市", "南房総市")},
    **{m: "第9学区（君津・市原）" for m in ("木更津市", "君津市", "富津市", "袖ケ浦市", "市原市")},
}
VALUE_LABEL = {
    "banned": "禁止", "banned_named": "名前を挙げて禁止", "banned_on_campus": "校内での活動を禁止", "night_banned": "夜の外出を禁止",
    "permission": "許可制", "notification": "届出制", "allowed": "認める", "vague": "基準があいまい", "free": "自由",
    "color_specified": "色を指定", "type_specified": "形を指定", "designated": "学校指定", "required": "必須",
    "recommended": "推奨", "numeric": "数字で基準", "knee": "膝が基準", "listed_no_rule": "並記だけ", "female_slacks_only": "女子のスラックスのみ",
    "free_choice": "性別を問わず選べる", "off_on_campus": "校内では使用禁止", "class_only": "授業中のみ禁止", "period_specified": "期間を決めて軽装",
    "flexible": "暑さに応じて自由", "specified": "定めあり", "criteria_listed": "対象を列挙", "mentioned": "あると書くだけ",
    "rules_stated": "禁止事項を明記", "implicit": "それとなく配慮", "explicit": "配慮を明記", "time_specified": "時刻を指定",
    "detailed": "誰が・どう決めるかまで", "per_rule": "規定ごと", "per_chapter": "章ごと", "overall": "全体の目的だけ",
    "student_council": "生徒会が発議・協議", "opinion_hearing": "生徒の意見を聞く", "record_only": "関わった記録だけ",
    "yes": "あり", "annual": "毎年度", "as_needed": "必要に応じて", "none": "なし", "not_mentioned": "記載なし",
    "__strict": "禁止・指定", "__mentioned": "記載あり", "alteration_only": "切る・折るの禁止だけ",
    "gender_neutral_rules": "男女の区別をなくした", "banned_indoor": "校内では着ない", "visible_only": "透けない・見えないもの",
    "by_request": "申し出で選べる", "gender_fixed": "性別で決まる", "school_only": "校内のみ", "optional": "私服可",
    "not_required": "求めないと明記", "partial": "一部可", "restricted": "制限あり", "explicitly_allowed": "認めると明記",
}
DOC_LABEL = {k: v[0] for k, v in dash.DOC_LABEL.items()}


def read(name):
    with (BASE / "processed" / name).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def fisher(a, b, c, d):
    """2×2 表 [[a,b],[c,d]] の両側 Fisher 正確検定。"""
    n, r1, c1 = a + b + c + d, a + b, a + c
    lf = lambda k: math.lgamma(k + 1)
    def p_of(x):
        return math.exp(lf(r1) + lf(n - r1) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(n - r1 - c1 + x))
    p0 = p_of(a)
    lo, hi = max(0, c1 - (n - r1)), min(r1, c1)
    return min(1.0, sum(p_of(x) for x in range(lo, hi + 1) if p_of(x) <= p0 * (1 + 1e-9)))


def main():
    var = {r["school_no"]: r for r in read("school_variables.csv")}
    doc = {r["school_no"]: r for r in read("schools_doc.csv")}
    car = {r["school_no"]: r for r in read("school_career.csv")} if (BASE / "processed" / "school_career.csv").exists() else {}
    rows = [r for r in read("rules_wide.csv") if r["course"] == "全日制" and r["source_coverage"] == "complete"]
    items = [c for c in rows[0] if c in dash.ITEM_LABEL]
    num = lambda r, k: float(var[r["school_no"]][k]) if var[r["school_no"]].get(k) not in ("", None) else None

    # 指標（学校ごとの 0/1）
    indicators = []
    for it in items:
        vals = {}
        for r in rows:
            vals[r[it]] = vals.get(r[it], 0) + 1
        for v, n in vals.items():
            if v != "unclear" and n >= 8 and len(rows) - n >= 8:
                indicators.append((dash.ITEM_LABEL[it], it, v, lambda r, it=it, v=v: r[it] == v))
        indicators.append((dash.ITEM_LABEL[it], it, "__strict", lambda r, it=it: dash.category(r[it]) == "strict"))
        indicators.append((dash.ITEM_LABEL[it], it, "__mentioned", lambda r, it=it: r[it] not in ("not_mentioned", "unclear")))
    for k, label in DOC_LABEL.items():
        vals = {}
        for r in rows:
            vals[doc[r["school_no"]][k]] = vals.get(doc[r["school_no"]][k], 0) + 1
        for v, n in vals.items():
            if n >= 8 and len(rows) - n >= 8:
                indicators.append((label, k, v, lambda r, k=k, v=v: doc[r["school_no"]][k] == v))

    dens_med = sorted(num(r, "pop_density_habitable") for r in rows)[len(rows) // 2]
    urban = lambda r: num(r, "pop_density_habitable") >= dens_med
    ratios = sorted(num(r, "ratio") for r in rows if num(r, "ratio") is not None)
    q1, q2 = ratios[len(ratios) // 3], ratios[2 * len(ratios) // 3]
    rid_med = sorted(num(r, "riders_within_3km") for r in rows)[len(rows) // 2]
    splits = [  # (名前, A の名前, B の名前, A か, B か, 地域をそろえて見るか)
        ("都市部と郡部", "都市部の学校", "郡部の学校", urban, lambda r: not urban(r), False),
        ("人気（志願倍率）", "人気の上位1/3", "人気の下位1/3", lambda r: (num(r, "ratio") or 0) >= q2,
         lambda r: num(r, "ratio") is not None and num(r, "ratio") < q1, True),
        ("倍率の伸び（R5→R8）", "倍率が伸びた学校", "倍率が下がった学校", lambda r: (num(r, "ratio_change_r5_r8") or 0) > 0,
         lambda r: num(r, "ratio_change_r5_r8") is not None and num(r, "ratio_change_r5_r8") < 0, True),
        ("進学指導重点校", "進学指導重点校", "その他の学校", lambda r: var[r["school_no"]].get("academic_focus") == "1",
         lambda r: var[r["school_no"]].get("academic_focus") == "0", True),
        ("学科", "普通科だけの学校", "専門学科・総合学科のある学校", lambda r: var[r["school_no"]].get("dept_type") == "普通のみ",
         lambda r: var[r["school_no"]].get("dept_type") not in ("普通のみ", ""), True),
        ("進路（公開校のみ）", "大学進学中心の学校", "進学・就職混合／就職中心の学校",
         lambda r: car.get(r["school_no"], {}).get("career_type") == "大学進学中心",
         lambda r: car.get(r["school_no"], {}).get("career_type") in ("進学・就職混合", "就職中心"), True),
        ("駅の利用（半径3km）", "駅の利用が多い学校", "駅の利用が少ない学校", lambda r: num(r, "riders_within_3km") >= rid_med,
         lambda r: num(r, "riders_within_3km") < rid_med, False),
    ]

    results = []
    for sname, an, bn, fa, fb, control in splits:
        A, B = [r for r in rows if fa(r)], [r for r in rows if fb(r)]
        for label, key, v, f in indicators:
            a, c = sum(1 for r in A if f(r)), sum(1 for r in B if f(r))
            if a + c < 6:
                continue
            pa, pb = a / len(A), c / len(B)
            p = fisher(a, len(A) - a, c, len(B) - c)
            kept = ""
            if control:  # 都市部・郡部それぞれで同じ向きの差が残るか
                diffs = []
                for g in (True, False):
                    Ag, Bg = [r for r in A if urban(r) == g], [r for r in B if urban(r) == g]
                    if len(Ag) >= 4 and len(Bg) >= 4:
                        diffs.append(sum(f(r) for r in Ag) / len(Ag) - sum(f(r) for r in Bg) / len(Bg))
                if len(diffs) == 2:
                    same = all(d * (pa - pb) > 0 for d in diffs) and min(abs(d) for d in diffs) >= abs(pa - pb) / 3
                    kept = "残る" if same else "地域で説明できる可能性"
            results.append({"split": sname, "group_a": an, "group_b": bn, "n_a": len(A), "n_b": len(B),
                            "item": key, "item_label": label, "value": v, "value_label": VALUE_LABEL.get(v, v),
                            "share_a": round(pa, 3), "share_b": round(pb, 3), "diff_pt": round((pa - pb) * 100, 1),
                            "p": round(p, 4), "controlled": kept})

    # 学区のばらつき
    by_d = {}
    for r in rows:
        by_d.setdefault(DISTRICT.get(var[r["school_no"]]["municipality"], "不明"), []).append(r)
    district_rows = []
    for label, key, v, f in indicators:
        shares = {d: sum(f(r) for r in rs) / len(rs) for d, rs in by_d.items() if len(rs) >= 4}
        if len(shares) >= 5:
            hi, lo = max(shares, key=shares.get), min(shares, key=shares.get)
            district_rows.append({"item_label": label, "value_label": VALUE_LABEL.get(v, v), "spread_pt": round((shares[hi] - shares[lo]) * 100),
                                  "high": hi, "high_share": round(shares[hi], 2), "low": lo, "low_share": round(shares[lo], 2),
                                  "shares": {d: round(s, 2) for d, s in sorted(shares.items())}})
    district_rows.sort(key=lambda x: -x["spread_pt"])
    seen_items, uniq = set(), []
    for x in district_rows:  # 同じ項目の言い換え（「記載あり」と「記載なし」など）は1つにする
        if x["item_label"] not in seen_items:
            seen_items.add(x["item_label"])
            uniq.append(x)
    district_rows = uniq

    dest = BASE / "processed" / "insights.csv"
    results.sort(key=lambda x: (x["p"], -abs(x["diff_pt"])))
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(results[0].keys()))
        w.writeheader()
        w.writerows(results)

    # 上位を選ぶ：p < 0.05、差 15ポイント以上。同じ項目の言い換え（値と禁止・指定など）は1つにまとめる
    def top(rs, k):
        seen, out = set(), []
        for x in sorted(rs, key=lambda x: (x["p"] >= 0.05, -abs(x["diff_pt"]))):
            if x["p"] >= 0.05 or abs(x["diff_pt"]) < 15 or (x["split"], x["item"]) in seen:
                continue
            seen.add((x["split"], x["item"]))
            out.append(x)
            if len(out) >= k:
                break
        return out

    def sentence(x):
        more = x["diff_pt"] > 0
        g1, g2 = (x["group_a"], x["group_b"]) if more else (x["group_b"], x["group_a"])
        s1, s2 = (x["share_a"], x["share_b"]) if more else (x["share_b"], x["share_a"])
        tail = {"残る": "都市部・郡部に分けても同じ向きの差が残る。", "地域で説明できる可能性": "都市部・郡部に分けると差が弱まる（地域の違いで説明できる可能性）。"}.get(x["controlled"], "")
        return (f"{g1}は、{g2}より「{x['item_label']}：{x['value_label']}」が多い"
                f"（{round(s1 * 100)}% 対 {round(s2 * 100)}%）。{tail}")

    by_split = {s[0]: top([x for x in results if x["split"] == s[0]], 8) for s in splits}
    overall = top([x for x in results if x["controlled"] != "地域で説明できる可能性"], 40)
    payload = {"by_split": {k: [dict(x, text=sentence(x)) for x in v] for k, v in by_split.items()},
               "splits": [{"name": s[0], "a": s[1], "b": s[2]} for s in splits],
               "district": district_rows[:15], "districts": sorted(by_d), "n": len(rows), "n_compare": len(results),
               "counts": {d: len(rs) for d, rs in by_d.items()}}
    tpl = (BASE / "scripts" / "insights_template.html").read_text(encoding="utf-8")
    out = BASE / "reports" / "insights.html"
    out.write_text(tpl.replace("/*__DATA__*/null", json.dumps(payload, ensure_ascii=False)), encoding="utf-8")
    print(f"学校 {len(rows)}、比較 {len(results)}、p<0.05 かつ差15pt以上 {sum(1 for x in results if x['p'] < .05 and abs(x['diff_pt']) >= 15)} -> {dest}, {out}")
    for k, v in by_split.items():
        print(f"■ {k}")
        for x in v[:5]:
            print("  ", sentence(x), f"(p={x['p']})")
    print("■ 学区で差が大きい")
    for x in district_rows[:6]:
        print(f"   {x['item_label']}：{x['value_label']} {x['high']} {round(x['high_share']*100)}% 〜 {x['low']} {round(x['low_share']*100)}%")


if __name__ == "__main__":
    main()
