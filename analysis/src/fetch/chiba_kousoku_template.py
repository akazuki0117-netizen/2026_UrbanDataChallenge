"""校則データの作業表（空の表）を作る。

県教委の「校則（生徒指導規程）一覧」のページから、学校ごとの掲載先 URL を取り、
Maci-as の学校の一覧（02_rules_keys.csv）とつないで、項目の列が空の作業表を書き出す。
項目の意味と値の決まりは analysis/成果物/校則データ項目定義書.md。

実行（リポジトリの直下で）：python analysis/src/fetch/chiba_kousoku_template.py
  すでに作業表があるときは上書きしない（--force を付けたときだけ上書き）
要るもの：Python 3 だけ（標準ライブラリ）

校則の本文は取らない・保存しない。取るのは一覧のページの学校名と掲載先 URL だけ。
"""
import csv
import io
import os
import re
import sys
import urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html"
KEYS = os.path.join(ROOT, "analysis", "dataset", "chiba-high-schools-data", "02_rules_keys.csv")
OUT = os.path.join(ROOT, "analysis", "dataset", "processed", "chiba", "kousoku_items.csv")

# 定義書の「3. 項目」と同じ順。値は空にしておき、作業する人が埋める
ITEMS = [
    # 文書・見直しの手続き
    "reason_stated", "revision_procedure", "student_voice", "guardian_voice", "penalty_stated",
    # 頭髪
    "jige_shomei", "hair_dye", "black_dye", "hairstyle",
    # 服装・身だしなみ
    "underwear_color", "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    # 生活
    "smartphone", "part_time_job", "motorbike", "club_required",
    # 学校外の行動・政治的活動・男女の区別
    "off_campus", "political_activity", "gender_split",
]
COLS = (["school_no", "course", "school_name", "short_name", "list_url",
         "doc_url", "doc_title", "doc_format", "doc_revised", "checked_on",
         "link_direct", "revised_after_notice"]
        + ITEMS
        + ["evidence", "worker", "method", "reviewer", "reviewed_on", "review_result", "note"])


def fetch_links():
    req = urllib.request.Request(LIST_URL, headers={"User-Agent": "Mozilla/5.0"})
    html = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
    rows = re.findall(r'<td>\s*([^<]{1,8}?)\s*</td>\s*<td>\s*<a href="([^"]+)">(.*?)<img', html, re.S)
    links = {}
    for num, href, name in rows:
        course = "定時制" if num.startswith("定") else "通信制" if num.startswith("通") else "全日制"
        links[(num, course)] = (name.strip(), href)
    return links


def main():
    if os.path.exists(OUT) and "--force" not in sys.argv:
        sys.exit(f"作業表がもうある（上書きしない）：{OUT}")
    links = fetch_links()
    keys = list(csv.DictReader(io.open(KEYS, encoding="utf-8-sig")))
    missing = [k for k in keys if (k["校則一覧番号"], k["課程"]) not in links]
    if missing:
        sys.exit(f"一覧のページに見つからない学校がある：{[(k['校則一覧番号'], k['学校名']) for k in missing]}")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with io.open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        for k in keys:
            name, href = links[(k["校則一覧番号"], k["課程"])]
            w.writerow({"school_no": k["校則一覧番号"], "course": k["課程"], "school_name": k["学校名"],
                        "short_name": name, "list_url": href})
    print(f"{len(keys)}行を書いた：{OUT}（一覧のページの取得日 {date.today()}）")


if __name__ == "__main__":
    main()
