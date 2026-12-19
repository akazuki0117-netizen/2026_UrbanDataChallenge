"""モック用のデータ（mock/data.js）を、チームの校則データ公開版から作る。

元：analysis/dataset/chiba-kousoku-data/kousoku.json（v1.0。校則の本文は含まない。値・値の区分・根拠の場所だけ）
出力：mock/data.js（window.KOSOKU_DATA = {...}。モックを file:// で開いても読めるように JSON を JS にする）
使い方（リポジトリの一番上で）: python -I -X utf8 idea/tmzwx4a-hub/kousoku-karada/make_data.py
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
SRC = REPO / "analysis" / "dataset" / "chiba-kousoku-data" / "kousoku.json"


def main():
    d = json.loads(SRC.read_text(encoding="utf-8"))
    items = [{k: it.get(k) for k in ("id", "label", "group", "values", "value_kinds")} for it in d["items"]]
    schools = []
    for s in d["schools"]:
        schools.append({
            "no": s["school_no"], "course": s["course"], "name": s["school_name"], "short": s["short_name"],
            "coverage": s.get("coverage_status"), "rules": s.get("rules") or {}, "kinds": s.get("rule_kinds") or {},
            "evidence": s.get("evidence") or {}, "off_campus_kinds": s.get("off_campus_kinds") or [],
            "doc": {k: (s.get("document") or {}).get(k) for k in ("title", "revised", "checked_on", "urls")},
        })
    out = {"version": d["data_version"], "generated_on": d["generated_on"], "items": items, "schools": schools}
    dest = HERE / "mock" / "data.js"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text("window.KOSOKU_DATA = " + json.dumps(out, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"{len(schools)} 校×課程、{len(items)} 項目（{d['data_version']}）-> {dest}")
    private_quotes()


# チームの項目 → tmzwx4a-hub の AI 判定（項目表 v0.2）の項目。原文の抜粋を引くためだけに使う
QUOTE_MAP = {
    "hair_dye": ["hair_color", "hair_perm"], "hairstyle": ["hairstyle_specific", "hair_length"], "jige_shomei": ["natural_hair_proof"],
    "makeup": ["makeup", "eyebrow"], "accessories": ["piercing", "accessory"], "uniform_choice": ["uniform_choice"],
    "underwear_color": ["underwear_color"], "cold_wear": ["outerwear", "sweater"], "smartphone": ["smartphone"],
    "socks_shoes": ["socks", "shoes"], "motorbike": ["motorbike_license", "motorbike_commute"], "part_time_job": ["part_time_job"],
    "off_campus": ["curfew_overnight", "restricted_places", "dating", "sns"], "political_activity": ["political_activity"],
    "penalty_stated": ["special_guidance"],
}
DOC_MAP = {"reason_stated": "has_rationale", "revision_procedure": "has_revision_procedure",
           "student_voice": "student_voice_in_revision", "guardian_voice": "guardian_voice_in_revision"}


def private_quotes():
    """手元だけ：AI が判定の根拠にした原文の短い抜粋を mock/data_private.js にする（.gitignore。リポジトリには入れない）。
    校則の本文は無断転載禁止で、チームの決まりでもリポジトリに書かない。抜粋つきの判定（processed/coded/）が手元に無ければ何もしない。"""
    coded = REPO / "analysis" / "tmzwx4a-hub" / "chiba-kousoku" / "processed" / "coded"
    dest = HERE / "mock" / "data_private.js"
    if not coded.exists():
        print("抜粋つきの判定が手元に無いので、data_private.js は作らない")
        return
    out = {}
    for p in sorted(coded.glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        by = {i["item"]: i for i in d["items"]}
        q = {}
        for team, ours in QUOTE_MAP.items():
            rows = [{"t": by[o]["excerpt"], "page": by[o].get("page"), "url": by[o].get("source_url") or ""}
                    for o in ours if o in by and by[o].get("excerpt") and by[o]["value"] != "not_mentioned"]
            if rows:
                q[team] = rows
        ev = (d.get("doc") or {}).get("evidence") or {}
        for team, ours in DOC_MAP.items():
            if ev.get(ours, {}).get("excerpt"):
                q[team] = [{"t": ev[ours]["excerpt"], "page": ev[ours].get("page"), "url": ""}]
        if q:
            out[d["school_no"]] = q
    dest.write_text("window.KOSOKU_QUOTES = " + json.dumps(out, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"手元だけ：{len(out)} 校の抜粋 -> {dest}（git に入れない）")


if __name__ == "__main__":
    main()
