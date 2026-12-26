"""CHIBA-HS-EDU（千葉県立高校の教育データ）と同じ61項目で、四国4県の公立高校の表を作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/shikoku_hs_edu.py
要るもの：Python 3 だけ（標準ライブラリ）

入力：
- analysis/dataset/national-school-master/school_master.csv（全国学校台帳）
- analysis/dataset/processed/shikoku/（県の資料から学校ごとに抜き出した数字）
  students.csv（生徒数・教職員数）、admissions.csv（入試）、graduates.csv（進路）
出力：analysis/dataset/national-hs-edu/
- 36_TOKUSHIMA / 37_KAGAWA / 38_EHIME / 39_KOCHI -HS-EDU-2026.csv（1行目が項目コード、2行目が項目名、3行目からデータ）
- 項目一覧_四国.csv（県ごとの時点と出典）
  愛媛の生徒数と進路は学校ごとに時点と出典が違うので、processed/shikoku/ehime_sources.csv に書いてある

決まり：
- 対象は台帳の公立高校すべて（分校を含む）。データが無い項目は空欄
- 生徒数・教職員数は、専攻科を含む全課程の合計。入試は全日制（無い学校は定時制）、進路は全日制の本科
- 校則（E01〜E25）は空欄。校則のデータは national-kousoku-data にある
"""
import csv
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DS = os.path.join(ROOT, "analysis", "dataset")
IN = os.path.join(DS, "processed", "shikoku")
OUT = os.path.join(DS, "national-hs-edu")

PREFS = {"36": ("徳島県", "TOKUSHIMA", 33), "37": ("香川県", "KAGAWA", 30), "38": ("愛媛県", "EHIME", 52), "39": ("高知県", "KOCHI", 34)}
MEXT = "文部科学省『学校コード』（令和7年5月1日時点・確定版）"
P29 = "国土交通省『国土数値情報（学校データ）』（2023年度）"
JST = "科学技術振興機構『スーパーサイエンスハイスクール』パンフレット（令和8年度版）の指定校一覧。認定枠を含む"

# 指定校一覧にある四国の公立高校
SSH = {
    "徳島県立徳島科学技術高等学校", "徳島県立富岡西高等学校", "徳島県立城南高等学校", "徳島県立脇町高等学校",
    "香川県立観音寺第一高等学校", "高松市立高松第一高等学校",
    "愛媛県立宇和島東高等学校", "愛媛県立西条高等学校", "愛媛県立松山南高等学校",
    "高知県立高知小津高等学校", "高知県立高知国際高等学校",
}

# 徳島県の全日制普通科の学区（県の資料の表のとおり）。普通科が無い学校は空欄
TOKUSHIMA_AREA = {
    "第1学区": ["小松島", "富岡西", "那賀", "海部"],
    "第2学区": ["鳴門", "板野", "阿波", "名西", "阿波西", "穴吹", "脇町", "池田"],
    "第3学区": ["城南", "城北", "徳島北", "徳島市立"],
    "県内全域": ["城東", "富岡東", "川島"],
}
AREA = {("徳島市立高等学校" if n == "徳島市立" else f"徳島県立{n}高等学校"): a for a, ns in TOKUSHIMA_AREA.items() for n in ns}

# 項目 → 県ごとの（時点, 出典）。ここに無い県は「未収集」
TK = "徳島県教育委員会『令和8年度徳島県公立学校関係データ（高等学校）』"
KG = "香川県教育委員会『学校数、児童・生徒数、教職員数（学校一覧）』（高等学校）"
STUDENT = {"36": ("2026-05-01", TK), "37": ("2026-05-01", KG), "39": ("2026-04-08", "高知県教育委員会『県立学校の生徒数』")}
STAFF = {k: STUDENT[k] for k in ("36", "37")}
EH = "各校の公式サイト（processed/shikoku/ehime_sources.csv）"
STUDENT["38"] = ("学校で違う（2025年度〜2026-12-08）", EH)
SEX = {**STAFF, "38": STUDENT["38"]}
EXAM = {
    "36": ("2026年度入試", "徳島県教育委員会『一般選抜出願状況（志願変更後）』『育成型選抜 合格者数』"),
    "37": ("2026年度入試", "香川県教育委員会『令和8年度公立高等学校一般選抜出願状況』（志願変更締切後）"),
    "38": ("2026年度入試", "愛媛県教育委員会『令和8年度県立高等学校学科別入学志願者数』（志願変更後）"),
    "39": ("2026年度入試", "高知県教育委員会『令和8年度Ａ日程等志願先変更後の状況（学校別）』"),
}
GRAD = {
    "36": ("2025-03", "徳島県教育委員会『令和8年度 生徒募集案内』の進路実績"),
    "39": ("2024-03", "高知県教育委員会『令和6年度 高知県立高等学校 学校概要』の進路状況"),
    "38": ("学校で違う（2025-03 か 2026-03）", EH),
}
GRAD4 = {k: GRAD[k] for k in ("38", "39")}
COURSE = {"36": STUDENT["36"], "37": STUDENT["37"], "38": EXAM["38"], "39": STUDENT["39"]}


def read(*p):
    with open(os.path.join(*p), encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def municipality(pref, address):
    a = address[len(pref):] if address.startswith(pref) else address
    m = re.match(r".{1,4}?郡(.+?[町村])", a) or re.match(r"(.+?市)", a)
    if not m:
        raise SystemExit(f"市町村を取れない：{address}")
    return m.group(1)


def ratio(a, b, digits=2, times=100):
    return f"{times * int(a) / int(b):.{digits}f}" if a != "" and b not in ("", "0") else ""


def main():
    master = [r for r in read(DS, "national-school-master", "school_master.csv")
              if r["prefecture_code"] in PREFS and r["establishment_type"] == "公立"]
    codes = {r["school_code"] for r in master}
    stu = {r["school_code"]: r for r in read(IN, "students.csv")}
    grd = {r["school_code"]: r for r in read(IN, "graduates.csv")}
    adm, adm_courses = {}, {}
    for r in sorted(read(IN, "admissions.csv"), key=lambda r: r["course"] != "全日制"):
        adm.setdefault(r["school_code"], r)
        adm_courses.setdefault(r["school_code"], []).append(r["course"])
    lost = (set(stu) | set(grd) | set(adm)) - codes
    if lost:
        raise SystemExit(f"台帳に無い学校コード：{lost}")
    if SSH - {r["school_name"] for r in master} or set(AREA) - {r["school_name"] for r in master}:
        raise SystemExit("SSH・学区の学校名が台帳と合わない")

    s = lambda r, k: stu.get(r["school_code"], {}).get(k, "")
    a = lambda r, k: adm.get(r["school_code"], {}).get(k, "")
    g = lambda r, k: grd.get(r["school_code"], {}).get(k, "")
    everyone = lambda t, src: {p: (t, src) for p in PREFS}
    items = {
        "A01": (lambda r: r["prefecture_code"], everyone("", "全国地方公共団体コード")),
        "A02": (lambda r: r["prefecture_name"], everyone("", "")),
        "A03": (lambda r: r["municipality_code"], everyone("2023年度", P29)),
        "A04": (lambda r: municipality(r["prefecture_name"], r["address"]), everyone("2025-05-01", MEXT + "（所在地から）")),
        "A05": (lambda r: r["school_code"], everyone("2025-05-01", MEXT)),
        "A06": (lambda r: r["school_name"], everyone("2025-05-01", MEXT)),
        "A08": (lambda r: s(r, "courses") or "・".join(adm_courses.get(r["school_code"], [])), COURSE),
        "A09": (lambda r: r["postal_code"][:3] + "-" + r["postal_code"][3:], everyone("2025-05-01", MEXT)),
        "A10": (lambda r: r["address"], everyone("2025-05-01", MEXT)),
        "A11": (lambda r: r["latitude"], everyone("2023年度", P29)),
        "A12": (lambda r: r["longitude"], everyone("2023年度", P29)),
        "A13": (lambda r: "学校の点" if r["latitude"] else "", everyone("2023年度", P29 + "（学校の位置の点）")),
        "A14": (lambda r: AREA.get(r["school_name"], ""), {"36": ("2026年度入試", "徳島県教育委員会『徳島県公立高等学校普通科の通学区域』（全日制普通科）")}),
        "B01": (lambda r: s(r, "students"), STUDENT),
        "B02": (lambda r: s(r, "male"), SEX),
        "B03": (lambda r: s(r, "female"), SEX),
        "B04": (lambda r: ratio(s(r, "female"), s(r, "students")), SEX),
        "B05": (lambda r: s(r, "teachers"), STAFF),
        "B06": (lambda r: ratio(s(r, "female_teachers"), s(r, "teachers")), STAFF),
        "B07": (lambda r: s(r, "staff"), STAFF),
        "B08": (lambda r: ratio(s(r, "students"), s(r, "teachers"), times=1) if s(r, "teachers") else "", STAFF),
        "C01": (lambda r: a(r, "capacity"), EXAM),
        "C02": (lambda r: a(r, "seats"), EXAM),
        "C03": (lambda r: a(r, "applicants"), EXAM),
        "C04": (lambda r: ratio(a(r, "applicants"), a(r, "seats"), times=1), EXAM),
        "C05": (lambda r: "1" if r["school_name"] in SSH else "0", everyone("令和8年度", JST)),
        "D01": (lambda r: g(r, "graduated"), GRAD),
        "D02": (lambda r: g(r, "graduates"), GRAD),
        "D03": (lambda r: g(r, "univ_and_junior"), GRAD),
        "D04": (lambda r: g(r, "univ4"), GRAD4),
        "D05": (lambda r: g(r, "vocational"), GRAD),
        "D06": (lambda r: g(r, "employment"), GRAD),
    }
    chiba = read(OUT, "chiba-hs-edu", "項目一覧.csv")
    os.makedirs(OUT, exist_ok=True)
    for code, (name, roman, n) in PREFS.items():
        rows = sorted((r for r in master if r["prefecture_code"] == code), key=lambda r: r["school_code"])
        if len(rows) != n:
            raise SystemExit(f"{name}の学校数が {n} でない：{len(rows)}")
        with open(os.path.join(OUT, f"{code}_{roman}-HS-EDU-2026.csv"), "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow([c["項目コード"] for c in chiba])
            w.writerow([c["項目名"] for c in chiba])
            for r in rows:
                w.writerow([items[c["項目コード"]][0](r) if c["項目コード"] in items else "" for c in chiba])
        print(name, len(rows), "校")
    with open(os.path.join(OUT, "項目一覧_四国.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["都道府県", "項目コード", "項目名", "単位・値", "時点", "出典"])
        for code, (name, _, _) in PREFS.items():
            for c in chiba:
                k = c["項目コード"]
                t, src = items[k][1].get(code, ("", "未収集")) if k in items else ("", "未収集")
                unit = "学校の点" if k == "A13" else c["単位・値"]
                w.writerow([name, k, c["項目名"], unit, t, src])


if __name__ == "__main__":
    main()
