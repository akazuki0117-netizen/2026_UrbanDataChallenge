"""北海道教育委員会の公立学校ポータル Kitapath（キタパス）から、学校ごとの公開情報を読み取る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/fetch/hokkaido_kitapath_fetch.py
要るもの：Python 3、beautifulsoup4

- 学校の一覧は Kitapath のサイトマップ（wp-sitemap-posts-school-1.xml）から取る。1ページ＝1校×1課程
- サーバーに負担をかけないよう、1ページごとに 1.5 秒あける
- ページそのもの（HTML）は保存しない。読み取った値だけを CSV に書く
- 写真・紹介文・PDF（主な進学先）は取らない

出力：analysis/dataset/processed/hokkaido/
- kitapath_schools.csv：1行＝1ページ（学校×課程）。学校名・課程・学区・所在地・学科・特色・在籍数・制服・学校HP
- kitapath_admissions.csv：前年度選抜結果（学科ごとの募集人員・合格者数）
- kitapath_graduates.csv：卒業生の進路（年度ごとの人数）
"""
import csv
import io
import os
import re
import sys
import time
import urllib.request

from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, "analysis", "dataset", "processed", "hokkaido")
SITEMAP = "https://kitapath.hokkaido-c.ed.jp/wp-sitemap-posts-school-1.xml"
UA = "Mozilla/5.0 (compatible; open-data-research; school-rules dataset)"
WAIT = 1.5


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8")


def text(el):
    return re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip() if el else ""


def num(s):
    s = s.replace(",", "").replace("名", "").replace("人", "").strip()
    return s if re.fullmatch(r"\d+", s) else ""


def parse(url, html):
    s = BeautifulSoup(html, "html.parser")
    page_id = url.rstrip("/").split("/")[-1]
    row = {"kitapath_id": page_id, "kitapath_url": url, "page_name": text(s.h1)}
    kubun = s.find("ul", attrs={"aria-label": "学校区分"})
    items = [text(li) for li in kubun.find_all("li")] if kubun else []
    row["course"] = next((x for x in items if x in ("全日制", "定時制", "通信制")), "")
    row["school_type"] = next((x for x in items if "特別支援" in x), "")
    row["area"] = next((x for x in items if x.endswith("学区")), "")
    row["kubun_all"] = "|".join(items)
    links = s.find("ul", attrs={"aria-label": "学校関連リンク"})
    hp = ""
    if links:
        for a in links.find_all("a"):
            if "ホームページ" in text(a):
                hp = a.get("href", "")
    row["school_hp"] = hp
    dts = {text(dt): dt.find_next_sibling("dd") for dt in s.find_all("dt")}
    addr = text(dts.get("所在地"))
    m = re.match(r"〒\s*(\d{3}-?\d{4})\s*(.*)", addr)
    row["postal_code"], row["address"] = (m.group(1), m.group(2)) if m else ("", addr)
    row["departments"] = text(dts.get("学科"))
    row["features"] = text(dts.get("特色ある教育活動・選抜"))
    enr = text(dts.get("在籍数"))
    row["enrollment_text"] = enr
    for g in (1, 2, 3, 4):
        mm = re.search(rf"{g}年生：\s*([\d,]+)\s*人", enr)
        row[f"grade{g}"] = mm.group(1).replace(",", "") if mm else ""
    mm = re.search(r"（(.+?)現在）", enr)
    row["enrollment_as_of"] = mm.group(1) if mm else ""
    # 制服：見出しの次の要素
    uni = ""
    for h in s.find_all(["h3", "h4", "dt", "th", "p", "span", "div"]):
        if h.get_text(strip=True) == "制服":
            nxt = h.find_next_sibling()
            uni = text(nxt)
            break
    row["uniform"] = uni
    adm, grd = [], []
    for d in s.find_all("details"):
        title = text(d.find("summary"))
        t = d.find("table")
        if not t:
            continue
        rows = [[text(c) for c in tr.find_all(["th", "td"])] for tr in t.find_all("tr")]
        head, body = rows[0], rows[1:]
        if title.startswith("前年度選抜結果"):
            for r in body:
                rec = dict(zip(head, r))
                adm.append({"kitapath_id": page_id, "department": rec.get("学科等", ""),
                            "capacity": num(rec.get("募集人員", "")), "admitted": num(rec.get("合格者数", "")),
                            "capacity_raw": rec.get("募集人員", ""), "admitted_raw": rec.get("合格者数", "")})
        elif title.startswith("卒業生の進路"):
            for r in body:
                rec = dict(zip(head, r))
                grd.append({"kitapath_id": page_id, "fiscal_year": rec.get("年度", ""),
                            "national_public_univ": num(rec.get("国公立大学", "")),
                            "private_univ": num(rec.get("私立大学", "")),
                            "junior_college": num(rec.get("短期大学", "")),
                            "vocational": num(rec.get("専門学校等", "")),
                            "employment": num(rec.get("就職", "")),
                            "other": num(rec.get("その他", "")),
                            "graduates": num(rec.get("卒業者数", ""))})
    return row, adm, grd


def write(name, rows, cols):
    with io.open(os.path.join(OUT, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, cols, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    urls = re.findall(r"<loc>([^<]+)</loc>", get(SITEMAP))
    print(f"{len(urls)} ページ", flush=True)
    schools, adms, grds, errors = [], [], [], []
    for i, u in enumerate(urls, 1):
        try:
            row, adm, grd = parse(u, get(u))
            schools.append(row)
            adms += adm
            grds += grd
        except Exception as e:  # 1ページの失敗で止めない
            errors.append((u, repr(e)))
        if i % 25 == 0:
            print(f"{i}/{len(urls)}", flush=True)
        time.sleep(WAIT)
    os.makedirs(OUT, exist_ok=True)
    write("kitapath_schools.csv", schools, list(schools[0]))
    write("kitapath_admissions.csv", adms, ["kitapath_id", "department", "capacity", "admitted", "capacity_raw", "admitted_raw"])
    write("kitapath_graduates.csv", grds, ["kitapath_id", "fiscal_year", "national_public_univ", "private_univ",
                                           "junior_college", "vocational", "employment", "other", "graduates"])
    print(f"学校 {len(schools)}・選抜 {len(adms)}・進路 {len(grds)}・失敗 {len(errors)}")
    for u, e in errors:
        print("失敗", u, e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
