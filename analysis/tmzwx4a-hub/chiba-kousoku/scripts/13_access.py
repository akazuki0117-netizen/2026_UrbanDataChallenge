"""学校ごとに、公共交通の便（最寄り駅までの距離、近くのバス停・バス路線の数）を出す。

データ（国土交通省 国土数値情報。出典を書けば利用可。raw/geo/ に手で置く。取り方は README）:
  - 鉄道（N02-24、2024年）     raw/geo/N02-24_GML/UTF-8/N02-24_Station.geojson
  - バス停留所（P11-22、千葉県、2022年） raw/geo/P11-22_12_GML/P11-22_12_GML/P11-22_12.xml
入力:  processed/school_locations.csv
出力:  processed/school_access.csv
       school_code, nearest_station, station_line, station_dist_km, bus_stops_500m, bus_stops_1km, bus_routes_1km
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/13_access.py
"""
import csv
import json
import math
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
GEO = BASE / "raw" / "geo"
BBOX = (34.7, 36.3, 139.5, 141.1)  # 千葉県と、県境の向こうの駅も入る範囲（緯度・経度）


def km(lat1, lng1, lat2, lng2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def stations():
    d = json.loads((GEO / "N02-24_GML" / "UTF-8" / "N02-24_Station.geojson").read_text(encoding="utf-8"))
    out = {}
    for f in d["features"]:
        pts = f["geometry"]["coordinates"]
        lng = sum(p[0] for p in pts) / len(pts)
        lat = sum(p[1] for p in pts) / len(pts)
        if not (BBOX[0] <= lat <= BBOX[1] and BBOX[2] <= lng <= BBOX[3]):
            continue
        p = f["properties"]
        key = p.get("N02_005g") or (p["N02_005"] + p["N02_003"])  # 同じ駅（乗換駅）をまとめる
        out.setdefault(key, {"name": p["N02_005"], "lines": set(), "lat": lat, "lng": lng})
        out[key]["lines"].add(p["N02_003"])
    return list(out.values())


def bus_stops():
    t = (GEO / "P11-22_12_GML" / "P11-22_12_GML" / "P11-22_12.xml").read_text(encoding="utf-8")
    pos = {m.group(1): tuple(map(float, m.group(2).split()))
           for m in re.finditer(r'<gml:Point gml:id="([^"]+)">\s*<gml:pos>([^<]+)</gml:pos>', t)}
    stops = []
    for m in re.finditer(r'<ksj:BusStop [^>]*>([\s\S]*?)</ksj:BusStop>', t):
        body = m.group(1)
        ref = re.search(r'xlink:href="#([^"]+)"', body).group(1)
        lat, lng = pos[ref]
        routes = set(re.findall(r"<ksj:brn>([^<]+)</ksj:brn>", body))
        stops.append((lat, lng, routes))
    return stops


def main():
    st, bs = stations(), bus_stops()
    print(f"駅 {len(st)}、バス停 {len(bs)}")
    with (BASE / "processed" / "school_locations.csv").open(encoding="utf-8-sig") as f:
        schools = list(csv.DictReader(f))
    out = []
    for s in schools:
        lat, lng = float(s["lat"]), float(s["lng"])
        near = min(st, key=lambda x: km(lat, lng, x["lat"], x["lng"]))
        d500 = d1k = 0
        routes = set()
        for blat, blng, r in bs:
            d = km(lat, lng, blat, blng)
            if d <= 1.0:
                d1k += 1
                routes |= r
                if d <= 0.5:
                    d500 += 1
        out.append({"school_code": s["school_code"], "nearest_station": near["name"],
                    "station_line": " / ".join(sorted(near["lines"])),
                    "station_dist_km": round(km(lat, lng, near["lat"], near["lng"]), 2),
                    "bus_stops_500m": d500, "bus_stops_1km": d1k, "bus_routes_1km": len(routes)})
    dest = BASE / "processed" / "school_access.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    print(f"{len(out)} 校 -> {dest}")


if __name__ == "__main__":
    main()
