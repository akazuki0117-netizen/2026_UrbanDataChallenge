"""県立高校121校の所在地から、緯度経度と市区町村コードを国土地理院の API で取る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/fetch/chiba_school_geocode.py
要るもの：Python 3 だけ（標準ライブラリ）。ネットにつながること

入力：analysis/dataset/chiba-high-schools-data/03_location.csv（学校名・代表所在地）
出力：analysis/dataset/processed/chiba/school_geo.csv
  学校名, 代表所在地, 緯度, 経度, 市区町村コード（5桁）, 市区町村名_地理院, 一致した住所, 取得日
- 緯度経度：国土地理院 住所検索 API（https://msearch.gsi.go.jp/address-search/AddressSearch）の先頭の結果
- 市区町村コード：国土地理院 逆ジオコーダ（https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress）
  の muniCd（全国地方公共団体コードの上5桁。検査数字なし）
送るのは公開されている学校の所在地だけ。1秒に1回ほどの間隔で問い合わせる。
"""
import csv
import io
import json
import os
import time
import urllib.parse
import urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SRC = os.path.join(ROOT, "analysis", "dataset", "chiba-high-schools-data", "03_location.csv")
OUT = os.path.join(ROOT, "analysis", "dataset", "processed", "chiba", "school_geo.csv")
UA = {"User-Agent": "udc2026-school-geocode/1.0"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    with io.open(SRC, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    out = []
    for r in rows:
        addr = "千葉県" + r["代表所在地"]
        hits = get("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + urllib.parse.quote(addr))
        time.sleep(1)
        lat = lon = muni = muni_name = matched = ""
        if hits:
            lon, lat = hits[0]["geometry"]["coordinates"]
            matched = hits[0]["properties"].get("title", "")
            rev = get(f"https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat={lat}&lon={lon}")
            time.sleep(1)
            res = (rev or {}).get("results") or {}
            muni = res.get("muniCd", "")
            muni_name = res.get("lv01Nm", "")
        out.append({"学校名": r["学校名"], "代表所在地": r["代表所在地"], "緯度": lat, "経度": lon,
                    "市区町村コード": muni, "町字_地理院": muni_name, "一致した住所": matched,
                    "取得日": date.today().isoformat()})
        print(r["学校名"], lat, lon, muni, matched)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with io.open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(out)
    print(f"{len(out)}校を書いた：{OUT}")


if __name__ == "__main__":
    main()
