"""校則と組み合わせる変数を、学校ごとの1つの表にまとめる。

使うデータ（raw/ に手で置く。取り方は README）:
  - 令和5〜8年度 千葉県公立高校 一般入学者選抜等 志願者確定数一覧（県教委、PDF）raw/admissions/r{5,6,7,8}kakuteiippan.pdf
      学校番号・学科・募集定員・募集人員・志願者確定数・倍率。＊＝女子のみ募集、※＝地域連携アクティブスクール
  - 教育用標準データセット SSDSE-A-2026（統計センター、市区町村）raw/municipal/SSDSE-A-2026.csv
      総人口・15歳未満人口・可住地面積・第1次産業就業者数 など
  - 国土数値情報 駅別乗降客数（S12-24）raw/geo/S12-24_GML/UTF-8/S12-24_NumberOfPassengers.geojson
入力:  processed/school_codes.csv, school_locations.csv, school_access.csv
出力:  processed/school_variables.csv（学校番号ごとに1行。定時制・通信制・中学は入試の欄が空）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/14_join_variables.py
"""
import csv
import io
import json
import math
import re
import unicodedata
from pathlib import Path

from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
RAW = BASE / "raw"


def read(name):
    with (BASE / "processed" / name).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


YEARS = [5, 6, 7, 8]  # 令和5〜8年度（県のサイトに残っている年度。どれも同じ形式の PDF）


def admissions(year=8):
    """県立全日制の行だけ読む（学校番号＝県の校則一覧の番号と同じ）。"""
    line = re.compile(r"^\s*([＊※]?)\s*(\d{1,3})\s+(\S+)\s+(\S+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)\s*$")
    per = {}
    for page in PdfReader(RAW / "admissions" / f"r{year}kakuteiippan.pdf").pages:
        text = page.extract_text()
        if "１．県立全日制" not in text:
            continue
        for l in text.splitlines():
            m = line.match(l)
            if not m:
                continue
            mark, no, name, dept, quota, recruit, appl, _ = m.groups()
            no = f"{int(no):03d}"
            d = per.setdefault(no, {"adm_name": name, "girls_only": 0, "active_school": 0, "depts": [],
                                    "quota": 0, "recruit": 0, "applicants": 0})
            d["girls_only"] |= mark == "＊"
            d["active_school"] |= mark == "※"
            d["depts"].append(dept)
            d["quota"] += int(quota.replace(",", ""))
            d["recruit"] += int(recruit.replace(",", ""))
            d["applicants"] += int(appl.replace(",", ""))
    for d in per.values():
        d["ratio"] = round(d["applicants"] / d["recruit"], 2) if d["recruit"] else ""
        kinds = set()
        for dep in d["depts"]:
            kinds.add("普通" if dep.startswith("普通") else "総合" if "総合学科" in dep else "専門")
        d["dept_type"] = "普通のみ" if kinds == {"普通"} else "総合学科" if "総合" in kinds and len(kinds) == 1 \
            else "専門のみ" if kinds == {"専門"} else "併設"
        d["depts"] = "・".join(d["depts"])
    return per


def municipal():
    rows = list(csv.reader(io.StringIO((RAW / "municipal" / "SSDSE-A-2026.csv").read_text(encoding="cp932"))))
    hdr = rows[2]
    col = {h: i for i, h in enumerate(hdr)}
    out = {}
    for r in rows[3:]:
        if len(r) < 3 or r[1] != "千葉県":
            continue
        num = lambda h: float(r[col[h]]) if r[col[h]] not in ("", "-", "…") else None
        pop, hab, u15, prim = num("総人口"), num("可住地面積"), num("15歳未満人口"), num("第1次産業就業者数")
        out[r[2]] = {"municipality": r[2], "pop": int(pop) if pop else "",
                     "pop_density_habitable": round(pop / (hab / 100), 1) if pop and hab else "",  # 人/km2（面積は ha）
                     "under15_share": round(u15 / pop, 3) if pop and u15 else "",
                     "primary_industry_workers": int(prim) if prim else ""}
    return out


def municipality_of(address):
    a = unicodedata.normalize("NFKC", address).replace("千葉県", "", 1)
    m = re.match(r"(.+?市)", a) or re.match(r".+?郡(.+?[町村])", a)
    return m.group(1)


def ridership():
    d = json.loads((RAW / "geo" / "S12-24_GML" / "UTF-8" / "S12-24_NumberOfPassengers.geojson").read_text(encoding="utf-8"))
    st = {}
    for f in d["features"]:
        p = f["properties"]
        pts = f["geometry"]["coordinates"]
        lat = sum(x[1] for x in pts) / len(pts)
        lng = sum(x[0] for x in pts) / len(pts)
        if not (34.7 <= lat <= 36.3 and 139.5 <= lng <= 141.1):
            continue
        key = p.get("S12_001g") or p["S12_001"]
        v = p.get("S12_057") or 0  # いちばん新しい年の乗降客数（人/日）
        s = st.setdefault(key, {"name": p["S12_001"], "lat": lat, "lng": lng, "riders": 0})
        s["riders"] += v or 0
    return list(st.values())


def km(a, b, c, d):
    p1, p2 = math.radians(a), math.radians(c)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(d - b) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def main():
    adm, mun, rides = admissions(8), municipal(), ridership()
    past = {y: admissions(y) for y in YEARS}
    desig = {r["school_no"]: r for r in read("school_designations.csv")} \
        if (BASE / "processed" / "school_designations.csv").exists() else {}
    locs = {r["school_code"]: r for r in read("school_locations.csv")}
    acc = {r["school_code"]: r for r in read("school_access.csv")}
    out = []
    for s in read("school_codes.csv"):
        loc = locs[s["school_code"]]
        lat, lng = float(loc["lat"]), float(loc["lng"])
        near = min(rides, key=lambda x: km(lat, lng, x["lat"], x["lng"]))
        riders_3km = sum(x["riders"] for x in rides if km(lat, lng, x["lat"], x["lng"]) <= 3)
        muni = municipality_of(loc["location"])
        a = adm.get(s["school_no"], {}) if re.fullmatch(r"\d{3}", s["school_no"]) else {}
        row = {"school_no": s["school_no"], "school_code": s["school_code"], "name": s["name"],
               **{k: acc[s["school_code"]][k] for k in ("nearest_station", "station_dist_km", "bus_routes_1km")},
               "nearest_station_riders": near["riders"], "riders_within_3km": riders_3km,
               **mun.get(muni, {"municipality": muni}),
               **{k: a.get(k, "") for k in ("adm_name", "depts", "dept_type", "quota", "recruit", "applicants", "ratio",
                                           "girls_only", "active_school")}}
        dz = desig.get(s["school_no"], {})  # 県教委「３つの方針」一覧（R4.12）の指定。scripts/16_designations.py
        row["academic_focus"] = dz.get("academic_focus", "")
        row["integrated_jh"] = dz.get("integrated_jh", "")
        row["credit_system"] = dz.get("credit_system", "")
        for y in YEARS:  # 年度ごとの倍率（学校全体＝志願者確定数÷募集人員）と募集人員（3年後の卒業者数の目安）
            row[f"ratio_r{y}"] = past[y].get(s["school_no"], {}).get("ratio", "") if a else ""
            row[f"recruit_r{y}"] = past[y].get(s["school_no"], {}).get("recruit", "") if a else ""
        if row.get("ratio_r5") not in ("", None) and row.get("ratio_r8") not in ("", None):
            row["ratio_change_r5_r8"] = round(row["ratio_r8"] - row["ratio_r5"], 2)
        else:
            row["ratio_change_r5_r8"] = ""
        if a and a["adm_name"] != s["name"]:
            print("  名前が違う（要確認）:", s["school_no"], s["name"], a["adm_name"])
        out.append(row)
    fields = list(out[0].keys())
    for r in out:
        for k in r:
            if k not in fields:
                fields.append(k)
    dest = BASE / "processed" / "school_variables.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(out)
    zen = [r for r in out if re.fullmatch(r"\d{3}", r["school_no"])]
    print(f"{len(out)} 行。全日制 {len(zen)} 校のうち入試データあり {sum(1 for r in zen if r['ratio'] != '')}、"
          f"市町村データなし {sum(1 for r in out if r.get('pop', '') == '')} -> {dest}")


if __name__ == "__main__":
    main()
