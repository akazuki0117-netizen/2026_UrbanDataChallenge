"""CHIBA-HS-EDU（千葉県立高校の教育データ）をひな型に、北海道立高校の表 HOKKAIDO-HS-EDU を作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/hokkaido_hs_edu.py
要るもの：Python 3 だけ（標準ライブラリ）

入力：
- analysis/dataset/national-school-master/school_master.csv（全国学校台帳）
- analysis/dataset/processed/hokkaido/kitapath_*.csv（src/fetch/hokkaido_kitapath_fetch.py で作る）
出力：analysis/dataset/national-hs-edu/hokkaido-hs-edu/
- HOKKAIDO-HS-EDU-2026.csv（1行目が項目コード、2行目が項目名、3行目からデータ。UTF-8 BOM付き）
- 項目一覧.csv

決まり：
- 対象は全国学校台帳の北海道の公立高校のうち、学校名が「北海道」で始まる道立高校（市立・町立は含めない。中等教育学校は台帳に無い）
- Kitapath のページ（学校×課程）と台帳は、Kitapath の学校名から「（定時制）」などを外した名前が、台帳の学校名と完全一致するものだけをつなぐ。
  つながらない学校は止めて一覧を出す（あいまいな照合はしない）。さらに台帳と Kitapath の住所の市区町村が一致するかも確かめる
- 項目コードは千葉版と同じ。北海道で集めていない項目は空欄にし、項目一覧の出典に「北海道では未収集」と書く
- 学校単位の値（在籍数）は全課程の合計。課程ごとの値（選抜結果・進路）は全日制のページを使い、全日制が無い学校はその学校の課程
"""
import csv
import io
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DS = os.path.join(ROOT, "analysis", "dataset")
KP = os.path.join(DS, "processed", "hokkaido")
OUT = os.path.join(DS, "national-hs-edu", "hokkaido-hs-edu")

GOT = "2026-12-18"
SRC_KP = f"北海道教育委員会『Kitapath（北海道公立学校ポータルサイト）』学校ページ（{GOT}取得）"
SRC_MEXT = "文部科学省『学校コード』（令和7年5月1日時点・確定版）"
SRC_P29 = "国土交通省『国土数値情報（学校データ）』（2023年度）"
NONE = "北海道では未収集"
COURSE_ORDER = {"全日制": 0, "定時制": 1, "通信制": 2}


def read(*p):
    with io.open(os.path.join(*p), encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def base_name(page_name):
    return re.sub(r"（(全日制|定時制|通信制)）$", "", page_name)


def municipality(address):
    """台帳の住所（北海道〜）から市区町村名。郡は外す（例：北海道日高郡新ひだか町… → 新ひだか町）"""
    a = re.sub(r"^北海道", "", address)
    m = re.match(r"(札幌市.+?区|.+?市|.+?郡(.+?[町村]))", a)  # 区があるのは政令市の札幌市だけ
    if not m:
        return ""
    return m.group(2) or m.group(1)


def pct(n, d):
    return f"{100 * n / d:.1f}" if d else ""


def to_int(s):
    return int(s) if s and s.isdigit() else None


def main():
    master = [r for r in read(DS, "national-school-master", "school_master.csv")
              if r["prefecture_code"] == "01" and r["establishment_type"] == "公立" and r["school_name"].startswith("北海道")]
    by_name = {r["school_name"]: r for r in master}
    pages = [p for p in read(KP, "kitapath_schools.csv") if not p["school_type"] and "中等教育学校" not in p["page_name"]]
    adm = defaultdict(list)
    for a in read(KP, "kitapath_admissions.csv"):
        adm[a["kitapath_id"]].append(a)
    grd = defaultdict(list)
    for g in read(KP, "kitapath_graduates.csv"):
        grd[g["kitapath_id"]].append(g)

    pages_by_school = defaultdict(list)
    unmatched_pages = []
    for p in pages:
        n = base_name(p["page_name"])
        if n in by_name:
            pages_by_school[n].append(p)
        elif n.startswith("北海道"):
            unmatched_pages.append(p["page_name"])
    missing = [n for n in by_name if n not in pages_by_school]
    problems = []
    if unmatched_pages:
        problems.append(f"台帳に無い Kitapath の道立校 {len(unmatched_pages)}：{unmatched_pages}")
    for n, ps in pages_by_school.items():
        ps.sort(key=lambda p: COURSE_ORDER.get(p["course"], 9))
        if not municipality(by_name[n]["address"]):
            problems.append(f"{n}：台帳の住所から市区町村を取れない（{by_name[n]['address']}）")
    print(f"台帳の道立校 {len(by_name)}・Kitapath でつながった {len(pages_by_school)}・つながらない {len(missing)}")
    if missing:
        print("Kitapath に無いので対象外にした道立校（台帳は2025-05-01時点）：", missing)
    if problems:
        for x in problems:
            print("NG", x)
        sys.exit(1)

    def main_page(n):
        return pages_by_school[n][0]

    def courses(n):
        return "・".join(dict.fromkeys(p["course"] for p in pages_by_school[n] if p["course"]))

    def students(n):
        vals = [to_int(p[f"grade{g}"]) for p in pages_by_school[n] for g in (1, 2, 3, 4)]
        vals = [v for v in vals if v is not None]
        return str(sum(vals)) if vals else ""

    def adm_sum(n, col):
        vals = [to_int(a[col]) for a in adm[main_page(n)["kitapath_id"]]]
        vals = [v for v in vals if v is not None]
        return str(sum(vals)) if vals else ""

    def latest_grad(n):
        rows = grd[main_page(n)["kitapath_id"]]
        def year(r):
            m = re.match(r"令和(\d+)年度", r["fiscal_year"])
            return int(m.group(1)) if m else -1
        rows = [r for r in rows if year(r) > 0 and to_int(r["graduates"])]
        return max(rows, key=year) if rows else None

    def grad_ym(n):
        g = latest_grad(n)
        if not g:
            return ""
        y = 2018 + int(re.match(r"令和(\d+)", g["fiscal_year"]).group(1)) + 1
        return f"{y}-03"

    def grad_val(n, f):
        g = latest_grad(n)
        if not g:
            return ""
        d = to_int(g["graduates"])
        get = lambda k: to_int(g[k]) or 0
        if f == "count":
            return str(d)
        # 進路の人数の合計が卒業者数と合わない学校（合格の延べ数などが混ざっているとみられる）は、割合を出さない
        parts = ("national_public_univ", "private_univ", "junior_college", "vocational", "employment", "other")
        if sum(get(k) for k in parts) != d:
            return ""
        if f == "univ":
            return pct(get("national_public_univ") + get("private_univ") + get("junior_college"), d)
        if f == "univ4":
            return pct(get("national_public_univ") + get("private_univ"), d)
        if f == "voc":
            return pct(get("vocational"), d)
        if f == "job":
            return pct(get("employment"), d)

    def ssh(n):
        return "1" if any("スーパーサイエンスハイスクール" in p["features"] for p in pages_by_school[n]) else "0"

    blank = lambda n: ""
    m = lambda n: by_name[n]
    cols = [
        ("A01", "都道府県コード", "", "", "全国地方公共団体コード", lambda n: "01"),
        ("A02", "都道府県", "", "", "", lambda n: "北海道"),
        ("A03", "市区町村コード", "", "2023年度", SRC_P29 + "（全国地方公共団体コードの上5桁）", lambda n: m(n)["municipality_code"]),
        ("A04", "市区町村", "", "2025-05-01", SRC_MEXT + "（所在地から）", lambda n: municipality(m(n)["address"])),
        ("A05", "学校コード", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["school_code"]),
        ("A06", "学校名", "", "2025-05-01", SRC_MEXT, lambda n: n),
        ("A07", "略称", "", "", NONE + "（千葉県の校則一覧での呼び方）", blank),
        ("A08", "課程", "", GOT, SRC_KP, courses),
        ("A09", "郵便番号", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["postal_code"][:3] + "-" + m(n)["postal_code"][3:]),
        ("A10", "所在地", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["address"]),
        ("A11", "緯度", "度（世界測地系）", "2023年度", SRC_P29, lambda n: m(n)["latitude"]),
        ("A12", "経度", "度（世界測地系）", "2023年度", SRC_P29, lambda n: m(n)["longitude"]),
        ("A13", "位置の精度", "番地／町字／学校の点", "2023年度", SRC_P29 + "（学校の位置の点）",
         lambda n: "学校の点" if m(n)["latitude"] else ""),
        ("A14", "学区", "", GOT, SRC_KP, lambda n: main_page(n)["area"]),
        ("B01", "生徒数", "人", "2026-05-01", SRC_KP + "（在籍数。全課程・全学年の合計）", students),
        ("B02", "男子生徒数", "人", "", NONE, blank),
        ("B03", "女子生徒数", "人", "", NONE, blank),
        ("B04", "女子生徒の割合", "%", "", NONE, blank),
        ("B05", "本務教員数", "人", "", NONE, blank),
        ("B06", "女子教員の割合", "%", "", NONE, blank),
        ("B07", "本務職員数", "人", "", NONE, blank),
        ("B08", "本務教員1人当たり生徒数", "人", "", NONE, blank),
        ("C01", "募集定員", "人", "", NONE, blank),
        ("C02", "募集人員", "人", "前年度選抜", SRC_KP + "（前年度選抜結果。学科の合計）", lambda n: adm_sum(n, "capacity")),
        ("C03", "志願者確定数", "人", "", NONE, blank),
        ("C04", "倍率", "倍", "", NONE, blank),
        ("C05", "SSH指定", "1=指定", GOT, SRC_KP + "（特色ある教育活動）", ssh),
        ("C06", "進学指導重点校", "1=指定", "", NONE + "（千葉県独自の指定）", blank),
        ("C07", "合格者数", "人", "前年度選抜", SRC_KP + "（前年度選抜結果。学科の合計。北海道版で追加）", lambda n: adm_sum(n, "admitted")),
        ("D01", "進路の卒業年月", "年-月", "", SRC_KP + "（卒業生の進路。最新の年度）", grad_ym),
        ("D02", "卒業者数", "人", "D01", SRC_KP + "（進路の内訳の合計が卒業者数と合わない学校は、D03〜D06 を空欄にした）", lambda n: grad_val(n, "count")),
        ("D03", "大学進学の割合", "%", "D01", SRC_KP + "（国公立大学＋私立大学＋短期大学）÷卒業者数", lambda n: grad_val(n, "univ")),
        ("D04", "4年制大学進学の割合", "%", "D01", SRC_KP + "（国公立大学＋私立大学）÷卒業者数", lambda n: grad_val(n, "univ4")),
        ("D05", "専修学校進学の割合", "%", "D01", SRC_KP + "（専門学校等）÷卒業者数", lambda n: grad_val(n, "voc")),
        ("D06", "就職の割合", "%", "D01", SRC_KP + "（就職）÷卒業者数", lambda n: grad_val(n, "job")),
        ("D07", "部活動の調査年度", "年度", "", NONE, blank),
        ("D08", "部活動の加入率", "%", "", NONE, blank),
    ]
    # 校則（E01〜E25）は千葉版と同じ列を空欄で持つ（北海道の校則は次の段階で集める）
    chiba_items = read(DS, "national-hs-edu", "chiba-hs-edu", "項目一覧.csv")
    for it in chiba_items:
        if it["項目コード"].startswith("E"):
            cols.append((it["項目コード"], it["項目名"], it["単位・値"], "", NONE + "（校則は次の段階で集める）", blank))

    names = sorted(pages_by_school, key=lambda n: by_name[n]["school_code"])
    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, "HOKKAIDO-HS-EDU-2026.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow([c[0] for c in cols])
        w.writerow([c[1] for c in cols])
        for n in names:
            w.writerow([c[5](n) for c in cols])
    with io.open(os.path.join(OUT, "項目一覧.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["項目コード", "項目名", "単位・値", "時点", "出典"])
        for c in cols:
            t = "D01 の卒業年月" if c[3] == "D01" else c[3]
            w.writerow([c[0], c[1], c[2], t, c[4]])
    print(f"{len(names)}校 × {len(cols)}項目を書いた：{OUT}")


if __name__ == "__main__":
    main()
