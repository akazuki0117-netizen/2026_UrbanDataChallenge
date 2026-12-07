"""試作サービス「高校さがし 千葉」のデータを1つにまとめ、reports/finder.html を作る。

学校選びの中心は「学べること」「校風」「卒業後の進路」「通いやすさ」。校則は補足（折りたたみ・任意の条件）にとどめる。
入力:  processed/profile/*.json（AI が付けた学び・校風のタグと紹介）、school_variables.csv、school_career.csv、
       school_locations.csv、school_codes.csv、rules_wide.csv、schools_doc.csv
出力:  reports/finder.html（scripts/finder_template.html にデータを埋め込む）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/25_finder_data.py
"""
import csv
import importlib.util
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent


def load_module(name, file):
    spec = importlib.util.spec_from_file_location(name, BASE / "scripts" / file)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


ins = load_module("ins", "20_insights.py")
dash = load_module("dash", "11_build_dashboard.py")


def read(name):
    p = BASE / "processed" / name
    if not p.exists():
        return []
    with p.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def fnum(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def main():
    codes = {r["school_no"]: r for r in read("school_codes.csv") if re.fullmatch(r"\d{3}", r["school_no"])}
    var = {r["school_no"]: r for r in read("school_variables.csv")}
    car = {r["school_no"]: r for r in read("school_career.csv")}
    loc = {r["school_code"]: r for r in read("school_locations.csv")}
    rules = {r["school_no"]: r for r in read("rules_wide.csv") if r["course"] == "全日制"}
    doc = {r["school_no"]: r for r in read("schools_doc.csv")}
    schools = []
    for no, c in sorted(codes.items()):
        pf = BASE / "processed" / "profile" / f"{no}.json"
        if not pf.exists():
            continue
        p = json.loads(pf.read_text(encoding="utf-8"))
        v, k, l = var.get(no, {}), car.get(no, {}), loc.get(c["school_code"], {})
        r = rules.get(no)
        rule_note = None
        if r and r["source_coverage"] == "complete":
            app = sum(1 for it in dash.APPEARANCE if dash.category(r[it]) == "strict")
            rule_note = {
                "appearance": app,
                "items": {it: ins.VALUE_LABEL.get(r[it], r[it]) for it in
                          ("hair_color", "hairstyle_specific", "makeup", "uniform_choice", "smartphone", "part_time_job",
                           "motorbike_commute", "bicycle_commute")},
                "raw": {it: r[it] for it in ("hair_color", "hairstyle_specific", "uniform_choice", "smartphone", "part_time_job",
                                             "motorbike_commute")},
                "student_voice": doc.get(no, {}).get("student_voice_in_revision", ""),
                "url": c["rule_url"],
            }
        schools.append({
            "no": no, "name": c["name"], "full": c["teraren_name"], "summary": p.get("summary", ""),
            "programs": p.get("programs", []), "learn": p.get("learn_tags", []), "style": p.get("style_tags", []),
            # 根拠の抜粋（県の資料の文章）は公開するページに入れない（無断の複製・転用は禁止のため）
            "for": p.get("for_students", []), "highlights": p.get("highlights", []), "evidence": {},
            "district": ins.DISTRICT.get(v.get("municipality", ""), ""), "municipality": v.get("municipality", ""),
            "address": c["location"], "lat": fnum(l.get("lat")), "lng": fnum(l.get("lng")),
            "station": v.get("nearest_station", ""), "station_km": fnum(v.get("station_dist_km")),
            "bus": int(v["bus_routes_1km"]) if v.get("bus_routes_1km") else None,
            "ratios": [fnum(v.get(f"ratio_r{y}")) for y in (5, 6, 7, 8)],
            "girls": v.get("girls_only") in ("1", "True", "true"), "focus": v.get("academic_focus") == "1",
            "integrated": v.get("integrated_jh") == "1", "credit": v.get("credit_system") == "1",
            "active": v.get("active_school") in ("1", "True", "true"),
            "career_type": k.get("career_type", "") or "", "univ4": fnum(k.get("univ4_share")),
            "employment": fnum(k.get("employment_share")), "vocational": fnum(k.get("vocational_share")),
            "career_year": k.get("destinations_year") or k.get("passes_year") or "",
            "rules": rule_note,
        })
    learn = sorted({t for s in schools for t in s["learn"]}, key=lambda t: -sum(t in s["learn"] for s in schools))
    style = sorted({t for s in schools for t in s["style"]}, key=lambda t: -sum(t in s["style"] for s in schools))
    payload = {"schools": schools, "learn_tags": learn, "style_tags": style,
               "districts": sorted({s["district"] for s in schools if s["district"]})}
    tpl = (BASE / "scripts" / "finder_template.html").read_text(encoding="utf-8")
    out = BASE / "reports" / "finder.html"
    out.write_text(tpl.replace("/*__DATA__*/null", json.dumps(payload, ensure_ascii=False)), encoding="utf-8")
    print(f"{len(schools)} 校 -> {out}")


if __name__ == "__main__":
    main()
