"""千葉県 県立高校の「1年生 → 2年生で残る割合」を、学校別に推計する。

出典：千葉県教育委員会「地域協議会（県立高校改革推進プラン）」令和7年度の基礎資料（資料4）
  https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/3rd-plan-chiiki-kyougikai/index.html
  千葉地区・市川浦安松戸地区・佐倉四街道八街富里酒々井地区・成田印西白井栄地区の4地区（令和7年度に開催された地区のみ）
  各資料に、学校別の「R7 全校生徒数（学年別）」と「令和6〜8年度入学者選抜の募集定員・募集人員・志願者数」が載っている。

推計の考え方：
  - 令和6年度に入学した生徒が、令和7年5月の2年生。
  - 令和6年度の入学者数は公表されていないので、min(募集定員, 志願者数 + (募集定員 - 募集人員)) で推定する
    （募集定員 - 募集人員 は併設中学校からの内部進学者）。
  - 定員割れの学校は2次募集で入学者が増えるため、推定は少なめになる。令和7年度について同じ推定と
    1年生の実数を比べた「補正係数」も出しておく。
  - 減った人数には、中退だけでなく転学も含まれる。

実行方法（リポジトリの直下で）：
  python analysis/src/fetch/chiba_cohort_retention.py
出力：analysis/dataset/processed/chiba/r7_cohort_retention.csv
注意：県のサイトは無断の複製・転用を禁止している。PDF は保存せず、数値（事実）だけを表にする。
"""
import csv
import io
import re
import sys
import time
import urllib.request
from pathlib import Path

import pypdf

BASE = "https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/3rd-plan-chiiki-kyougikai/documents/06-{}-siryou4.pdf"
REGIONS = ["chiba", "itikawa", "sakura", "narita"]
OUT = Path(__file__).resolve().parents[2] / "dataset" / "processed" / "chiba" / "r7_cohort_retention.csv"
NUM = re.compile(r"^\d+(\.\d+)?$")
GRADE = re.compile(r"^(\d+)\s*\(\s*(\d+)\s*\.\s*(\d+)\s*\)$")
DAY_MARK = re.compile(r"全\s*\n\s*日\s*\n\s*制")


def pdf_text(region: str) -> list[str]:
    req = urllib.request.Request(BASE.format(region), headers={"User-Agent": "Mozilla/5.0"})
    data = urllib.request.urlopen(req, timeout=60).read()
    return [p.extract_text() or "" for p in pypdf.PdfReader(io.BytesIO(data)).pages]


def main() -> None:
    grades, entry = {}, {}
    pages_by_region = {}
    for r in REGIONS:
        pages_by_region[r] = pdf_text(r)
        time.sleep(1)
        for pg in pages_by_region[r]:
            lines = [l.strip() for l in pg.splitlines()]
            for i, l in enumerate(lines):
                if l.startswith("学校名 ") and "所在地" not in l:
                    names = l.split()[1:]
                    nums = [int(m.group(1)) for m in (GRADE.match(x) for x in lines[i:]) if m]
                    for k, n in enumerate(names):
                        blk = nums[k * 4:k * 4 + 4]
                        if len(blk) == 4 and "（" not in n:
                            grades[n] = {"region": r, "g1": blk[1], "g2": blk[2], "g3": blk[3]}
                    break
    names = sorted(grades, key=len, reverse=True)
    for r, pages in pages_by_region.items():
        for pg in pages:
            if "入学者選抜" not in pg or not DAY_MARK.search(pg):
                continue
            for l in pg.splitlines():
                tok = l.split()
                if len(tok) < 14 or not all(NUM.match(x) for x in tok[-12:]):
                    continue
                left = "".join(tok[:-12])
                sch = next((n for n in names if left.startswith(n)), None)
                if sch is None:
                    continue
                v = tok[-12:]
                e = entry.setdefault(sch, {})
                for y, o in (("R6", 0), ("R7", 4), ("R8", 8)):
                    a = e.setdefault(y, [0, 0, 0])
                    for j in range(3):
                        a[j] += int(v[o + j])

    def est(e, y):
        teiin, boshu, shigan = e[y]
        return min(teiin, shigan + (teiin - boshu))

    rows = []
    for s, g in grades.items():
        e = entry.get(s)
        if not e:
            continue
        e6, e7 = est(e, "R6"), est(e, "R7")
        cal = g["g1"] / e7
        if abs(cal - 1) > 0.3:  # 学校名の前方一致で別の学校の行が混ざった疑い
            print(f"除外: {s}（補正係数 {cal:.2f}）", file=sys.stderr)
            continue
        rows.append({
            "school": s, "region": g["region"],
            "r6_teiin": e["R6"][0], "r6_ratio": round(e["R6"][2] / e["R6"][1], 2),
            "r6_entry_est": e6, "r7_grade2": g["g2"], "retention_1to2": round(g["g2"] / e6, 3),
            "r7_entry_est": e7, "r7_grade1": g["g1"], "calibration": round(cal, 3), "r7_grade3": g["g3"],
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(sorted(rows, key=lambda x: x["r6_ratio"]))
    print(f"{len(rows)} 校を {OUT} に書いた", file=sys.stderr)


if __name__ == "__main__":
    main()
