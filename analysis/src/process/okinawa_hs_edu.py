"""CHIBA-HS-EDU（千葉県立高校の教育データ）をひな型に、沖縄県立高校の表 OKINAWA-HS-EDU を作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/okinawa_hs_edu.py
要るもの：Python 3 だけ（標準ライブラリ）

入力：
- analysis/dataset/national-school-master/school_master.csv（全国学校台帳）
- analysis/dataset/processed/okinawa/okinawa_school_list.csv・okinawa_admissions.csv（src/fetch/okinawa_pref_fetch.py で作る）
出力：analysis/dataset/okinawa-hs-edu/
- OKINAWA-HS-EDU-2026.csv（1行目が項目コード、2行目が項目名、3行目からデータ。UTF-8 BOM付き）
- 項目一覧.csv

決まり（北海道版 hokkaido_hs_edu.py と同じ考え方）：
- 対象は全国学校台帳の沖縄県の公立の高等学校（すべて県立の59校）
- 県の資料の学校名（「辺土名」など）に「沖縄県立」「高等学校」を付けた名前が、台帳の学校名と完全一致するものだけをつなぐ。
  つながらない学校があれば止めて一覧を出す（あいまいな照合はしない）
- 項目コードは千葉版と同じ。沖縄で集めていない項目は空欄にし、項目一覧の出典に「沖縄では未収集」と書く
- 学校単位の値（生徒数・教員数・学級数・入試）は、全課程の合計
- 学校一覧の「教員数」は本務の教員だけかどうかが資料に書かれていないので、千葉版の B05（本務教員数）には入れず、B09 として足した
"""
import csv
import io
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DS = os.path.join(ROOT, "analysis", "dataset")
SRC = os.path.join(DS, "processed", "okinawa")
OUT = os.path.join(DS, "okinawa-hs-edu")

GOT = "2026-12-26"
SRC_LIST = f"沖縄県『令和8年度学校一覧（高等学校）』（{GOT}取得）"
SRC_ADM = f"沖縄県教育委員会『（令和7年度実施）県立高校入試 一般選抜等 最終志願状況』（{GOT}取得）"
SRC_MEXT = "文部科学省『学校コード』（令和7年5月1日時点・確定版）"
SRC_P29 = "国土交通省『国土数値情報（学校データ）』（2023年度）"
NONE = "沖縄では未収集"
COURSE_ORDER = {"全日制": 0, "定時制": 1, "通信制": 2}


def read(*p):
    with io.open(os.path.join(*p), encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def municipality(address):
    """台帳の住所（沖縄県〜）から市町村名。郡は外す（例：沖縄県国頭郡大宜味村… → 大宜味村）"""
    a = re.sub(r"^沖縄県", "", address)
    m = re.match(r"(.+?郡(.+?[町村])|.+?市)", a)
    if not m:
        return ""
    return m.group(2) or m.group(1)


def main():
    master = [r for r in read(DS, "national-school-master", "school_master.csv")
              if r["prefecture_code"] == "47" and r["establishment_type"] == "公立" and r["school_type"] == "高等学校"]
    by_name = {r["school_name"]: r for r in master}
    lst = defaultdict(list)
    for r in read(SRC, "okinawa_school_list.csv"):
        lst[r["school_name"]].append(r)
    adm = defaultdict(list)
    for r in read(SRC, "okinawa_admissions.csv"):
        adm[r["school_name"]].append(r)

    problems = []
    for label, d in (("学校一覧", lst), ("最終志願状況", adm)):
        extra = sorted(set(d) - set(by_name))
        if extra:
            problems.append(f"{label}にあって台帳に無い学校：{extra}")
    missing = sorted(set(by_name) - set(lst))
    if missing:
        problems.append(f"台帳にあって学校一覧に無い学校：{missing}")
    for n, r in by_name.items():
        if not municipality(r["address"]):
            problems.append(f"{n}：台帳の住所から市町村を取れない（{r['address']}）")
    print(f"台帳の県立高校 {len(by_name)}・学校一覧でつながった {len(set(lst) & set(by_name))}・最終志願状況でつながった {len(set(adm) & set(by_name))}")
    if problems:
        for x in problems:
            print("NG", x)
        sys.exit(1)

    def courses(n):
        return "・".join(sorted({r["course"] for r in lst[n]}, key=lambda c: COURSE_ORDER.get(c, 9)))

    def list_sum(n, col):
        return str(sum(int(r[col]) for r in lst[n]))

    def adm_sum(n, col):
        return str(sum(int(r[col]) for r in adm[n])) if adm[n] else ""

    def ratio(n):
        if not adm[n]:
            return ""
        rec = sum(int(r["recruit"]) for r in adm[n])
        return f"{sum(int(r['applicants']) for r in adm[n]) / rec:.2f}" if rec else ""

    blank = lambda n: ""
    m = lambda n: by_name[n]
    ADM_NOTE = "（学科・コースの合計。全日制と定時制。通信制は資料に無い）"
    cols = [
        ("A01", "都道府県コード", "", "", "全国地方公共団体コード", lambda n: "47"),
        ("A02", "都道府県", "", "", "", lambda n: "沖縄県"),
        ("A03", "市区町村コード", "", "2023年度", SRC_P29 + "（全国地方公共団体コードの上5桁）", lambda n: m(n)["municipality_code"]),
        ("A04", "市区町村", "", "2025-05-01", SRC_MEXT + "（所在地から）", lambda n: municipality(m(n)["address"])),
        ("A05", "学校コード", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["school_code"]),
        ("A06", "学校名", "", "2025-05-01", SRC_MEXT, lambda n: n),
        ("A07", "略称", "", "", NONE + "（千葉県の校則一覧での呼び方）", blank),
        ("A08", "課程", "", "令和8年度", SRC_LIST, courses),
        ("A09", "郵便番号", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["postal_code"][:3] + "-" + m(n)["postal_code"][3:]),
        ("A10", "所在地", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["address"]),
        ("A11", "緯度", "度（世界測地系）", "2023年度", SRC_P29, lambda n: m(n)["latitude"]),
        ("A12", "経度", "度（世界測地系）", "2023年度", SRC_P29, lambda n: m(n)["longitude"]),
        ("A13", "位置の精度", "番地／町字／学校の点", "2023年度", SRC_P29 + "（学校の位置の点）",
         lambda n: "学校の点" if m(n)["latitude"] else ""),
        ("A14", "学区", "", "", NONE, blank),
        ("B01", "生徒数", "人", "令和8年度", SRC_LIST + "（全課程の合計。基準日は資料に書かれていない）", lambda n: list_sum(n, "students")),
        ("B02", "男子生徒数", "人", "", NONE, blank),
        ("B03", "女子生徒数", "人", "", NONE, blank),
        ("B04", "女子生徒の割合", "%", "", NONE, blank),
        ("B05", "本務教員数", "人", "", NONE + "（学校一覧の教員数は B09）", blank),
        ("B06", "女子教員の割合", "%", "", NONE, blank),
        ("B07", "本務職員数", "人", "", NONE, blank),
        ("B08", "本務教員1人当たり生徒数", "人", "", NONE, blank),
        ("B09", "教員数（学校一覧）", "人", "令和8年度",
         SRC_LIST + "（全課程の合計。本務の教員だけかどうかは資料に書かれていない。沖縄版で追加）", lambda n: list_sum(n, "teachers")),
        ("B10", "学級数", "学級", "令和8年度", SRC_LIST + "（全課程の合計。沖縄版で追加）", lambda n: list_sum(n, "classes")),
        ("C01", "募集定員", "人", "2026年度入試", SRC_ADM + "の「定員」" + ADM_NOTE, lambda n: adm_sum(n, "capacity")),
        ("C02", "募集人員", "人", "2026年度入試",
         SRC_ADM + "の「募集人員」（定員から併設型中学校からの進学予定者を除いた数）" + ADM_NOTE, lambda n: adm_sum(n, "recruit")),
        ("C03", "志願者確定数", "人", "2026年度入試",
         SRC_ADM + "の「一般選抜 最終志願者数」の計（同じ学校やほかの学校の特色選抜の志願者を含む）" + ADM_NOTE, lambda n: adm_sum(n, "applicants")),
        ("C04", "倍率", "倍", "2026年度入試", SRC_ADM + "（志願者確定数÷募集人員）", ratio),
        ("C05", "SSH指定", "1=指定", "", NONE, blank),
        ("C06", "進学指導重点校", "1=指定", "", NONE + "（千葉県独自の指定）", blank),
        ("C07", "合格者数", "人", "", NONE + "（北海道版で追加した項目）", blank),
        ("D01", "進路の卒業年月", "年-月", "", NONE, blank),
        ("D02", "卒業者数", "人", "", NONE, blank),
        ("D03", "大学進学の割合", "%", "", NONE, blank),
        ("D04", "4年制大学進学の割合", "%", "", NONE, blank),
        ("D05", "専修学校進学の割合", "%", "", NONE, blank),
        ("D06", "就職の割合", "%", "", NONE, blank),
        ("D07", "部活動の調査年度", "年度", "", NONE, blank),
        ("D08", "部活動の加入率", "%", "", NONE, blank),
    ]
    # 校則（E01〜E25）は千葉版と同じ列を空欄で持つ（校則の値は全国校則データ national-kousoku-data にある）
    for it in read(DS, "chiba-hs-edu", "項目一覧.csv"):
        if it["項目コード"].startswith("E"):
            cols.append((it["項目コード"], it["項目名"], it["単位・値"], "", NONE + "（校則の値は全国校則データを見る）", blank))

    names = sorted(by_name, key=lambda n: by_name[n]["school_code"])
    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, "OKINAWA-HS-EDU-2026.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow([c[0] for c in cols])
        w.writerow([c[1] for c in cols])
        for n in names:
            w.writerow([c[5](n) for c in cols])
    with io.open(os.path.join(OUT, "項目一覧.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["項目コード", "項目名", "単位・値", "時点", "出典"])
        for c in cols:
            w.writerow([c[0], c[1], c[2], c[3], c[4]])
    print(f"{len(names)}校 × {len(cols)}項目を書いた：{OUT}")


if __name__ == "__main__":
    main()
