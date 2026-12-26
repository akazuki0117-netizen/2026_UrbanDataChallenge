"""SSDSE（教育用標準データセット）の形にならって、千葉県立高校 121校の「教育」カテゴリの表を作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/chiba_hs_edu.py
要るもの：Python 3 だけ（標準ライブラリ）

形（SSDSE と同じ考え方）：
- 1行＝1校の横長の表。1行目が項目コード、2行目が項目名、3行目からデータ
- 先頭に地域と学校を表す列（都道府県・市区町村コード、学校コード、緯度経度）を置き、ほかのデータとつなげられるようにする
- 項目の単位・時点・出典は 項目一覧.csv に書く

入力（どれも analysis/dataset/ の中）：
- chiba-high-schools-data/ の 01・03・05・08・09・11・13・14・15・17・18
- processed/chiba/school_geo.csv（緯度経度・市区町村コード。src/fetch/chiba_school_geocode.py で作る）
- chiba-kousoku-data/kousoku_items.csv・kousoku_items_schema.csv（校則）
出力：analysis/dataset/national-hs-edu/chiba-hs-edu/
- CHIBA-HS-EDU-2026.csv（UTF-8 BOM付き）
- 項目一覧.csv
課程ごとの表（進路・部活動・校則）は、全日制の行を使う（全日制が無い学校はその学校の課程）。進路は新しい卒業年の行を使う。
"""
import csv
import io
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DS = os.path.join(ROOT, "analysis", "dataset")
HS = os.path.join(DS, "chiba-high-schools-data")
OUT = os.path.join(DS, "national-hs-edu", "chiba-hs-edu")

SRC_B = "千葉県教育委員会『令和7年版教育便覧』V 国・公立学校名簿（2025-05-01現在）"
SRC_C = "千葉県教育委員会『県立中・高等学校名簿』（2026-06-18更新）"
SRC_D = "千葉県教育委員会『令和8年度 志願者確定数』（2026-02-13公表）"
SRC_E = "千葉県教育委員会『全日制普通科の通学区域』（2025-09-12更新）"
SRC_F = "千葉県教育委員会『SSH研究指定校』『進学指導重点校』（令和8年度）"
SRC_G = "千葉県教育委員会『地域協議会の基礎資料』（各地区）"
SRC_GSI = "国土地理院 住所検索API・逆ジオコーダ（2026-12-18取得）"
SRC_MEXT = "文部科学省『学校コード』（令和7年5月1日時点・確定版）"
SRC_K = "千葉県教育委員会『校則一覧』と各校の掲載先を基に作成（chiba-kousoku-data v1.1）"


def read(*p):
    with io.open(os.path.join(*p), encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def by_school(rows):
    return {r["学校名"]: r for r in rows}


def pick_course(rows, key="学校名", course="課程", order=None):
    """学校ごとに1行：全日制を優先。order があれば、その列の大きい（新しい）行を優先"""
    out = {}
    for r in rows:
        cur = out.get(r[key])
        rank = (r[course] == "全日制", r[order] if order else "")
        if cur is None or rank > (cur[course] == "全日制", cur[order] if order else ""):
            out[r[key]] = r
    return out


def main():
    geo = by_school(read(DS, "processed", "chiba", "school_geo.csv"))
    idx = by_school(read(HS, "01_school_index.csv"))
    loc = by_school(read(HS, "03_location.csv"))
    gen = by_school(read(HS, "05_student_gender.csv"))
    tea = by_school(read(HS, "08_teachers.csv"))
    stf = by_school(read(HS, "09_staff.csv"))
    rat = by_school(read(HS, "11_student_teacher_ratio.csv"))
    adm = by_school(read(HS, "13_admissions_by_school.csv"))
    dis = by_school(read(HS, "14_school_district.csv"))
    des = by_school(read(HS, "15_school_designations.csv"))
    grd = pick_course(read(HS, "17_graduate_outcome_rates.csv"), order="卒業年月")
    club = pick_course(read(HS, "18_club_membership.csv"), order="調査年度")
    kous = pick_course(read(DS, "chiba-kousoku-data", "kousoku_items.csv"), key="school_name", course="course")
    schema = read(DS, "chiba-kousoku-data", "kousoku_items_schema.csv")
    rule_cols = [s for s in schema if s["counted"] == "はい" and s["group"] != "文書の情報"]
    kous_by_name = kous

    def precision(g):
        z = g["一致した住所"].translate(str.maketrans("０１２３４５６７８９", "0123456789"))
        return "番地" if re.search(r"\d", z) else "町字"

    # (コード, 項目名, 単位, 時点, 出典, 値を返す関数)
    cols = [
        ("A01", "都道府県コード", "", "", "全国地方公共団体コード", lambda n: "12"),
        ("A02", "都道府県", "", "", "", lambda n: "千葉県"),
        ("A03", "市区町村コード", "", "2026-12-18", SRC_GSI + "（全国地方公共団体コードの上5桁）", lambda n: geo[n]["市区町村コード"]),
        ("A04", "市区町村", "", "2026-06-18", SRC_C, lambda n: loc[n]["市町村"]),
        ("A05", "学校コード", "", "2025-05-01", SRC_MEXT, lambda n: kous_by_name[n]["school_code"]),
        ("A06", "学校名", "", "", SRC_C, lambda n: n),
        ("A07", "略称", "", "", "千葉県教育委員会『校則一覧』", lambda n: idx[n]["校則一覧略称"]),
        ("A08", "課程", "", "2025-05-01", SRC_B, lambda n: idx[n]["統計対象課程"]),
        ("A09", "郵便番号", "", "2026-06-18", SRC_C, lambda n: loc[n]["郵便番号"]),
        ("A10", "所在地", "", "2026-06-18", SRC_C, lambda n: "千葉県" + loc[n]["代表所在地"]),
        ("A11", "緯度", "度（世界測地系）", "2026-12-18", SRC_GSI, lambda n: geo[n]["緯度"]),
        ("A12", "経度", "度（世界測地系）", "2026-12-18", SRC_GSI, lambda n: geo[n]["経度"]),
        ("A13", "位置の精度", "番地／町字", "2026-12-18", SRC_GSI, lambda n: precision(geo[n])),
        ("A14", "学区", "", "2025-09-12", SRC_E, lambda n: dis[n]["代表所在地の学区"]),
        ("B01", "生徒数", "人", "2025-05-01", SRC_B, lambda n: rat[n]["生徒数"]),
        ("B02", "男子生徒数", "人", "2025-05-01", SRC_B, lambda n: gen[n]["男子数"]),
        ("B03", "女子生徒数", "人", "2025-05-01", SRC_B, lambda n: gen[n]["女子数"]),
        ("B04", "女子生徒の割合", "%", "2025-05-01", SRC_B, lambda n: gen[n]["女子割合_pct"]),
        ("B05", "本務教員数", "人", "2025-05-01", SRC_B, lambda n: tea[n]["本務教員数"]),
        ("B06", "女子教員の割合", "%", "2025-05-01", SRC_B, lambda n: tea[n]["女子教員割合_pct"]),
        ("B07", "本務職員数", "人", "2025-05-01", SRC_B, lambda n: stf[n]["本務職員数"]),
        ("B08", "本務教員1人当たり生徒数", "人", "2025-05-01", SRC_B, lambda n: rat[n]["本務教員1人当たり生徒数"]),
        ("C01", "募集定員", "人", "2026年度入試", SRC_D, lambda n: adm[n]["募集定員"]),
        ("C02", "募集人員", "人", "2026年度入試", SRC_D, lambda n: adm[n]["募集人員"]),
        ("C03", "志願者確定数", "人", "2026年度入試", SRC_D, lambda n: adm[n]["志願者確定数"]),
        ("C04", "倍率", "倍", "2026年度入試", SRC_D + "（志願者確定数÷募集人員）", lambda n: adm[n]["倍率_再計算"]),
        ("C05", "SSH指定", "1=指定", "令和8年度", SRC_F, lambda n: des[n]["SSH指定_令和8年度"]),
        ("C06", "進学指導重点校", "1=指定", "令和8年度", SRC_F, lambda n: des[n]["入試資料の進学指導重点校_令和8年度"]),
        ("D01", "進路の卒業年月", "年-月", "", SRC_G, lambda n: grd[n]["卒業年月"] if n in grd else ""),
        ("D02", "卒業者数", "人", "D01", SRC_G, lambda n: grd[n]["卒業者数"] if n in grd else ""),
        ("D03", "大学進学の割合", "%", "D01", SRC_G, lambda n: grd[n]["大学進学割合_pct"] if n in grd else ""),
        ("D04", "4年制大学進学の割合", "%", "D01", SRC_G, lambda n: grd[n]["4年制大学進学割合_pct"] if n in grd else ""),
        ("D05", "専修学校進学の割合", "%", "D01", SRC_G, lambda n: grd[n]["専修学校進学割合_pct"] if n in grd else ""),
        ("D06", "就職の割合", "%", "D01", SRC_G, lambda n: grd[n]["就職割合_pct"] if n in grd else ""),
        ("D07", "部活動の調査年度", "年度", "", SRC_G, lambda n: club[n]["調査年度"] if n in club else ""),
        ("D08", "部活動の加入率", "%（兼部を含み100%を超えることがある）", "D07", SRC_G,
         lambda n: club[n]["加入率_原表_pct"] if n in club else ""),
        ("E01", "校則の課程", "", "", SRC_K, lambda n: kous[n]["course"]),
        ("E02", "校則の文書を読めた範囲", "全部／一部／見つからない", "", SRC_K, lambda n: kous[n]["coverage_status"]),
        ("E03", "校則の文書の改定日", "", "", SRC_K, lambda n: kous[n]["doc_revised"]),
    ]
    for i, s in enumerate(rule_cols, start=4):
        cols.append((f"E{i:02d}", "校則：" + s["label"], "/".join(s["values"].split("/")), "2026-12-06", SRC_K,
                     (lambda c: lambda n: kous[n][c])(s["column"])))

    names = [r["学校名"] for r in read(HS, "01_school_index.csv")]
    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, "CHIBA-HS-EDU-2026.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow([c[0] for c in cols])
        w.writerow([c[1] for c in cols])
        for n in names:
            w.writerow([c[5](n) for c in cols])
    with io.open(os.path.join(OUT, "項目一覧.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["項目コード", "項目名", "単位・値", "時点", "出典"])
        for c in cols:
            w.writerow([c[0], c[1], c[2], "D01 の卒業年月" if c[3] == "D01" else "D07 の調査年度" if c[3] == "D07" else c[3], c[4]])
    print(f"{len(names)}校 × {len(cols)}項目を書いた：{OUT}")


if __name__ == "__main__":
    main()
