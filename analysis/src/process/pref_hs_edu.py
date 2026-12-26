"""県ごとの読み取り結果（processed/<県>/）から、national-hs-edu/ の都道府県別の表を作る（四国の shikoku_hs_edu.py と同じ形）。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/pref_hs_edu.py
要るもの：Python 3 だけ（標準ライブラリ）

入力：
- analysis/dataset/national-school-master/school_master.csv（全国学校台帳）
- analysis/dataset/processed/<県>/school_list.csv（学校×課程：school_name,course,students,male,female,teachers,classes）
- analysis/dataset/processed/<県>/admissions.csv（学校×課程×学科：school_name,course,department_or_course,capacity,recruit,applicants）
- analysis/dataset/processed/<県>/meta.json（県コード、資料の題名・URL・時点、列の注意、合計の照合、サイトの利用条件）
  対象の県は、この meta.json がある processed/ のフォルダすべて
出力：analysis/dataset/national-hs-edu/
- <県コード>_<県>-HS-EDU-2026.csv（1行目が項目コード、2行目が項目名、3行目からデータ。千葉版と同じ61項目・同じ並び。UTF-8 BOM付き）
- 項目一覧_<地方>.csv（県ごとの時点と出典）
- README_<地方>.md（県ごとの校数・読むときの注意・確かめたこと・出典と利用条件。meta.json から作るので、手で直さない）

決まり：
- 行は、台帳のその県の公立高校すべて（分校・市立などを含む）。四国の表と同じ
- 値が入るのは、県の資料にあった県立（府立）の学校だけ。読み取り結果の学校名が台帳の学校名と完全一致するものだけをつなぎ、
  台帳に無い学校名があれば止める。資料に無い学校（市立など）は空欄
- 学校単位の値は全課程・全学科の合計（四国の表は入試が全日制だけ。数え方は README_<地方>.md に書く）。値が1つも無い項目は空欄（0 にしない）
- 本務教員数（B05）は、資料の教員数が本務の教員だと分かる県（meta の `teachers_kind` が「本務」）だけ入れる。
  それ以外の県の教員数と、学級数は、表には入れない（processed/<県>/school_list.csv にある）
"""
import csv
import io
import json
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DS = os.path.join(ROOT, "analysis", "dataset")
OUT = os.path.join(DS, "national-hs-edu")
MEXT = "文部科学省『学校コード』（令和7年5月1日時点・確定版）"
P29 = "国土交通省『国土数値情報（学校データ）』（2023年度）"
COURSE_ORDER = {"全日制": 0, "定時制": 1, "通信制": 2}
REGIONS = [("近畿", {"24", "25", "26", "27", "28", "29", "30"}), ("中国", {"31", "32", "33", "34", "35"}),
           ("九州・沖縄", {"40", "41", "42", "43", "44", "45", "46", "47"})]


def read(*p):
    with io.open(os.path.join(*p), encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def municipality(pref_name, address):
    """台帳の住所から市区町村名。郡は外す。政令市は区まで"""
    a = address[len(pref_name):] if address.startswith(pref_name) else address
    m = re.match(r"((?:札幌|仙台|さいたま|千葉|横浜|川崎|相模原|新潟|静岡|浜松|名古屋|京都|大阪|堺|神戸|岡山|広島|北九州|福岡|熊本)市.+?区"
                 r"|.+?郡(.+?[町村])|.+?市|.+?[町村])", a)
    if not m:
        return ""
    return m.group(2) or m.group(1)


def total(rows, col):
    vals = [int(r[col]) for r in rows if (r.get(col) or "").strip().isdigit()]
    return str(sum(vals)) if vals else ""


def build(key, master_all, chiba):
    src = os.path.join(DS, "processed", key)
    meta = json.load(io.open(os.path.join(src, "meta.json"), encoding="utf-8"))
    pref, code, got = meta["prefecture_name"], meta["prefecture_code"], meta["got"]
    master = sorted((r for r in master_all if r["prefecture_code"] == code), key=lambda r: r["school_code"])
    by_name = {r["school_name"]: r for r in master}
    lst, adm = defaultdict(list), defaultdict(list)
    for r in read(src, "school_list.csv"):
        lst[r["school_name"]].append(r)
    for r in read(src, "admissions.csv"):
        adm[r["school_name"]].append(r)
    problems = []
    for label, d in (("school_list", lst), ("admissions", adm)):
        extra = sorted(set(d) - set(by_name))
        if extra:
            problems.append(f"{label} にあって台帳に無い学校：{extra}")
    for r in master:
        if not municipality(pref, r["address"]):
            problems.append(f"{r['school_name']}：台帳の住所から市区町村を取れない（{r['address']}）")
    if problems:
        for x in problems:
            print("NG", key, x)
        sys.exit(1)

    L, A = meta["school_list"], meta["admissions"]
    src_l = f"{L['publisher']}『{L['title']}』（{got}取得）"
    src_a = f"{A['publisher']}『{A['title']}』（{got}取得）"
    honmu = L.get("teachers_kind") == "本務"
    has = lambda d, col: any((r.get(col) or "").strip().isdigit() for rs in d.values() for r in rs)
    n = lambda r: r["school_name"]

    def courses(r):
        cs = sorted({x["course"] for x in lst[n(r)] if x["course"]}, key=lambda c: COURSE_ORDER.get(c, 9))
        return "・".join(cs)

    def female_pct(r):
        m_, f_ = total(lst[n(r)], "male"), total(lst[n(r)], "female")
        return f"{100 * int(f_) / (int(m_) + int(f_)):.1f}" if m_ and f_ and int(m_) + int(f_) else ""

    def per_teacher(r):
        s, t = total(lst[n(r)], "students"), total(lst[n(r)], "teachers")
        return f"{int(s) / int(t):.1f}" if honmu and s and t and int(t) else ""

    def ratio(r):
        rec, app = total(adm[n(r)], "recruit"), total(adm[n(r)], "applicants")
        return f"{int(app) / int(rec):.2f}" if rec and app and int(rec) else ""

    ls = lambda col, note="": (L["asof"], src_l + note) if has(lst, col) else ("", "未収集")
    as_ = lambda col, k: (A["exam"], src_a + "（" + A[k] + "。学校ごとに全課程・全学科を足した）") if has(adm, col) else ("", "未収集")
    items = {
        "A01": (lambda r: code, ("", "全国地方公共団体コード")),
        "A02": (lambda r: pref, ("", "")),
        "A03": (lambda r: r["municipality_code"], ("2023年度", P29)),
        "A04": (lambda r: municipality(pref, r["address"]), ("2025-05-01", MEXT + "（所在地から）")),
        "A05": (lambda r: r["school_code"], ("2025-05-01", MEXT)),
        "A06": (n, ("2025-05-01", MEXT)),
        "A08": (courses, ls("students")),
        "A09": (lambda r: r["postal_code"][:3] + "-" + r["postal_code"][3:], ("2025-05-01", MEXT)),
        "A10": (lambda r: r["address"], ("2025-05-01", MEXT)),
        "A11": (lambda r: r["latitude"], ("2023年度", P29)),
        "A12": (lambda r: r["longitude"], ("2023年度", P29)),
        "A13": (lambda r: "学校の点" if r["latitude"] else "", ("2023年度", P29 + "（学校の位置の点）")),
        "B01": (lambda r: total(lst[n(r)], "students"), ls("students", "（全課程の合計。" + L["students_note"] + "）")),
        "B02": (lambda r: total(lst[n(r)], "male"), ls("male", "（全課程の合計）")),
        "B03": (lambda r: total(lst[n(r)], "female"), ls("female", "（全課程の合計）")),
        "B04": (female_pct, ls("female", "（女子÷（男子＋女子））")),
        "B05": ((lambda r: total(lst[n(r)], "teachers")) if honmu else (lambda r: ""),
                ls("teachers", "（全課程の合計）") if honmu else ("", "未収集")),
        "B08": (per_teacher, ls("teachers", "（生徒数÷本務教員数）") if honmu else ("", "未収集")),
        "C01": (lambda r: total(adm[n(r)], "capacity"), as_("capacity", "capacity_note")),
        "C02": (lambda r: total(adm[n(r)], "recruit"), as_("recruit", "recruit_note")),
        "C03": (lambda r: total(adm[n(r)], "applicants"), as_("applicants", "applicants_note")),
        "C04": (ratio, (A["exam"], src_a + "（志願者確定数÷募集人員）") if has(adm, "recruit") and has(adm, "applicants") else ("", "未収集")),
    }
    roman = key.upper()
    fname = f"{code}_{roman}-HS-EDU-2026.csv"
    with io.open(os.path.join(OUT, fname), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow([c["項目コード"] for c in chiba])
        w.writerow([c["項目名"] for c in chiba])
        for r in master:
            w.writerow([items[c["項目コード"]][0](r) if c["項目コード"] in items else "" for c in chiba])
    item_rows = []
    for c in chiba:
        k = c["項目コード"]
        t, s = items[k][1] if k in items else ("", "未収集")
        item_rows.append([pref, k, c["項目名"], "学校の点" if k == "A13" else c["単位・値"], t, s])
    cnt = lambda k: sum(1 for r in master if items[k][0](r))
    target = [r for r in master if n(r).startswith(tuple(meta["name_prefixes"]))]
    short = lambda rs: "、".join(re.sub("|".join(map(re.escape, meta["name_prefixes"])), "", n(r)).replace("高等学校", "") for r in rs)
    no_list = [r for r in target if n(r) not in lst]
    no_adm = [r for r in target if n(r) not in adm]
    md = [f"### {pref}（`{fname}`）", "",
          f"- 資料：生徒数などは {L['publisher']}『{L['title']}』（{L['asof']}。<{L['url']}>）、入試は {A['publisher']}『{A['title']}』（{A['exam']}。<{A['url']}>）",
          f"- 入試の数え方：C01 は{A['capacity_note']}。C02 は{A['recruit_note']}。C03 は{A['applicants_note']}"]
    md += [f"- {x}" for x in meta.get("notes", [])]
    if no_list:
        md.append(f"- 生徒数などの資料に無かった{pref[-1]}立の学校（B は空欄）：{short(no_list)}")
    if no_adm:
        md.append(f"- 入試の資料に無かった{pref[-1]}立の学校（C は空欄）：{short(no_adm)}")
    others = len(master) - len(target)
    if others:
        md.append(f"- {pref[-1]}立でない公立高校（市立など）{others}校は、行だけがあり、B・C は空欄")
    md += [f"- 確かめたこと：{x}" for x in meta.get("checks", [])]
    T = meta["terms"]
    md += [f"- サイトの利用条件（<{T['url']}>）：{T['summary']}", ""]
    print(f"{pref} {len(master)}校（値あり：生徒数 {cnt('B01')}・本務教員数 {cnt('B05')}・入試 {cnt('C03')}）")
    return code, pref, fname, (len(master), cnt("B01"), cnt("B05"), max(cnt("C01"), cnt("C03"))), item_rows, md


def main():
    base = os.path.join(DS, "processed")
    keys = sorted(k for k in os.listdir(base) if os.path.exists(os.path.join(base, k, "meta.json")))
    master_all = [r for r in read(DS, "national-school-master", "school_master.csv")
                  if r["establishment_type"] == "公立" and r["school_type"] == "高等学校"]
    chiba = read(OUT, "chiba-hs-edu", "項目一覧.csv")
    os.makedirs(OUT, exist_ok=True)
    done = sorted(build(k, master_all, chiba) for k in keys)
    for region, codes in REGIONS:
        part = [d for d in done if d[0] in codes]
        if not part:
            continue
        with io.open(os.path.join(OUT, f"項目一覧_{region}.csv"), "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["都道府県", "項目コード", "項目名", "単位・値", "時点", "出典"])
            for d in part:
                w.writerows(d[4])
        md = [f"# {region}の府県別 高校の基本情報（2026、たたき台）", "",
              "[README](README.md) の表と同じ形（千葉版と同じ61項目・同じ並び、1行1校）。**このファイルは `analysis/src/process/pref_hs_edu.py` が作る。手で直さない。**", "",
              "- 作成：2026-12-26 ／ 担当 tmzwx4a-hub",
              "- **AI が府県の資料を読み取って作った。人は元の資料と1校ずつ見比べていない。** 読み取った合計が資料の合計と合うことは、府県ごとに確かめた（下の「確かめたこと」）",
              "- 値があるのは、府県の資料に載っていた府県立の学校。市立などは行だけがある",
              "- 進路（D）・SSH（C05）・学区（A14）・教職員の男女別などは集めていない。空欄は「データが無い」",
              f"- 府県ごとの時点と出典は [`項目一覧_{region}.csv`](項目一覧_{region}.csv)。読み取った値は `analysis/dataset/processed/<県>/`、"
              "資料を読み取ったスクリプトと詳しいメモは [`analysis/tmzwx4a-hub/pref-hs-edu/`](../../tmzwx4a-hub/pref-hs-edu/README.md)", "",
              "| ファイル | 学校 | 生徒数 | 本務教員数 | 入試 | 進路 |", "|---|---:|---:|---:|---:|---:|"]
        md += [f"| `{d[2]}` | {d[3][0]} | {d[3][1]} | {d[3][2]} | {d[3][3]} | 0 |" for d in part]
        md += ["", "## 読むときの注意（共通）", "",
               "- **入試の数字は、府県をまたいで比べられない。** 志願者に推薦・特色選抜などを含むかどうか、募集人員から何を除くかが、府県で違う（下の府県ごとの「入試の数え方」）",
               "- **四国の表と違い、入試（C01〜C03）は全課程・全学科の合計**（定時制を含む。通信制は資料に無いことが多い）。倍率（C04）は C03÷C02",
               "- 生徒数の時点が府県で違う（2025年5月1日の県と、2026年度の県がある）。項目一覧の時点を見る",
               "- 本務教員数（B05）は、資料の教員数が本務の教員だと分かる県だけに入れた。ほかの県の教員数と、学級数は `processed/<県>/school_list.csv` にある",
               "- **多くの府県のサイトは、無断の複製・転用を認めていない**（福岡の教育便覧は CC BY、岡山は公共データ利用規約）。"
               "収録は数値・区分（事実）だけにし、資料の PDF・文章は入れていない。公開物に使う前に、扱いをチームで確かめる",
               "- 学校の良し悪しや順位を示すものではない", "", "## 府県ごと", ""]
        for d in part:
            md += d[5]
        with io.open(os.path.join(OUT, f"README_{region}.md"), "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(md))
    print(f"{len(done)}府県を書いた：{OUT}")


if __name__ == "__main__":
    main()
