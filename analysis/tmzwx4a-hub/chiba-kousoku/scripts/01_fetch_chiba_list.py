"""千葉県の「校則（生徒指導規程）一覧」ページを取得し、学校番号・学校名・課程・URL の表にする。

出力:
  raw/ichiran_<取得日>.html      取得したページそのまま（.gitignore）
  processed/chiba_list.csv       school_no, section, name, rule_url, source_url, retrieved_at
使い方（chiba-kousoku/ で）: python -I scripts/01_fetch_chiba_list.py
"""
import csv
import datetime as dt
import re
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

SOURCE_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html"
BASE = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (research; school-rules structuring)"


class Parser(HTMLParser):
    """見出し（h2〜h4）で課程を追いながら、表のセルを (文字列, href) で拾う。
    表は1行に「学校番号のセル → 学校名リンクのセル」の組が3つ並ぶ形。"""

    def __init__(self):
        super().__init__()
        self.section = ""
        self.in_heading = False
        self.heading_buf = ""
        self.cell = None  # [text, href]
        self.cells = []
        self.pairs = []  # (section, school_no, name, href)
        self.n_links = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("h2", "h3", "h4"):
            self.in_heading, self.heading_buf = True, ""
        if tag == "tr":
            self.cells = []
        if tag in ("td", "th"):
            self.cell = ["", None]
        if tag == "a":
            self.n_links += 1
            if self.cell is not None and self.cell[1] is None:
                self.cell[1] = dict(attrs).get("href")

    def handle_endtag(self, tag):
        if tag in ("h2", "h3", "h4") and self.in_heading:
            self.in_heading = False
            self.section = self.heading_buf.strip()
        if tag in ("td", "th") and self.cell is not None:
            self.cells.append((self.cell[0].strip(), self.cell[1]))
            self.cell = None
        if tag == "tr":
            for (no_text, _), (name, href) in zip(self.cells, self.cells[1:]):
                if NO_RE.fullmatch(no_text) and name:
                    self.pairs.append((self.section, no_text, name, href))

    def handle_data(self, data):
        if self.in_heading:
            self.heading_buf += data
        if self.cell is not None:
            self.cell[0] += data


NO_RE = re.compile(r"(?:定|通|中)?\d{2,3}")


def main():
    today = dt.date.today().isoformat()
    req = urllib.request.Request(SOURCE_URL, headers={"User-Agent": UA})
    raw = urllib.request.urlopen(req, timeout=30).read()
    (BASE / "raw").mkdir(exist_ok=True)
    (BASE / "raw" / f"ichiran_{today}.html").write_bytes(raw)
    html = raw.decode("utf-8", errors="replace")

    p = Parser()
    p.feed(html)

    # 学校番号（001 / 定01 / 通017 / 中01）のセルの次のセルが学校名（リンク）。リンクなしは rule_url 空のまま残す
    rows = []
    for section, no, name, href in p.pairs:
        rows.append({
            "school_no": no,
            "section": section,
            "name": re.sub(r"\s+", "", name),
            "rule_url": urllib.request.urljoin(SOURCE_URL, href) if href else "",
            "source_url": SOURCE_URL,
            "retrieved_at": today,
        })

    out = BASE / "processed" / "chiba_list.csv"
    out.parent.mkdir(exist_ok=True)
    with out.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["school_no"])
        w.writeheader()
        w.writerows(rows)
    print(f"{p.n_links} links on page, {len(rows)} school rows -> {out}")


if __name__ == "__main__":
    main()
