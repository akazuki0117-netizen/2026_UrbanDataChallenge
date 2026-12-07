"""学校の住所（teraren の location）を、国土地理院の住所検索 API で緯度経度にする。

API: https://msearch.gsi.go.jp/address-search/AddressSearch?q=<住所>（無料・キー不要。1秒ずつ空けて呼ぶ）
入力:  processed/school_codes.csv
出力:  processed/school_locations.csv  school_code, name, location, lat, lng, geocoder_title, retrieved_at
       （学校コードごとに1行。定時制は全日制と同じ場所）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/12_geocode.py
"""
import csv
import datetime as dt
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
API = "https://msearch.gsi.go.jp/address-search/AddressSearch?q="
UA = "Mozilla/5.0 (research; school-rules structuring)"


def main():
    today = dt.date.today().isoformat()
    with (BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    seen, out = set(), []
    for r in rows:
        code = r["school_code"]
        if code in seen:
            continue
        seen.add(code)
        q = r["location"]
        try:
            req = urllib.request.Request(API + urllib.parse.quote(q), headers={"User-Agent": UA})
            res = json.load(urllib.request.urlopen(req, timeout=30))
        except Exception as e:
            res = []
            print("失敗", code, q, e)
        if res:
            lng, lat = res[0]["geometry"]["coordinates"]
            title = res[0]["properties"].get("title", "")
        else:
            lat = lng = ""
            title = ""
        out.append({"school_code": code, "name": r["teraren_name"], "location": q, "lat": lat, "lng": lng,
                    "geocoder_title": title, "retrieved_at": today})
        time.sleep(1.0)
    dest = BASE / "processed" / "school_locations.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    print(f"{len(out)} 校、緯度経度なし {sum(1 for o in out if not o['lat'])} 校 -> {dest}")


if __name__ == "__main__":
    main()
