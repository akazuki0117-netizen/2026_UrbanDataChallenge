"""全国の高校台帳の元データ（文部科学省の学校コード一覧、国土数値情報の学校データ P29）を取ってくる。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/fetch/national_school_master_fetch.py
要るもの：Python 3 だけ（標準ライブラリ）。ネットにつながること

保存先：analysis/dataset/raw/national/（元データは大きいので git には入れない。このフォルダの .gitignore を参照）
- 文部科学省『学校コード一覧』令和7年5月1日時点・確定版（令和7年12月26日公表）の CSV（東日本・西日本）
  https://www.mext.go.jp/b_menu/toukei/mext_01087.html
- 国土交通省『国土数値情報 学校データ（P29）』2023年度・全国（CC BY 4.0）
  https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html
すでにあるファイルは取り直さない。
"""
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
RAW = os.path.join(ROOT, "analysis", "dataset", "raw", "national")
URLS = [
    "https://www.mext.go.jp/content/20251226-mxt_chousa01-000011635_2.csv",
    "https://www.mext.go.jp/content/20251226-mxt_chousa01-000011635_4.csv",
    "https://nlftp.mlit.go.jp/ksj/gml/data/P29/P29-23/P29-23_GML.zip",
]


def main():
    os.makedirs(RAW, exist_ok=True)
    for url in URLS:
        path = os.path.join(RAW, url.rsplit("/", 1)[1])
        if os.path.exists(path):
            print("あり：", path)
            continue
        req = urllib.request.Request(url, headers={"User-Agent": "udc2026-national-school-master/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f:
            f.write(r.read())
        print("取った：", path)


if __name__ == "__main__":
    main()
