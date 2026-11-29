"""分析 B：千葉県が校則を全県立高校で公開した前後で、中退が変わったかを、全国と比べる。

出典：
  千葉県教育委員会「児童生徒の問題行動・不登校等生徒指導上の諸課題に関する調査」の概要（平成30・令和3〜6年度）
    https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/
  全国の中退率・理由の構成比（国公私立・通信制を含む）：長野県「令和6年度 高等学校中途退学者の状況について」に転載された全国値
    https://www.pref.nagano.lg.jp/kyoiku/kyoiku/shido/documents/4r6chutai.pdf
  全国の公立高校の中退率（令和6年度 1.2%）：埼玉県「第6回 高等学校中途退学追跡調査結果報告書」

校則の公開の時期：2023年6月の県議会で、県教育長が「中学校・高等学校では（ホームページへの）掲載が完了」と答弁。
  → 令和5年度（2023年度）以降を「公開後」、令和4年度以前を「公開前」とする（令和5年度は年度の途中で完了した）。

実行方法（リポジトリの直下で）：python analysis/src/fetch/chiba_dropout_trend.py
出力：analysis/dataset/processed/chiba/dropout_trend.csv
"""
import csv
import io
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

import pypdf

CHIBA = {
    2018: "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/documents/h30hpmonnkoukouritu.pdf",
    2021: "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/documents/r3mondaikoudoutyousa.pdf",
    2022: "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/documents/r4mondaikoudouchousa.pdf",
    2023: "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/documents/r5mondaikoudouchousa.pdf",
    2024: "https://www.pref.chiba.lg.jp/kyouiku/jisei/press/2025/documents/r6mondaikoudouchousa.pdf",
}
NAGANO = "https://www.pref.nagano.lg.jp/kyoiku/kyoiku/shido/documents/4r6chutai.pdf"
OUT = Path(__file__).resolve().parents[2] / "dataset" / "processed" / "chiba" / "dropout_trend.csv"


def text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    data = urllib.request.urlopen(req, timeout=60).read()
    t = "\n".join(p.extract_text() or "" for p in pypdf.PdfReader(io.BytesIO(data)).pages)
    return unicodedata.normalize("NFKC", t)


def grab(pattern: str, t: str):
    m = re.search(pattern, re.sub(r"\s+", "", t))
    return float(m.group(1).replace(",", "")) if m else None


def main() -> None:
    rows = []
    for year, url in CHIBA.items():
        t = text(url)
        time.sleep(1)
        rows.append({
            "fiscal_year": year, "area": "千葉県（公立）",
            "dropout_rate": grab(r"中途退学者数は[\d,]+人で.*?割合は([\d.]+)%", t),
            "fulltime_rate": grab(r"全日制が([\d.]+)%", t),
            "grade1_rate_fulltime": grab(r"第1学年では([\d.]+)%", t),
            "maladjust_share": grab(r"学校生活・学業不適応\(([\d.]+)%", t),
            "career_change_share": grab(r"進路変更\(([\d.]+)%", t),
        })
    # 全国（国公私立・通信制を含む）。長野県の資料の表から
    nat = {2020: 1.1, 2021: 1.2, 2022: 1.4, 2023: 1.5, 2024: 1.4}
    nat_mal = {2023: 34.2, 2024: 35.0}
    nat_car = {2023: 41.3, 2024: 41.5}
    t = text(NAGANO)
    if "全国 1.1 1.2 1.4 1.5 1.4" not in t:
        print("注意：長野県の資料の全国値の並びが想定と違う。手で確かめる", file=sys.stderr)
    for y, v in nat.items():
        rows.append({"fiscal_year": y, "area": "全国（国公私立・通信制含む）", "dropout_rate": v,
                     "maladjust_share": nat_mal.get(y), "career_change_share": nat_car.get(y)})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    keys = ["fiscal_year", "area", "dropout_rate", "fulltime_rate", "grade1_rate_fulltime", "maladjust_share", "career_change_share"]
    with OUT.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k) for k in keys})

    def avg(area, years, key="dropout_rate"):
        v = [r[key] for r in rows if r["area"] == area and r["fiscal_year"] in years and r.get(key) is not None]
        return sum(v) / len(v) if v else None
    pre, post = (2021, 2022), (2023, 2024)
    c0, c1 = avg("千葉県（公立）", pre), avg("千葉県（公立）", post)
    n0, n1 = avg("全国（国公私立・通信制含む）", pre), avg("全国（国公私立・通信制含む）", post)
    print(f"千葉 公開前 {c0:.3f} → 公開後 {c1:.3f}（{c1 - c0:+.3f}ポイント、{(c1 / c0 - 1) * 100:+.1f}%）")
    print(f"全国 公開前 {n0:.3f} → 公開後 {n1:.3f}（{n1 - n0:+.3f}ポイント、{(n1 / n0 - 1) * 100:+.1f}%）")
    print(f"差の差 {(c1 - c0) - (n1 - n0):+.3f}ポイント")
    g0, g1 = avg("千葉県（公立）", pre, "grade1_rate_fulltime"), avg("千葉県（公立）", post, "grade1_rate_fulltime")
    print(f"千葉 全日制1年生 公開前 {g0:.3f} → 公開後 {g1:.3f}")
    print(f"{len(rows)} 行を {OUT} に書いた", file=sys.stderr)


if __name__ == "__main__":
    main()
