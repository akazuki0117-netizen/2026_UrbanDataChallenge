"""沖縄県の公表資料（PDF）から、県立高校の学校ごとの数値を読み取って CSV にする。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/fetch/okinawa_pref_fetch.py
要るもの：Python 3、PyMuPDF（`pip install pymupdf`。表の列を文字の位置で分けるのに使う）

読む資料（どちらも沖縄県の公式サイト）：
- 『令和8年度学校一覧（高等学校）』：学校名・学科・教員数・生徒数・学級数
- 『（令和7年度実施）県立高校入試 一般選抜等 最終志願状況』：学科・コースごとの定員・募集人員・最終志願者数
出力：analysis/dataset/processed/okinawa/
- school_list.csv（学校×課程。列は process/pref_hs_edu.py の決まった形に、学科名 departments を足したもの）
- admissions.csv（学校×課程×学科・コース。`department_or_course` は、資料の学科とコースの欄の文字をつなげたもの。
  コースだけの行は学科名が入らない。学校ごとの合計に使う）

決まり：
- PDF はリポジトリに保存しない（一時フォルダに取り、読み終えたら消す）
- 学校一覧には校長名・電話番号・メールアドレスも載っているが、**読み取らない**。取り出すのは学校名・学科名と数値だけ
- 名乗り（User-Agent）を偽らない。robots.txt を確かめ、認められていなければ止める。1回ごとに2秒あける
- 読み取った合計が、資料に書かれた合計と合わなければ止める
"""
import collections
import csv
import io
import os
import re
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import urllib.robotparser

import fitz  # PyMuPDF

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, "analysis", "dataset", "processed", "okinawa")

UA = "udc2026-school-rules-research/1.0 (student open-data project; low rate; not a browser)"
URL_LIST = "https://www.pref.okinawa.jp/_res/projects/default_project/_page_/001/008/452/202609_03.pdf"
URL_ADM = "https://www.pref.okinawa.jp/_res/projects/default_project/_page_/001/038/168/r07saisyu.pdf"


def download(url, folder):
    p = urllib.parse.urlsplit(url)
    rp = urllib.robotparser.RobotFileParser()
    req = urllib.request.Request(f"{p.scheme}://{p.netloc}/robots.txt", headers={"User-Agent": UA})
    try:
        rp.parse(urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace").splitlines())
    except Exception:
        rp.parse([])
    if not rp.can_fetch("*", url):
        sys.exit(f"robots.txt が認めていないので止めた：{url}")
    time.sleep(2)
    path = os.path.join(folder, os.path.basename(p.path))
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
        with open(path, "wb") as f:
            f.write(r.read())
    time.sleep(2)
    return path


def num(s):
    s = (s or "").replace(",", "")
    return int(s) if s.isdigit() else None


def parse_school_list(path):
    """県立の表（2〜3ページ目）を、1文字ごとの横位置で列に分ける。4ページ目は私立なので読まない"""
    doc = fitz.open(path)
    rows_out, course = [], ""
    for pi in (1, 2):
        lines = collections.defaultdict(list)
        for b in doc[pi].get_text("rawdict")["blocks"]:
            for ln in b.get("lines", []):
                for sp in ln["spans"]:
                    for c in sp["chars"]:
                        if c["c"].strip():
                            lines[round(c["bbox"][1])].append((c["bbox"][0], c["c"]))
        for y in sorted(lines):
            cs = sorted(lines[y])
            text = "".join(c for _, c in cs)
            m = re.match(r"(全日制|定時制|通信制)（", text)
            if m:
                course = m.group(1)
                continue
            col = lambda a, b: "".join(c for x, c in cs if a <= x < b)
            # 列の横位置：学校名 0–178、（所在地・電話・メール・校長名は読まない）、学科名 806–1110、教員数・生徒数・学級数
            name, students = col(0, 178), num(col(1165, 1215))
            if not course or not name or students is None:
                continue
            rows_out.append({"school_name": f"沖縄県立{name}高等学校", "course": course, "students": students, "male": "", "female": "",
                             "teachers": num(col(1110, 1165)), "classes": num(col(1215, 1300)), "departments": col(806, 1110)})
    # 1ページ目の「公立高等学校」の合計と比べる
    head = doc[0].get_text()
    doc.close()
    m = re.search(r"公立高等学校\s*(\d+)\s*校[^\n]*\n([\d,]+)\s*人\n([\d,]+)\s*人\n([\d,]+)\s*学級", head)
    if not m:
        sys.exit("学校一覧の合計の行を読めなかった（資料の形が変わった？）")
    want = (int(m.group(1)), num(m.group(2)), num(m.group(3)), num(m.group(4)))
    got = (len({r["school_name"] for r in rows_out}), sum(r["teachers"] for r in rows_out),
           sum(r["students"] for r in rows_out), sum(r["classes"] for r in rows_out))
    if want != got:
        sys.exit(f"学校一覧の合計が合わない：資料 {want}・読み取り {got}")
    print(f"学校一覧：{got[0]}校・{len(rows_out)}行。教員数 {got[1]}・生徒数 {got[2]}・学級数 {got[3]}（資料の合計と一致）")
    return rows_out


ADM_COLS = [("school", 0, 100), ("course", 100, 140), ("dept", 140, 215), ("capacity", 252, 285),
            ("recruit", 320, 347), ("applicants", 450, 483)]


def parse_admissions(path):
    doc = fitz.open(path)
    out, school, course, total = [], "", "", None
    for pg in doc:
        lines = collections.defaultdict(list)
        for w in pg.get_text("words"):
            lines[round(w[1])].append((w[0], w[4]))
        merged = []
        for y in sorted(lines):  # 1〜3pt ずれた同じ行をまとめる
            if merged and y - merged[-1][0] <= 3:
                merged[-1][1].extend(lines[y])
            else:
                merged.append([y, list(lines[y])])
        for _, ws in merged:
            ws.sort()
            text = " ".join(t for _, t in ws)
            r = {k: "".join(t for x, t in ws if a <= x < b) for k, a, b in ADM_COLS}
            cap, app = num(r["capacity"]), num(r["applicants"])
            if cap is None or app is None:
                continue
            if r["school"] == "総計":  # 総計の行は桁が多く列の位置がずれるので、数の並び（学級数・定員・併設型・募集人員・…・計）で読む
                ns = [num(t) for _, t in ws if num(t) is not None]
                total = (ns[1], ns[3], app)
                continue
            if r["school"]:
                school = r["school"]
            if "集計" in text:  # 学校・学科ごとの小計の行は使わない（下で自分で足す）
                continue
            if r["course"]:
                course = {"全日": "全日制", "定時": "定時制"}.get(r["course"], r["course"])
            out.append({"school_name": f"沖縄県立{school}高等学校", "course": course, "department_or_course": r["dept"],
                        "capacity": cap, "recruit": num(r["recruit"]), "applicants": app})
    doc.close()
    got = (sum(o["capacity"] for o in out), sum(o["recruit"] for o in out), sum(o["applicants"] for o in out))
    if total != got:
        sys.exit(f"最終志願状況の合計が合わない：資料の総計 {total}・読み取り {got}")
    print(f"最終志願状況：{len({o['school_name'] for o in out})}校・{len(out)}行。定員 {got[0]}・募集人員 {got[1]}・志願者 {got[2]}（資料の総計と一致）")
    return out


def write(name, rows):
    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    with tempfile.TemporaryDirectory() as tmp:
        school_list = parse_school_list(download(URL_LIST, tmp))
        admissions = parse_admissions(download(URL_ADM, tmp))
    write("school_list.csv", school_list)
    write("admissions.csv", admissions)
    print("書いた：", OUT)


if __name__ == "__main__":
    main()
