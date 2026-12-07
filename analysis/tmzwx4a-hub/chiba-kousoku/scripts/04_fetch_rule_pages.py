"""各校の校則ページ（県の一覧のリンク先）を取得し、本文は手元（raw/）にだけ保存する。
ページの中に校則らしい PDF へのリンクがあれば、それも取る。

出力:
  raw/pages/<学校番号>.html            取得したページ（.gitignore）
  raw/pages/<学校番号>.txt             ページの本文テキスト（.gitignore）
  raw/pdfs/<学校番号>_<連番>.pdf        ページから辿った校則らしい PDF（.gitignore）
  processed/attachments.csv            各ページの添付（リンク文字・URL・校則らしいか・保存したファイル名）
  processed/fetch_status.csv           取得の結果だけ（本文は入れない）
    school_no, name, rule_url, final_url, status, content_type, title, text_chars,
    rule_words（本文に校則らしい語があるか）, pdf_links, pdf_saved, needs_check, retrieved_at
使い方（chiba-kousoku/ で）: python -I scripts/04_fetch_rule_pages.py
"""
import csv
import datetime as dt
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (research; school-rules structuring)"
WAIT = 1.5  # 秒。学校サイトに負荷をかけない
RULE_WORDS = re.compile(r"校則|生徒指導規[程定]|生徒心得|服装|頭髪|携帯電話|アルバイト")
PDF_HINT = re.compile(r"校則|規[程定]|心得|生徒指導|服装|頭髪|学校生活|ルール|生徒手帳")
# 学校サイト（chiba-c.ed.jp の CMS）の添付は .../wysiwyg/file/download/<n>/<id> で、拡張子はリンク文字の方に付く
ATTACH = re.compile(r"wysiwyg/file/download/|\.pdf($|\?)", re.I)


def safe_url(url):
    """日本語などが生のまま入った URL を、%エンコードした形にする（すでにエンコード済みならそのまま）。"""
    return urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~")


class TextAndLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.texts, self.links = [], []
        self.title, self._in_title = "", False
        self._href, self._atext = None, ""

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        if tag == "title":
            self._in_title = True
        if tag == "a":
            self._href, self._atext = dict(attrs).get("href"), ""
        if tag in ("p", "br", "li", "tr", "div", "h1", "h2", "h3", "h4", "h5", "h6"):
            self.texts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self.skip:
            self.skip -= 1
        if tag == "title":
            self._in_title = False
        if tag == "a" and self._href:
            self.links.append((self._href, self._atext.strip()))
            self._href = None

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self.skip:
            return
        self.texts.append(data)
        if self._href is not None:
            self._atext += data


def fetch(url):
    req = urllib.request.Request(safe_url(url), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status, r.geturl(), r.headers.get("Content-Type", ""), r.read()


def main():
    today = dt.date.today().isoformat()
    pages, pdfs = BASE / "raw" / "pages", BASE / "raw" / "pdfs"
    pages.mkdir(parents=True, exist_ok=True)
    pdfs.mkdir(parents=True, exist_ok=True)

    with (BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig") as f:
        schools = list(csv.DictReader(f))

    out_rows, attachments = [], []
    for i, s in enumerate(schools, 1):
        no, url = s["school_no"], s["rule_url"]
        row = {"school_no": no, "name": s["name"], "rule_url": url, "final_url": "", "status": "",
               "content_type": "", "title": "", "text_chars": 0, "rule_words": "", "pdf_links": 0,
               "pdf_saved": 0, "needs_check": "", "retrieved_at": today}
        try:
            status, final, ctype, body = fetch(url)
            row.update(status=status, final_url=final, content_type=ctype.split(";")[0])
            if "pdf" in ctype:
                (pdfs / f"{no}_0.pdf").write_bytes(body)
                row["pdf_saved"] = 1
            else:
                (pages / f"{no}.html").write_bytes(body)
                html = body.decode("utf-8", errors="replace")
                p = TextAndLinks()
                p.feed(html)
                text = re.sub(r"\n\s*\n+", "\n", "".join(p.texts)).strip()
                (pages / f"{no}.txt").write_text(text, encoding="utf-8")
                row.update(title=p.title.strip()[:80], text_chars=len(text),
                           rule_words=",".join(sorted(set(RULE_WORDS.findall(text)))))
                seen, pdf_links = set(), []
                for h, t in p.links:
                    if not h:
                        continue
                    full = urllib.parse.urljoin(final, h)
                    if (ATTACH.search(full) or t.lower().endswith(".pdf")) and full not in seen:
                        seen.add(full)
                        pdf_links.append((full, t))
                row["pdf_links"] = len(pdf_links)
                n = 0
                for href, atext in pdf_links:
                    hinted = bool(PDF_HINT.search(atext + urllib.parse.unquote(href)))
                    saved = ""
                    if hinted:
                        time.sleep(WAIT)
                        try:
                            _, _, _, b2 = fetch(href)
                            if b2[:4] == b"%PDF":
                                n += 1
                                saved = f"{no}_{n}.pdf"
                                (pdfs / saved).write_bytes(b2)
                        except Exception as e:  # PDF だけ失敗しても続ける
                            saved = f"error: {type(e).__name__}"
                    attachments.append({"school_no": no, "link_text": atext[:100], "url": href,
                                        "rule_like": int(hinted), "saved_as": saved, "retrieved_at": today})
                row["pdf_saved"] = n
        except urllib.error.HTTPError as e:
            row["status"] = e.code
        except Exception as e:
            row["status"] = f"error: {type(e).__name__}"

        path = urllib.parse.urlparse(url).path.strip("/")
        reasons = []
        if row["status"] != 200:
            reasons.append("取得失敗")
        if path.count("/") == 0:
            reasons.append("トップページへのリンク")
        if not row["rule_words"] and not row["pdf_saved"]:
            reasons.append("校則らしい語もPDFもない")
        row["needs_check"] = " / ".join(reasons)
        out_rows.append(row)
        print(f"[{i}/{len(schools)}] {no} {row['status']} chars={row['text_chars']} pdf={row['pdf_saved']} {row['needs_check']}")
        time.sleep(WAIT)

    out = BASE / "processed" / "fetch_status.csv"
    with out.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(out_rows[0].keys()))
        w.writeheader()
        w.writerows(out_rows)
    att = BASE / "processed" / "attachments.csv"
    with att.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=["school_no", "link_text", "url", "rule_like", "saved_as", "retrieved_at"])
        w.writeheader()
        w.writerows(attachments)
    print("->", out, att)


if __name__ == "__main__":
    main()
