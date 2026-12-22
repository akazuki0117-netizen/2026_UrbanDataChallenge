"""校則データのスクリプトで共通に使うもの（パス・列と値の定義・CSV の読み書き・決まった手順で出す値）。

列と値は analysis/成果物/data/kousoku_items_schema.csv（定義書の機械で読める版）から読む。
ほかのスクリプトからは次のように読み込む：
  sys.path.insert(0, os.path.join(<リポジトリ>, "analysis", "src", "common")); import kousoku_common as kc
要るもの：Python 3 だけ（標準ライブラリ）
"""
import csv
import io
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT_DIR = os.path.join(ROOT, "analysis", "成果物")
DATA = os.path.join(OUT_DIR, "data")
SCHEMA = os.path.join(DATA, "kousoku_items_schema.csv")
SCHOOLS = os.path.join(DATA, "kousoku_schools.csv")          # 学校の一覧（主キーと学校の列。作業中に変えない）
CRITERIA = os.path.join(DATA, "criteria_mapping.csv")
WORK = os.path.join(ROOT, "analysis", "dataset", "processed", "chiba", "kousoku_items.csv")  # 作業表
WORK_DIR = os.path.join(OUT_DIR, "work")                     # 担当ごとの作業ファイル
DEFINITION = os.path.join(OUT_DIR, "校則データ項目定義書.md")
TZ = os.path.join(ROOT, "analysis", "tmzwx4a-hub", "chiba-kousoku")  # tmzwx4a-hub の作業場（読むだけ）

# 学校の列（県の一覧と文科省の学校コードから入れる。人は直さない）
SCHOOL_COLS = ["school_no", "course", "school_code", "school_name", "short_name", "list_url"]

# 担当（定義書 6章と同じ。変わったらここも直す）。12/6 の会議のあと、人の確認は2人で分ける
# （行の数と要確認のセルの数がだいたい半分になるように。akazuki0117-netizen は集約・精査）
ASSIGN = [
    ("tmzwx4a-hub", lambda no, course: course == "全日制" and 1 <= int(no) <= 68),
    ("Maci-as", lambda no, course: course != "全日制" or 69 <= int(no) <= 121),
]
# 確かめる人（相手の担当の行を確かめる）
REVIEWER = {"tmzwx4a-hub": "Maci-as", "Maci-as": "tmzwx4a-hub"}

NOTICE_DAY = "2024-02-29"  # 千葉県教委の通知「校則の点検及び見直しについて」


def read_csv(path):
    with io.open(path, encoding="utf-8-sig", newline="") as f:
        r = csv.DictReader(f)
        return r.fieldnames, list(r)


def write_csv(path, cols, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with io.open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for r in rows:
            w.writerow({c: r.get(c, "") for c in cols})


SCHEMA_ROWS = read_csv(SCHEMA)[1]
COLS = [r["column"] for r in SCHEMA_ROWS]
SCHEMA_BY_COL = {r["column"]: r for r in SCHEMA_ROWS}
# 24項目のうち、文書から読む項目（文書の情報の2つを除く22）。文書が見つからない行では全部空欄
ITEMS = [r["column"] for r in SCHEMA_ROWS if r["counted"] == "はい" and r["group"] != "文書の情報"]
COUNTED = [r["column"] for r in SCHEMA_ROWS if r["counted"] == "はい"]
VALUES = {r["column"]: r["values"].split("/") for r in SCHEMA_ROWS if r["values"]}
# 値の区分（制限・条件つき・抽象的な表現のみ・制限なし・記述なし など）。アプリで色分けするための中立な区分
KINDS = {r["column"]: dict(zip(r["values"].split("/"), r["value_kinds"].split("/")))
         for r in SCHEMA_ROWS if r.get("value_kinds")}
NEED_EVIDENCE = {r["column"] for r in SCHEMA_ROWS if r["evidence"] == "はい"}

DOC_REVISED = re.compile(r"^(\d{4}(-\d{2}(-\d{2})?)?|\d{4}年度|書いていない)$")


def after_notice(rev):
    """県教委の通知（2024-02-29）の後に改訂したか。分かっている年・月・年度だけで決まれば決める。

    YYYY-MM-DD：日付で比べる。YYYY-MM：2024-02 以前 → いいえ、2024-03 以降 → はい。
    YYYY：2023 以前 → いいえ、2024 → 分からない、2025 以降 → はい。
    YYYY年度（4月〜翌3月）：2022年度以前 → いいえ、2023年度（2023-04〜2024-03）→ 分からない、2024年度以降 → はい。
    書いていない・空 → 分からない（空なら空を返す）。
    """
    if not rev:
        return ""
    if rev == "書いていない":
        return "分からない"
    m = re.fullmatch(r"(\d{4})年度", rev)
    if m:
        y = int(m.group(1))
        return "いいえ" if y <= 2022 else "分からない" if y == 2023 else "はい"
    if len(rev) == 4:
        y = int(rev)
        return "いいえ" if y <= 2023 else "分からない" if y == 2024 else "はい"
    if len(rev) == 7:
        return "はい" if rev >= "2024-03" else "いいえ"
    return "はい" if rev > NOTICE_DAY else "いいえ"


def assignee(no, course):
    n = re.sub(r"\D", "", no) or "0"
    for who, f in ASSIGN:
        if f(n, course):
            return who
    return ""


def key(r):
    return (r["school_no"], r["course"])
