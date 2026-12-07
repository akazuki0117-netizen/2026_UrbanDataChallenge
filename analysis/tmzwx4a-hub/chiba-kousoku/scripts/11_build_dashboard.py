"""判定結果の表から、可視化のページ（1枚の HTML）を作る。

入力:  processed/rules_wide.csv, processed/schools_doc.csv, codebook.md
出力:  reports/dashboard.html（データを埋め込んだ1ファイル。外部ライブラリなし）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/11_build_dashboard.py

厳しさの区分（値 → 区分）は下の CATEGORY で決める。区分の考え方はページの中にも書く。
"""
import csv
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent

# 値 → 厳しさの区分。判定の値の意味は codebook.md を参照
CATEGORY = {
    "strict": {"banned", "banned_named", "banned_on_campus", "night_banned", "color_specified", "type_specified",
               "designated", "numeric", "gender_fixed", "required", "banned_indoor"},
    "conditional": {"permission", "notification", "partial", "knee", "time_specified", "restricted", "off_on_campus",
                    "class_only", "specified", "alteration_only", "visible_only", "by_request", "female_slacks_only",
                    "listed_no_rule", "period_specified", "school_only", "recommended"},
    "vague": {"vague", "banned_vague"},
    "lenient": {"allowed", "free", "free_choice", "optional", "none", "not_required", "flexible", "explicitly_allowed"},
}
# 厳しさの区分で見ない項目（規定の有無や配慮を記録する項目）
NOT_STRICTNESS = {"special_guidance", "belongings_check", "exam_club_restriction", "individual_consideration",
                  "gender_diversity", "sns", "summer_wear", "heat_measures", "postings_meetings"}

# 身だしなみの規定（髪・化粧・服装・持ち物の見た目）。禁止・指定の数を「細かさ」として数える
APPEARANCE = ["hair_color", "hair_perm", "hairstyle_specific", "hair_length", "hair_extension", "hair_accessory",
              "makeup", "piercing", "accessory", "nail", "eyebrow", "body_modification", "skirt_length", "sweater",
              "underwear_color", "socks", "shoes", "bag", "outerwear"]

ITEM_LABEL = {
    "hair_color": "染色・脱色", "hair_perm": "パーマ", "hairstyle_specific": "特定の髪型", "hair_length": "髪の長さ",
    "hair_extension": "エクステ", "natural_hair_proof": "地毛の証明", "hair_accessory": "髪留め",
    "makeup": "化粧", "piercing": "ピアス", "accessory": "装飾品", "nail": "ネイル", "eyebrow": "眉",
    "body_modification": "タトゥー・カラコン", "uniform": "制服の着用", "uniform_choice": "スラックス・スカートの選択",
    "skirt_length": "スカート丈", "sweater": "セーター", "underwear_color": "下着の色", "socks": "靴下", "shoes": "靴",
    "bag": "カバン", "outerwear": "コート・防寒着", "summer_wear": "夏の軽装", "sportswear_commute": "ジャージ登下校",
    "heat_measures": "暑さ対策", "smartphone": "スマホ", "unnecessary_items": "不要物", "belongings_check": "持ち物検査",
    "part_time_job": "アルバイト", "motorbike_license": "原付・二輪の免許", "motorbike_commute": "原付・二輪の通学",
    "car_license": "自動車の免許", "car_commute": "自動車通学", "bicycle_commute": "自転車通学", "helmet": "自転車ヘルメット",
    "curfew_overnight": "外泊・夜の外出", "restricted_places": "立ち入り禁止の場所", "sns": "SNS",
    "political_activity": "政治的活動", "dating": "異性交際", "leaving_campus": "在校中の外出",
    "postings_meetings": "掲示・集会", "exam_club_restriction": "考査前の部活停止", "special_guidance": "特別指導",
    "gender_diversity": "性の多様性", "individual_consideration": "個別の事情への配慮",
}
DOC_LABEL = {
    "has_rationale": ("規定の理由の説明", {"per_rule": "規定ごと", "per_chapter": "章ごと", "overall": "全体の目的だけ", "none": "なし"}),
    "has_revision_procedure": ("見直しの手続き", {"detailed": "誰が・どう決めるかまで", "mentioned": "見直す旨だけ", "none": "なし"}),
    "student_voice_in_revision": ("見直しへの生徒の関わり", {"student_council": "生徒会が発議・協議", "opinion_hearing": "意見を聞く",
                                                    "record_only": "関わった記録だけ", "none": "なし"}),
    "guardian_voice_in_revision": ("見直しで保護者の意見を聞く", {"yes": "聞く", "none": "なし"}),
    "revision_frequency": ("見直しの頻度", {"annual": "毎年度", "as_needed": "必要に応じて", "none": "なし"}),
}


def category(value):
    for k, vs in CATEGORY.items():
        if value in vs:
            return k
    return "not_mentioned" if value in ("not_mentioned", "unclear") else "other"


def main():
    with (BASE / "processed" / "rules_wide.csv").open(encoding="utf-8-sig") as f:
        wide = list(csv.DictReader(f))
    with (BASE / "processed" / "schools_doc.csv").open(encoding="utf-8-sig") as f:
        docs = {r["school_no"]: r for r in csv.DictReader(f)}
    items = [c for c in wide[0].keys() if c in ITEM_LABEL]

    def load(name, key):
        p = BASE / "processed" / name
        if not p.exists():
            return {}
        with p.open(encoding="utf-8-sig") as f:
            return {r[key]: r for r in csv.DictReader(f)}
    locs = load("school_locations.csv", "school_code")
    access = load("school_access.csv", "school_code")
    svars = load("school_variables.csv", "school_no")
    career = load("school_career.csv", "school_no")
    num = lambda v: float(v) if v not in ("", None) else None

    usable = [r for r in wide if r["source_coverage"] != "missing"]
    schools = []
    for r in usable:
        cats = {it: category(r[it]) for it in items}
        judged = [it for it in items if it not in NOT_STRICTNESS and cats[it] != "not_mentioned"]
        pts = {"strict": 1.0, "conditional": 0.5, "vague": 0.5, "lenient": 0.0}
        score = round(sum(pts.get(cats[it], 0.5) for it in judged) / len(judged), 3) if judged else None
        schools.append({
            "no": r["school_no"], "name": r["name"], "course": r["course"], "coverage": r["source_coverage"],
            "mentioned": sum(1 for it in items if cats[it] != "not_mentioned"),
            "strict": sum(1 for it in judged if cats[it] == "strict"), "score": score,
            "values": {it: r[it] for it in items},
            "lat": float(locs[r["school_code"]]["lat"]) if r["school_code"] in locs else None,
            "lng": float(locs[r["school_code"]]["lng"]) if r["school_code"] in locs else None,
            "station": access.get(r["school_code"], {}).get("nearest_station", ""),
            "station_km": float(access[r["school_code"]]["station_dist_km"]) if r["school_code"] in access else None,
            "bus_routes": int(access[r["school_code"]]["bus_routes_1km"]) if r["school_code"] in access else None,
            "vars": {k: num(svars.get(r["school_no"], {}).get(k)) for k in
                     ("pop_density_habitable", "riders_within_3km", "station_dist_km", "ratio", "ratio_change_r5_r8",
                      "under15_share")}
                    | {k: num(career.get(r["school_no"], {}).get(k)) for k in
                       ("univ4_share", "employment_share", "natpub_per100")},
            "career_type": career.get(r["school_no"], {}).get("career_type", ""),
            "academic_focus": svars.get(r["school_no"], {}).get("academic_focus", "") == "1",
            "dept_type": svars.get(r["school_no"], {}).get("dept_type", ""),
            "appearance_strict": sum(1 for it in APPEARANCE if cats.get(it) == "strict"),
        })

    item_rows = []
    for it in items:
        counts = {k: 0 for k in ["strict", "conditional", "vague", "lenient", "not_mentioned", "other"]}
        values = {}
        for r in usable:
            counts[category(r[it])] += 1
            values[r[it]] = values.get(r[it], 0) + 1
        item_rows.append({"item": it, "label": ITEM_LABEL[it], "strictness": it not in NOT_STRICTNESS,
                          "counts": counts, "values": values})

    doc_rows = []
    for key, (label, names) in DOC_LABEL.items():
        counts = {}
        for r in usable:
            v = docs.get(r["school_no"], {}).get(key, "") or "none"
            counts[v] = counts.get(v, 0) + 1
        doc_rows.append({"key": key, "label": label, "order": list(names.keys()), "names": names, "counts": counts})

    cat_of = {v: k for k, vs in CATEGORY.items() for v in vs}
    data = {"catOf": cat_of, "schools": schools, "items": item_rows, "docs": doc_rows, "total": len(wide), "usable": len(usable),
            "missing": [r["school_no"] + " " + r["name"] for r in wide if r["source_coverage"] == "missing"],
            "partial": [r["school_no"] + " " + r["name"] for r in wide if r["source_coverage"] == "partial"]}
    tpl = (BASE / "scripts" / "dashboard_template.html").read_text(encoding="utf-8")
    out = BASE / "reports" / "dashboard.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(tpl.replace("/*__DATA__*/null", json.dumps(data, ensure_ascii=False)), encoding="utf-8")
    print(f"{len(usable)} 校（全 {len(wide)}） -> {out}")


if __name__ == "__main__":
    main()
