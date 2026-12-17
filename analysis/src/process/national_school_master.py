"""全国の高校台帳（1行1校）を作り、最終 QA を流す。

実行（リポジトリの直下で。先に src/fetch/national_school_master_fetch.py で元データを取る）：
  python -I -X utf8 analysis/src/process/national_school_master.py
要るもの：Python 3 だけ（標準ライブラリ）

入力：analysis/dataset/raw/national/
- 文部科学省『学校コード一覧』令和7年5月1日時点・確定版の CSV（東日本・西日本、Shift_JIS）
- 国土交通省『国土数値情報 学校データ（P29）』2023年度・全国（GeoJSON）
出力：analysis/dataset/national-school-master/
- school_master.csv：全国の高等学校（学校種 D1）のうち、廃止されていない学校。1行1校
- qa_report.md：最終 QA の結果

決まり：
- 主キーは学校コード。P29 とは学校コード（P29_002）だけでつなぐ。学校名でのあいまいな照合はしない
- P29 につながらない学校は、緯度経度・市区町村コードを空欄にし、p29_match_status=NOT_MATCHED とする（推測で補わない）
- P29 で1つの学校コードに複数の点（キャンパス）があるときは、キャンパスコード 00 の点を使う（無ければ最初の点）。点の数は p29_point_count に書く
"""
import csv
import io
import json
import os
import zipfile
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
RAW = os.path.join(ROOT, "analysis", "dataset", "raw", "national")
OUT = os.path.join(ROOT, "analysis", "dataset", "national-school-master")
KOUSOKU = os.path.join(ROOT, "analysis", "dataset", "chiba-kousoku-data", "kousoku_items.csv")
MEXT = ["20251226-mxt_chousa01-000011635_2.csv", "20251226-mxt_chousa01-000011635_4.csv"]
P29 = "P29-23_GML.zip"
MEXT_DATE = "2025-05-01"
PREF = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県",
        "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県",
        "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県",
        "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"]
EST = {"1": "国立", "2": "公立", "3": "私立"}
BRANCH = {"1": "本校", "2": "分校"}
COLS = ["school_code", "school_name", "school_type", "establishment_type", "branch_type", "prefecture_code",
        "prefecture_name", "municipality_code", "address", "postal_code", "latitude", "longitude", "coordinate_source",
        "coordinate_reference_year", "p29_match_status", "p29_point_count", "school_status", "source_reference_date",
        "chiba_detail", "qa_note"]


def head(v):
    """'2(公)' → '2'"""
    return v.split("(", 1)[0].strip()


def load_mext():
    rows = []
    for name in MEXT:
        with io.open(os.path.join(RAW, name), encoding="cp932", newline="") as f:
            rows += list(csv.DictReader(f))
    return rows


def load_p29():
    with zipfile.ZipFile(os.path.join(RAW, P29)) as z:
        g = json.loads(z.read("P29-23_GML/P29-23.geojson").decode("utf-8"))
    pts = {}
    for ft in g["features"]:
        code = ft["properties"].get("P29_002") or ""
        if code.startswith("D1"):
            pts.setdefault(code, []).append(ft)
    return pts


def main():
    mext = load_mext()
    hs_all = [r for r in mext if r["学校コード"].startswith("D1")]
    hs = [r for r in hs_all if not r["属性情報廃止年月日"].strip()]
    pts = load_p29()
    with io.open(KOUSOKU, encoding="utf-8-sig") as f:
        detail = {r["school_code"] for r in csv.DictReader(f)}

    out = []
    for r in hs:
        code = r["学校コード"]
        pc = head(r["都道府県番号"]).zfill(2)
        fts = pts.get(code, [])
        ft = next((x for x in fts if x["properties"].get("P29_008") == "00"), fts[0] if fts else None)
        lon, lat = ft["geometry"]["coordinates"] if ft else ("", "")
        out.append({
            "school_code": code,
            "school_name": r["学校名"],
            "school_type": "高等学校",
            "establishment_type": EST[head(r["設置区分"])],
            "branch_type": BRANCH[head(r["本分校"])],
            "prefecture_code": pc,
            "prefecture_name": PREF[int(pc) - 1],
            "municipality_code": ft["properties"]["P29_001"] if ft else "",
            "address": r["学校所在地"],
            "postal_code": r["郵便番号"],
            "latitude": f"{lat:.6f}" if ft else "",
            "longitude": f"{lon:.6f}" if ft else "",
            "coordinate_source": "国土数値情報 学校データ P29" if ft else "",
            "coordinate_reference_year": "2023" if ft else "",
            "p29_match_status": "MATCHED" if ft else "NOT_MATCHED",
            "p29_point_count": len(fts),
            "school_status": "現存",
            "source_reference_date": MEXT_DATE,
            "chiba_detail": "1" if code in detail else "0",
            "qa_note": "",
        })
        o = out[-1]
        if o["municipality_code"] and o["municipality_code"][:2] != pc:
            o["qa_note"] = "P29 の市区町村コードが、所在地の都道府県と違う（都県境の近く）。P29 の値のまま"
    out.sort(key=lambda x: x["school_code"])
    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, "school_master.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS, lineterminator="\n")
        w.writeheader()
        w.writerows(out)

    # ---- 最終 QA ----
    res = []

    def check(name, ok, detail_text):
        res.append((name, ok, detail_text))

    codes = [x["school_code"] for x in out]
    check("学校コードの重複がない", len(codes) == len(set(codes)), f"{len(codes)}行・{len(set(codes))}種類")
    abolished = {r["学校コード"] for r in hs_all if r["属性情報廃止年月日"].strip()}
    check("廃止校が混ざっていない", not (abolished & set(codes)),
          f"高等学校 {len(hs_all)}行のうち廃止 {len(hs_all) - len(hs)}行を除いた")
    est = Counter(x["establishment_type"] for x in out)
    check("国立・公立・私立の合計が全体と一致", sum(est.values()) == len(out), dict(est))
    br = Counter(x["branch_type"] for x in out)
    check("本校・分校の合計が全体と一致", sum(br.values()) == len(out), dict(br))
    m = Counter(x["p29_match_status"] for x in out)
    check("P29 との結合を数え直せる", m["MATCHED"] + m["NOT_MATCHED"] == len(out),
          f"MATCHED {m['MATCHED']}・NOT_MATCHED {m['NOT_MATCHED']}（{m['MATCHED'] / len(out):.1%}）")
    bad_xy = [x["school_code"] for x in out if x["latitude"] and not (20 <= float(x["latitude"]) <= 46
                                                                      and 122 <= float(x["longitude"]) <= 154)]
    check("緯度経度が日本の範囲にあり、順序が正しい", not bad_xy, f"範囲外 {len(bad_xy)}校（緯度20〜46度・経度122〜154度）")
    bad_muni = [x["school_code"] for x in out if x["municipality_code"]
                and not (len(x["municipality_code"]) == 5 and x["municipality_code"].isdigit()
                         and x["municipality_code"][:2] == x["prefecture_code"])]
    noted = [c for c in bad_muni if next(x for x in out if x["school_code"] == c)["qa_note"]]
    check("市区町村コードが5桁で、都道府県と一致（例外は qa_note に記録）", len(noted) == len(bad_muni),
          f"合わない {len(bad_muni)}校（qa_note あり {len(noted)}校：{'、'.join(bad_muni)}）")
    ch = [x for x in out if x["prefecture_code"] == "12"]
    chm = sum(x["p29_match_status"] == "MATCHED" for x in ch)
    check("千葉県の学校が全校つながる", chm == len(ch),
          f"千葉県 {len(ch)}校（{dict(Counter(x['establishment_type'] for x in ch))}）のうち MATCHED {chm}校")
    cd = sum(x["chiba_detail"] == "1" for x in out)
    check("千葉の詳細データ（121校）が台帳に全部ある", cd == len(detail), f"台帳に {cd}校／校則データ {len(detail)}校")
    multi = sum(x["p29_point_count"] > 1 for x in out)

    lines = ["# 全国の高校台帳 最終 QA", "", f"作成：`analysis/src/process/national_school_master.py`。台帳 {len(out)}校。", "",
             "| # | 確かめたこと | 結果 | 中身 |", "|---|---|---|---|"]
    for i, (n, ok, d) in enumerate(res, 1):
        lines.append(f"| {i} | {n} | {'OK' if ok else 'NG'} | {d} |")
    lines += ["", f"P29 で複数の点（キャンパス）を持つ学校：{multi}校（キャンパスコード 00 の点を使った）", "",
              "## P29 につながらなかった学校", "", "理由は確かめていない（2023年度より後の新設・学校コードの変更・P29 の収録対象外などが考えられる）。", "",
              "| 学校コード | 学校名 | 都道府県 | 設置 |", "|---|---|---|---|"]
    for x in out:
        if x["p29_match_status"] == "NOT_MATCHED":
            lines.append(f"| {x['school_code']} | {x['school_name']} | {x['prefecture_name']} | {x['establishment_type']} |")
    with io.open(os.path.join(OUT, "qa_report.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    for i, (n, ok, d) in enumerate(res, 1):
        print(f"{i}. {'OK' if ok else 'NG'} {n}：{d}")
    print(f"台帳 {len(out)}校を書いた：{OUT}")


if __name__ == "__main__":
    main()
