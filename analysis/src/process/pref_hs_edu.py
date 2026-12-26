"""県ごとの読み取り結果（processed/<県>/）から、県立高校の教育データ <県>-HS-EDU を作る（千葉版・北海道版・沖縄版と同じ項目コード）。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/pref_hs_edu.py oita kagoshima   # 県のフォルダ名を並べる
  python -I -X utf8 analysis/src/process/pref_hs_edu.py --all           # meta.json のある県をすべて
要るもの：Python 3 だけ（標準ライブラリ）

入力：
- analysis/dataset/national-school-master/school_master.csv（全国学校台帳）
- analysis/dataset/processed/<県>/school_list.csv（学校×課程：school_name,course,students,male,female,teachers,classes）
- analysis/dataset/processed/<県>/admissions.csv（学校×課程×学科：school_name,course,department_or_course,capacity,recruit,applicants）
- analysis/dataset/processed/<県>/meta.json（県コード、資料の題名・URL・時点、列の注意、合計の照合、サイトの利用条件）
出力：analysis/dataset/<県>-hs-edu/
- <県>-HS-EDU-2026.csv（1行目が項目コード、2行目が項目名、3行目からデータ。UTF-8 BOM付き）
- 項目一覧.csv
- README.md（meta.json から作る。手で直さず、meta.json を直して作り直す）

決まり（沖縄版 okinawa_hs_edu.py と同じ）：
- 対象は、台帳のその県の公立の高等学校のうち、学校名が meta.json の `name_prefixes`（例：「大分県立」）で始まるもの。市立・町立は含めない
- 読み取り結果の学校名が、台帳の学校名と完全一致するものだけをつなぐ。台帳に無い学校名があれば止める
- 台帳にあって読み取り結果に無い学校は、空欄の行として残し、README に書く
- 学校単位の値は全課程の合計。値が1つも無い項目は空欄（0 にしない）
- 教員数は、資料が本務の教員だと分かるとき（meta の `teachers_kind` が「本務」）だけ B05 に入れ、それ以外は B09 に入れる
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
SRC_MEXT = "文部科学省『学校コード』（令和7年5月1日時点・確定版）"
SRC_P29 = "国土交通省『国土数値情報（学校データ）』（2023年度）"
COURSE_ORDER = {"全日制": 0, "定時制": 1, "通信制": 2}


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


def build(key):
    src = os.path.join(DS, "processed", key)
    meta = json.load(io.open(os.path.join(src, "meta.json"), encoding="utf-8"))
    pref, code, got = meta["prefecture_name"], meta["prefecture_code"], meta["got"]
    none = f"{pref.rstrip('都道府県')}では未収集"
    out_dir = os.path.join(DS, f"{key}-hs-edu")

    master = [r for r in read(DS, "national-school-master", "school_master.csv")
              if r["prefecture_code"] == code and r["establishment_type"] == "公立" and r["school_type"] == "高等学校"
              and r["school_name"].startswith(tuple(meta["name_prefixes"]))]
    by_name = {r["school_name"]: r for r in master}
    lst, adm = defaultdict(list), defaultdict(list)
    for r in read(src, "school_list.csv"):
        lst[r["school_name"]].append(r)
    if os.path.exists(os.path.join(src, "admissions.csv")):
        for r in read(src, "admissions.csv"):
            adm[r["school_name"]].append(r)
    problems = []
    for label, d in (("school_list", lst), ("admissions", adm)):
        extra = sorted(set(d) - set(by_name))
        if extra:
            problems.append(f"{label} にあって台帳に無い学校：{extra}")
    for n, r in by_name.items():
        if not municipality(pref, r["address"]):
            problems.append(f"{n}：台帳の住所から市区町村を取れない（{r['address']}）")
    if problems:
        for x in problems:
            print("NG", key, x)
        sys.exit(1)
    no_list = sorted(set(by_name) - set(lst), key=lambda n: by_name[n]["school_code"])
    no_adm = sorted(set(by_name) - set(adm), key=lambda n: by_name[n]["school_code"])

    L, A = meta["school_list"], meta.get("admissions")
    src_l = f"{L['publisher']}『{L['title']}』（{got}取得）"
    src_a = f"{A['publisher']}『{A['title']}』（{got}取得）" if A else ""
    honmu = L.get("teachers_kind") == "本務"
    has = lambda col: any((r.get(col) or "").strip().isdigit() for rs in lst.values() for r in rs)
    has_a = lambda col: any((r.get(col) or "").strip().isdigit() for rs in adm.values() for r in rs)

    def courses(n):
        cs = sorted({r["course"] for r in lst[n] if r["course"]}, key=lambda c: COURSE_ORDER.get(c, 9))
        return "・".join(cs)

    def female_pct(n):
        m_, f_ = total(lst[n], "male"), total(lst[n], "female")
        return f"{100 * int(f_) / (int(m_) + int(f_)):.1f}" if m_ and f_ and int(m_) + int(f_) else ""

    def per_teacher(n):
        s, t = total(lst[n], "students"), total(lst[n], "teachers")
        return f"{int(s) / int(t):.1f}" if honmu and s and t and int(t) else ""

    def ratio(n):
        rec, app = total(adm[n], "recruit"), total(adm[n], "applicants")
        return f"{int(app) / int(rec):.2f}" if rec and app and int(rec) else ""

    blank = lambda n: ""
    m = lambda n: by_name[n]
    lsrc = lambda col, note="": (L["asof"], src_l + note) if has(col) else ("", none)
    asrc = lambda col, key_note: (A["exam"], src_a + "（" + A[key_note] + "。学校ごとに全課程・全学科を足した）") if A and has_a(col) else ("", none)
    t_b05 = lsrc("teachers", "（全課程の合計）") if honmu else ("", none + ("（資料の教員数は B09）" if has("teachers") else ""))
    t_b09 = lsrc("teachers", "（全課程の合計。本務の教員だけかどうかは資料から分からない）") if not honmu else ("", none + "（本務教員数は B05）")
    cols = [
        ("A01", "都道府県コード", "", "", "全国地方公共団体コード", lambda n: code),
        ("A02", "都道府県", "", "", "", lambda n: pref),
        ("A03", "市区町村コード", "", "2023年度", SRC_P29 + "（全国地方公共団体コードの上5桁）", lambda n: m(n)["municipality_code"]),
        ("A04", "市区町村", "", "2025-05-01", SRC_MEXT + "（所在地から）", lambda n: municipality(pref, m(n)["address"])),
        ("A05", "学校コード", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["school_code"]),
        ("A06", "学校名", "", "2025-05-01", SRC_MEXT, lambda n: n),
        ("A07", "略称", "", "", none + "（千葉県の校則一覧での呼び方）", blank),
        ("A08", "課程", "", *lsrc("students"), courses),
        ("A09", "郵便番号", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["postal_code"][:3] + "-" + m(n)["postal_code"][3:]),
        ("A10", "所在地", "", "2025-05-01", SRC_MEXT, lambda n: m(n)["address"]),
        ("A11", "緯度", "度（世界測地系）", "2023年度", SRC_P29, lambda n: m(n)["latitude"]),
        ("A12", "経度", "度（世界測地系）", "2023年度", SRC_P29, lambda n: m(n)["longitude"]),
        ("A13", "位置の精度", "番地／町字／学校の点", "2023年度", SRC_P29 + "（学校の位置の点）",
         lambda n: "学校の点" if m(n)["latitude"] else ""),
        ("A14", "学区", "", "", none, blank),
        ("B01", "生徒数", "人", *lsrc("students", "（全課程の合計。" + L["students_note"] + "）"), lambda n: total(lst[n], "students")),
        ("B02", "男子生徒数", "人", *lsrc("male", "（全課程の合計）"), lambda n: total(lst[n], "male")),
        ("B03", "女子生徒数", "人", *lsrc("female", "（全課程の合計）"), lambda n: total(lst[n], "female")),
        ("B04", "女子生徒の割合", "%", *lsrc("female", "（女子÷（男子＋女子））"), female_pct),
        ("B05", "本務教員数", "人", *t_b05, (lambda n: total(lst[n], "teachers")) if honmu else blank),
        ("B06", "女子教員の割合", "%", "", none, blank),
        ("B07", "本務職員数", "人", "", none, blank),
        ("B08", "本務教員1人当たり生徒数", "人", *(lsrc("teachers", "（生徒数÷本務教員数）") if honmu else ("", none)), per_teacher),
        ("B09", "教員数（学校一覧）", "人", *t_b09, blank if honmu else (lambda n: total(lst[n], "teachers"))),
        ("B10", "学級数", "学級", *lsrc("classes", "（全課程の合計" + ("。" + L["classes_note"] if L.get("classes_note") else "") + "）"),
         lambda n: total(lst[n], "classes")),
        ("C01", "募集定員", "人", *asrc("capacity", "capacity_note"), lambda n: total(adm[n], "capacity")),
        ("C02", "募集人員", "人", *asrc("recruit", "recruit_note"), lambda n: total(adm[n], "recruit")),
        ("C03", "志願者確定数", "人", *asrc("applicants", "applicants_note"), lambda n: total(adm[n], "applicants")),
        ("C04", "倍率", "倍", *((A["exam"], src_a + "（志願者確定数÷募集人員）") if A and has_a("recruit") and has_a("applicants") else ("", none)), ratio),
        ("C05", "SSH指定", "1=指定", "", none, blank),
        ("C06", "進学指導重点校", "1=指定", "", none + "（千葉県独自の指定）", blank),
        ("C07", "合格者数", "人", "", none + "（北海道版で追加した項目）", blank),
        ("D01", "進路の卒業年月", "年-月", "", none, blank),
        ("D02", "卒業者数", "人", "", none, blank),
        ("D03", "大学進学の割合", "%", "", none, blank),
        ("D04", "4年制大学進学の割合", "%", "", none, blank),
        ("D05", "専修学校進学の割合", "%", "", none, blank),
        ("D06", "就職の割合", "%", "", none, blank),
        ("D07", "部活動の調査年度", "年度", "", none, blank),
        ("D08", "部活動の加入率", "%", "", none, blank),
    ]
    for it in read(DS, "chiba-hs-edu", "項目一覧.csv"):
        if it["項目コード"].startswith("E"):
            cols.append((it["項目コード"], it["項目名"], it["単位・値"], "", none + "（校則の値は全国校則データを見る）", blank))

    names = sorted(by_name, key=lambda n: by_name[n]["school_code"])
    up = key.upper()
    os.makedirs(out_dir, exist_ok=True)
    with io.open(os.path.join(out_dir, f"{up}-HS-EDU-2026.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow([c[0] for c in cols])
        w.writerow([c[1] for c in cols])
        for n in names:
            w.writerow([c[5](n) for c in cols])
    with io.open(os.path.join(out_dir, "項目一覧.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["項目コード", "項目名", "単位・値", "時点", "出典"])
        for c in cols:
            w.writerow(c[:5])

    filled = [c[0] for c in cols if any(c[5](n) for n in names)]
    empty = [c[0] for c in cols if c[0] not in filled and not c[0].startswith("E")]
    short = lambda ns: "、".join(x.replace(meta["name_prefixes"][0], "").replace("高等学校", "") for x in ns)
    md = [f"# {pref}立高校 教育データセット（2026、たたき台）", "",
          f"{pref}立高校 {len(names)}校の、学校の基本情報・生徒数・入試などを、**1行1校の横長の表**にまとめたもの。"
          "千葉県の [CHIBA-HS-EDU](../chiba-hs-edu/README.md) をひな型にし、[北海道版](../hokkaido-hs-edu/README.md)・"
          "[沖縄版](../okinawa-hs-edu/README.md) と同じ項目コードで作った。", "",
          f"- 作成：{got} ／ チーム cocatrix（UDC2026）／ 担当 tmzwx4a-hub",
          f"- 対象：[全国学校台帳](../national-school-master/README.md)の{pref}の公立の高等学校のうち、学校名が「{'」「'.join(meta['name_prefixes'])}」で始まる {len(names)}校（市立・町立などは含めない）",
          f"- 値が入っている項目：{'、'.join(filled)}",
          f"- 空欄の項目（未収集）：{'、'.join(empty)}、E01〜E25（校則の値は[全国校則データ](../national-kousoku-data/README.md)にある）",
          "- **AI が県の資料を読み取って作った。人は元の資料と見比べていない**（合計の照合は下のとおり）", "",
          "## ファイル", "", "| ファイル | 中身 |", "|---|---|",
          f"| [`{up}-HS-EDU-2026.csv`]({up}-HS-EDU-2026.csv) | 本体。**1行目が項目コード、2行目が項目名、3行目からデータ**（{len(names)}行 × {len(cols)}項目）。UTF-8（BOM付き） |",
          "| [`項目一覧.csv`](項目一覧.csv) | 項目コードごとの項目名・単位・時点・出典 |", "",
          "## 元にした資料", "", "| 使った項目 | 資料 | 時点 |", "|---|---|---|",
          f"| 課程・生徒数など（A08、B） | {L['publisher']}『{L['title']}』 <{L['url']}> | {L['asof']} |"]
    if A:
        md.append(f"| 入試（C01〜C04） | {A['publisher']}『{A['title']}』 <{A['url']}> | {A['exam']} |")
    md += ["", "学校コード・所在地・緯度経度（A03〜A06、A09〜A13）は全国学校台帳から。", "", "## 読むときの注意", "",
           "- **空欄は「データが無い」。** 集めていない項目と、資料に値が載っていない学校の両方がある"]
    md += [f"- {x}" for x in meta.get("notes", [])]
    if no_list:
        md.append(f"- 生徒数などの資料に載っていなかった学校（B は空欄）：{short(no_list)}")
    if A and no_adm:
        md.append(f"- 入試の資料に載っていなかった学校（C は空欄）：{short(no_adm)}")
    md += ["- 県によって資料の時点と数え方がちがう。ほかの県と並べるときは項目一覧の時点と出典を見る", "- 学校の良し悪しや順位は付けていない", "",
           "## 確かめたこと", ""]
    md += [f"- {x}" for x in meta.get("checks", [])]
    md += ["- 学校名は、資料の学校名を台帳の学校名に当てはめた（当てはめ方に迷ったものがあれば上の注意に書いた）", "", "## 作り方", "",
           "県の公式サイトの資料を読み、値だけを CSV にした（**資料の PDF などはリポジトリに保存していない**）。"
           "資料に校長名・電話番号などが載っていても、読み取っていない。名乗り（User-Agent）を偽らず、robots.txt を確かめ、間隔をあけて取った。", "",
           f"読み取った値は `analysis/dataset/processed/{key}/`（`school_list.csv`・`admissions.csv`・`meta.json`）。そこからこのフォルダを作る：", "", "```",
           f"python -I -X utf8 analysis/src/process/pref_hs_edu.py {key}", "```", "",
           f"資料を読み取るスクリプトは [`analysis/tmzwx4a-hub/pref-hs-edu/`](../../tmzwx4a-hub/pref-hs-edu/README.md) の `{key}_parse.py`（資料の形に合わせた1回きりのもの）。", "",
           "## 出典と利用条件", ""]
    md.append(f"- {L['publisher']}『{L['title']}』（{got} 取得）：<{L['url']}>")
    if A:
        md.append(f"- {A['publisher']}『{A['title']}』（{got} 取得）：<{A['url']}>")
    T = meta["terms"]
    md += [f"- **{pref}のサイトの利用条件**（<{T['url']}>）：{T['summary']} そのため、収録は**数値・区分（事実）だけ**にし、文章・表の画像は入れていない。公開物に使う前に、扱いをチームで確かめる",
           "- 文部科学省『学校コード一覧』（令和7年5月1日時点・確定版）、国土交通省『国土数値情報（学校データ）』（2023年度、CC BY 4.0）：[全国学校台帳](../national-school-master/README.md)を経由",
           "- このデータセット自体のライセンスは未定", ""]
    with io.open(os.path.join(out_dir, "README.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(md))
    print(f"{key}：{len(names)}校 × {len(cols)}項目（値あり {len(filled)}項目。資料に無い学校：生徒数 {len(no_list)}・入試 {len(no_adm) if A else '-'}）")


def main():
    keys = sys.argv[1:]
    if keys == ["--all"]:
        base = os.path.join(DS, "processed")
        keys = sorted(k for k in os.listdir(base) if os.path.exists(os.path.join(base, k, "meta.json")))
    if not keys:
        sys.exit("県のフォルダ名か --all を付ける")
    for k in keys:
        build(k)


if __name__ == "__main__":
    main()
