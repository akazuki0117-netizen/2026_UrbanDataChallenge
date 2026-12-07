"""school.teraren.com（文科省 学校コードの再配布、CC BY-SA 4.0）から、千葉県の公立の中学・高校・中等教育学校を取る。

出力:
  raw/teraren_chiba_<取得日>.json   API の返り値をそのまま（.gitignore）
使い方（chiba-kousoku/ で）: python -I scripts/02_fetch_teraren.py
"""
import datetime as dt
import json
import time
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
API = "https://school.teraren.com/schools.json"
UA = "Mozilla/5.0 (research; school-rules structuring)"
TYPES = ["C1", "D1", "D2"]  # 中学校・高等学校・中等教育学校


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=30))


def main():
    today = dt.date.today().isoformat()
    out = []
    for t in TYPES:
        page = 1
        while True:
            url = f"{API}?prefecture_number=12&school_type={t}&establishment_category=2&active=true&page={page}"
            rows = get(url)
            if not rows:
                break
            out.extend(rows)
            page += 1
            time.sleep(0.5)  # 相手に負荷をかけない
        print(t, "done, total", len(out))
    dest = BASE / "raw" / f"teraren_chiba_{today}.json"
    dest.write_text(json.dumps({"retrieved_at": today, "source": API, "schools": out}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(out), "->", dest)


if __name__ == "__main__":
    main()
