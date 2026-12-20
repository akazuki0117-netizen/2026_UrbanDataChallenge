"""全国（千葉を除く）の都道府県立高校の校則の作業表を、東日本・西日本の2ファイルで作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/national_kousoku_worksheet.py \
      --hp 学校HP一覧.csv [...] --crawl 巡回結果のフォルダ [...]
  --hp     pref_school_hp.py が作った学校ホームページの一覧（後に書いたものが優先）
  --crawl  kousoku_links_crawl.py の出力フォルダ（kousoku_links.csv・kousoku_search_log.csv。後に書いたものが優先）
要るもの：Python 3 だけ（標準ライブラリ）

作るもの（analysis/dataset/processed/kousoku_national/）：
- worksheet_east.csv：01 北海道〜23 愛知（12 千葉は除く）
- worksheet_west.csv：24 三重〜47 沖縄
列は千葉の作業表（analysis/dataset/processed/chiba/kousoku_items.csv）から school_no を外し、
作業を助ける列（priority・prefecture_code・prefecture_name・hp_url・list_url_2・list_url_3・link_status）を足したもの。
list_url* は巡回で機械的に拾った候補で、校則でないページも混ざる。人が開いて確かめる。

対象は全国学校台帳の公立高校のうち、名前が都道府県名で始まるもの（都道府県立）。私立・市立は入れない。
学校ホームページが見つからない県・学校も行は作る（link_status で分かるようにする）。
"""
import argparse
import csv
import io
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MASTER = ROOT / "analysis" / "dataset" / "national-school-master" / "school_master.csv"
STATUS = ROOT / "analysis" / "dataset" / "national-kousoku-status" / "prefecture_kousoku_status.csv"
CHIBA = ROOT / "analysis" / "dataset" / "processed" / "chiba" / "kousoku_items.csv"
OUT = ROOT / "analysis" / "dataset" / "processed" / "kousoku_national"
HOKKAIDO = ROOT / "analysis" / "dataset" / "processed" / "hokkaido"

# 巡回では読めない・一覧が無い県（理由を link_status に書く）
NO_CRAWL = {
    "17": "巡回できない（学校のサイトが自動の読み取りを拒否）",
    "21": "巡回できない（県立学校のホームページが止まっている）",
    "23": "学校HPの一覧を取れていない（県のサイトが画面で中身を出す作り）",
    "05": "学校HPの一覧を取れていない（一覧が PDF・Excel だけ）",
    "43": "学校HPの一覧を取れていない（一覧のページが見つからない）",
    "35": "学校HPの一覧を取れていない（一覧のサイトが自動の読み取りを拒否）",
}
HELP = ["priority", "prefecture_code", "prefecture_name", "hp_url", "list_url_2", "list_url_3", "link_status"]


def read(p):
    with io.open(p, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--hp", nargs="*", default=[])
    ap.add_argument("--crawl", nargs="*", default=[])
    a = ap.parse_args()

    with io.open(CHIBA, encoding="utf-8-sig", newline="") as f:
        chiba_cols = next(csv.reader(f))
    base = [c for c in chiba_cols if c != "school_no"]
    cols = ["school_code", "course", "priority", "prefecture_code", "prefecture_name", "school_name", "short_name",
            "hp_url", "list_url", "list_url_2", "list_url_3", "link_status"] + base[base.index("list_url") + 1:]
    assert len(set(cols)) == len(cols)

    status = {r["prefecture_code"]: r["status"] for r in read(STATUS)}
    pri = {c: 1 if s == "list_confirmed" else 2 if s == "policy_confirmed" else 3 for c, s in status.items()}

    master = [r for r in read(MASTER) if r["school_type"] == "高等学校" and r["establishment_type"] == "公立"
              and r["school_name"].startswith(r["prefecture_name"]) and r["prefecture_code"] != "12"]

    hp = {}
    for p in a.hp:
        for r in read(p):
            if r.get("url", "").startswith("http"):
                hp[r["school_code"]] = r["url"]
    crawled, links = set(), {}
    dirs = [HOKKAIDO] + [Path(d) for d in a.crawl]
    for d in dirs:
        log = read(d / "kousoku_search_log.csv")
        codes = {r["school_code"] for r in log}
        for r in log:
            crawled.add(r["school_code"])
            hp.setdefault(r["school_code"], r.get("start_url") or r.get("school_hp") or "")
        for c in codes:            # 後の巡回で読み直した学校は、前の候補を捨てる
            links.pop(c, None)
        for r in read(d / "kousoku_links.csv"):
            links.setdefault(r["school_code"], []).append((int(r["score"] or 0), r["url"]))

    rows = []
    for m in master:
        code, pc = m["school_code"], m["prefecture_code"]
        cand = [u for s, u in sorted(links.get(code, []), key=lambda x: -x[0]) if s >= 2]
        cand = list(dict.fromkeys(cand))[:3]
        best = max([s for s, _ in links.get(code, [])] or [0])
        if cand:
            st = "候補あり（校則・生徒心得）" if best >= 3 else "候補あり（規程・きまりだけ）"
        elif pc in NO_CRAWL:
            st = NO_CRAWL[pc]
        elif code in crawled:
            st = "巡回したが候補なし（HPから手で探す）"
        elif hp.get(code):
            st = "未巡回（HPから手で探す）"
        else:
            st = "学校HPが見つからない"
        r = {c: "" for c in cols}
        r.update(school_code=code, priority=pri.get(pc, 3), prefecture_code=pc, prefecture_name=m["prefecture_name"],
                 school_name=m["school_name"], hp_url=hp.get(code, ""), link_status=st)
        for k, u in zip(["list_url", "list_url_2", "list_url_3"], cand):
            r[k] = u
        rows.append(r)

    OUT.mkdir(parents=True, exist_ok=True)
    rows.sort(key=lambda r: (r["priority"], r["prefecture_code"], r["school_code"]))
    for name, keep in [("worksheet_east.csv", lambda pc: pc <= "23"), ("worksheet_west.csv", lambda pc: pc >= "24")]:
        part = [r for r in rows if keep(r["prefecture_code"])]
        with io.open(OUT / name, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=cols)
            w.writeheader()
            w.writerows(part)
        found = sum(r["link_status"].startswith("候補あり") for r in part)
        print(f"{name}：{len(part)}校（候補あり {found}）")


if __name__ == "__main__":
    main()
