"""AI が抜き出した進路の数字（processed/career/<番号>.json）を、学校どうしで比べられる指標にする。

指標（どれも「その学校が公開している数字」から作る。公開していない学校は空）:
  univ4_share       4年制大学への進学者 ÷ 卒業者（進路の内訳から。大学・短大がまとめてある学校は univ_jc_share だけ）
  univ_jc_share     大学・短大への進学者 ÷ 卒業者
  vocational_share  専門学校などへの進学者 ÷ 卒業者
  employment_share  就職者 ÷ 卒業者
  natpub_per100     国公立大学の合格者（延べ）÷ 卒業者の目安 × 100
  career_type       大学進学中心（4年制大学 60%以上、または国公立合格が100人あたり10人以上）／就職中心（就職 40%以上）／
                    進学・就職混合（それ以外で内訳がある）／不明
  卒業者数が書いていない学校は、3年前の入試の募集人員を卒業者の目安にする（grad_basis = recruit_rN）。
  令和5年度より前の入試は手元にないので、令和7年3月卒業以前は令和5年度の募集人員で代用する（grad_basis に書く）
  令和4年3月卒業より前の数字（平成の数字など）は古すぎるので使わない（dropped に書く）
入力:  processed/career/*.json, processed/school_variables.csv
出力:  processed/school_career.csv
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/19_career_table.py
"""
import csv
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent


def reiwa(year_text):
    m = re.search(r"令和\s*(\d+)\s*年\s*3月", year_text or "")
    return int(m.group(1)) if m else None


def main():
    with (BASE / "processed" / "school_variables.csv").open(encoding="utf-8-sig") as f:
        var = {r["school_no"]: r for r in csv.DictReader(f)}
    out = []
    for p in sorted((BASE / "processed" / "career").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        no = d["school_no"]
        # 古すぎる数字（令和4年3月卒業より前）は比べない
        for kind, keys in (("destinations_year", ("graduates", "university_4yr", "junior_college", "univ_and_jc",
                                                  "vocational_school", "other_schools", "employment", "other",
                                                  "university_4yr_pct", "employment_pct")),
                           ("passes_year", ("national_public_passes", "private_passes"))):
            ry = reiwa(d.get(kind))
            if d.get(kind) and (ry is None or ry < 4):
                for k in keys:
                    d[k] = None
                d[kind + "_dropped"] = d[kind]
                d[kind] = None
        v = var.get(no, {})

        def grad_for(year_text):
            if d.get("graduates") and (year_text == d.get("destinations_year") or not d.get("destinations_year")):
                return d["graduates"], "graduates"  # 卒業者数が書いてあれば使う（中高一貫校は募集人員より多い）
            ry = reiwa(year_text)
            entry = ry - 3 if ry else None  # 令和8年3月卒業 → 令和5年度入試
            key = f"recruit_r{entry}" if entry and v.get(f"recruit_r{entry}") else "recruit_r5"
            return (int(v[key]) if v.get(key) else None), key

        g_dest, basis_dest = (d.get("graduates"), "graduates") if d.get("graduates") else grad_for(d.get("destinations_year"))
        share = lambda k: round(d[k] / g_dest, 3) if d.get(k) is not None and g_dest else None
        univ4 = share("university_4yr")
        if univ4 is None and d.get("university_4yr_pct") is not None:
            univ4 = round(d["university_4yr_pct"] / 100, 3)
        emp = share("employment")
        if emp is None and d.get("employment_pct") is not None:
            emp = round(d["employment_pct"] / 100, 3)
        univ_jc = share("univ_and_jc")
        if univ_jc is None and univ4 is not None:
            univ_jc = round(univ4 + (share("junior_college") or 0), 3)
        g_pass, basis_pass = grad_for(d.get("passes_year"))
        natpub = round(d["national_public_passes"] / g_pass * 100, 1) \
            if d.get("national_public_passes") is not None and g_pass else None
        if (univ4 is not None and univ4 >= 0.6) or (natpub is not None and natpub >= 10):
            ctype = "大学進学中心"
        elif emp is not None and emp >= 0.4:
            ctype = "就職中心"
        elif emp is not None or univ_jc is not None:
            ctype = "進学・就職混合"
        else:
            ctype = "不明"
        out.append({"school_no": no, "name": v.get("name", ""), "source_kind": d.get("source_kind"),
                    "destinations_year": d.get("destinations_year"), "passes_year": d.get("passes_year"),
                    "graduates_used": g_dest, "grad_basis": basis_dest, "univ4_share": univ4, "univ_jc_share": univ_jc,
                    "vocational_share": share("vocational_school"), "employment_share": emp,
                    "natpub_passes": d.get("national_public_passes"), "natpub_per100": natpub, "natpub_basis": basis_pass,
                    "career_type": ctype, "confidence": d.get("confidence"),
                    "dropped": " / ".join(x for x in (d.get("destinations_year_dropped"), d.get("passes_year_dropped")) if x)})
    dest = BASE / "processed" / "school_career.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    from collections import Counter
    print(len(out), "校", dict(Counter(r["career_type"] for r in out)), "->", dest)


if __name__ == "__main__":
    main()
