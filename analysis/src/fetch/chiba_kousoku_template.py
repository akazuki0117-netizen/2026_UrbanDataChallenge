"""校則データの作業表（空の表）を作る。

県教委の「校則（生徒指導規程）一覧」のページから、学校ごとの掲載先 URL を取り、
Maci-as の学校の一覧（02_rules_keys.csv）とつないで、項目の列が空の作業表を書き出す。
項目の意味と値の決まりは analysis/成果物/校則データ項目定義書.md。

学校コード（school_code）は、文部科学省の学校コード一覧（令和7年5月1日時点・確定版、東日本）から
学校名で引く。利用条件は文部科学省ウェブサイト利用規約（公共データ利用規約 第1.0版に準拠、CC BY 4.0 と互換）。

実行（リポジトリの直下で）：python analysis/src/fetch/chiba_kousoku_template.py
  すでに作業表があるときは上書きしない（--force を付けたときだけ上書き）
  --codes-only：今の作業表の school_code だけを入れ直す（ほかの列の値は変えない）
要るもの：Python 3 だけ（標準ライブラリ）

校則の本文は取らない・保存しない。取るのは一覧のページの学校名と掲載先 URL だけ。
"""
import csv
import io
import os
import re
import sys
import unicodedata
import urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html"
# 文部科学省 学校コード（https://www.mext.go.jp/b_menu/toukei/mext_01087.html）令和7年5月1日時点・確定版・東日本
MEXT_CSV = "https://www.mext.go.jp/content/20251226-mxt_chousa01-000011635_2.csv"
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
COLS = (["school_no", "course", "school_code", "school_name", "short_name", "list_url",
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


def fetch_codes():
    """文科省の学校コード一覧から、千葉県の公立高校（D1122…）で廃止されていないものを 学校名 → 学校コード にする。"""
    req = urllib.request.Request(MEXT_CSV, headers={"User-Agent": "Mozilla/5.0"})
    text = urllib.request.urlopen(req, timeout=120).read().decode("cp932")
    codes = {}
    for r in csv.DictReader(io.StringIO(text)):
        if r["学校コード"].startswith("D1122") and not r["属性情報廃止年月日"]:
            codes.setdefault(norm(r["学校名"]), []).append(r["学校コード"])
    return codes


def norm(s):
    return unicodedata.normalize("NFKC", s).replace(" ", "")


def code_of(codes, name):
    c = codes.get(norm(name), [])
    if len(c) != 1:
        sys.exit(f"学校コードが1つに決まらない：{name} → {c}")
    return c[0]


def codes_only():
    codes = fetch_codes()
    with io.open(OUT, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    with io.open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        for r in rows:
            r["school_code"] = code_of(codes, r["school_name"])
            w.writerow({c: r.get(c, "") for c in COLS})
    print(f"{len(rows)}行に学校コードを入れた：{OUT}")


def main():
    if "--codes-only" in sys.argv:
        return codes_only()
    if os.path.exists(OUT) and "--force" not in sys.argv:
        sys.exit(f"作業表がもうある（上書きしない）：{OUT}")
    links = fetch_links()
    codes = fetch_codes()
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
            w.writerow({"school_no": k["校則一覧番号"], "course": k["課程"],
                        "school_code": code_of(codes, k["学校名"]), "school_name": k["学校名"],
                        "short_name": name, "list_url": href})
    print(f"{len(keys)}行を書いた：{OUT}（一覧のページの取得日 {date.today()}）")


if __name__ == "__main__":
    main()
