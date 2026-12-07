"""各校サイトの「進路」のページと、進路状況・合格実績らしい PDF を集める（本文は手元だけ）。

やり方：学校サイトのトップ → リンク文字に「進路」を含むページ（ブログ記事は除く、3つまで）
       → そのページの中の、進路状況・合格・実績・卒業生 などのリンク文字の添付（PDF）と下位ページ（各5つまで）
対象：県の一覧の全日制（学校番号 001〜121）と県立中学は除く。定時制は全日制と同じサイトのことが多いので除く
出力:
  raw/career/<学校番号>/page_<n>.html, file_<n>.pdf    取得したもの（.gitignore）
  raw/career_text/<学校番号>.txt                        本文（目印「=== <URL> ===」「=== <ファイル> p.<n> ===」つき）
  processed/career_fetch_status.csv                    school_no, top_url, career_pages, pdfs, text_chars
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/17_fetch_career.py [学校番号 ...]
"""
import csv
import io
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (research; school-rules structuring)"
WAIT = 1.2
CAREER_LINK = re.compile(r"進路|キャリア|進学・就職|卒業後")
# トップに「進路」がないとき、1段たどって探すページ（メニューの第1階層に多い）
HUB_LINK = re.compile(r"中学生|受験生|学校案内|学校紹介|在校生|学校生活|教育活動|本校について|学校概要")
DOC_LINK = re.compile(r"進路状況|進路実績|合格|実績|卒業生の進路|卒業後|進学状況|就職状況|進路先|大学")
SKIP = re.compile(r"blogs/blog_entries|calendar|login|javascript:|mailto:|#", re.I)


def safe(url):
    return urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~")


def get(url):
    req = urllib.request.Request(safe(url), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.geturl(), r.headers.get("Content-Type", ""), r.read()


def links(html, base):
    out = []
    for href, t in re.findall(r'<a [^>]*href="([^"]+)"[^>]*>([\s\S]{0,120}?)</a>', html):
        t = re.sub(r"<[^>]+>|\s+", " ", t).strip()
        if href and not SKIP.search(href):
            out.append((urllib.parse.urljoin(base, href), t))
    return out


def html_text(html):
    h = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>|<nav[\s\S]*?</nav>", " ", html)
    return re.sub(r"\n\s*\n+", "\n", re.sub(r"<[^>]+>", "\n", h)).strip()


def top_url(rule_url):
    u = urllib.parse.urlparse(rule_url)
    if u.netloc.endswith("chiba-c.ed.jp"):
        seg = u.path.strip("/").split("/")[0]
        return f"{u.scheme}://{u.netloc}/{seg}/"
    return f"{u.scheme}://{u.netloc}/"


def is_pdf_link(url, text):
    return bool(re.search(r"wysiwyg/file/download/|\.pdf($|\?)", url, re.I) or text.lower().endswith(".pdf"))


def main():
    with (BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig") as f:
        schools = [r for r in csv.DictReader(f) if re.fullmatch(r"\d{3}", r["school_no"])]
    if len(sys.argv) > 1:
        schools = [s for s in schools if s["school_no"] in sys.argv[1:]]
    status = []
    for s in schools:
        no = s["school_no"]
        d = BASE / "raw" / "career" / no
        d.mkdir(parents=True, exist_ok=True)
        texts, n_pages, n_pdfs = [], 0, 0
        top = top_url(s["rule_url"])
        try:
            final, _, body = get(top)
            html = body.decode("utf-8", errors="replace")
            host = urllib.parse.urlparse(final).netloc
            same = lambda u: urllib.parse.urlparse(u).netloc == host and not is_pdf_link(u, "")
            cands, seen = [], set()
            for u, t in links(html, final):
                if CAREER_LINK.search(t) and u not in seen and same(u):
                    seen.add(u)
                    cands.append((u, t))
            if not cands:  # 1段たどって探す
                hubs = []
                for u, t in links(html, final):
                    if HUB_LINK.search(t) and u not in seen and same(u) and len(hubs) < 5:
                        seen.add(u)
                        hubs.append(u)
                for hu in hubs:
                    time.sleep(WAIT)
                    try:
                        hf, _, hb = get(hu)
                    except Exception:
                        continue
                    for u, t in links(hb.decode("utf-8", errors="replace"), hf):
                        if CAREER_LINK.search(t) and u not in seen and same(u):
                            seen.add(u)
                            cands.append((u, t))
            pdfs, sub = [], []
            for u, t in cands[:3]:
                time.sleep(WAIT)
                try:
                    fu, ct, b = get(u)
                except Exception:
                    continue
                if b[:4] == b"%PDF":
                    pdfs.append((fu, t, b))
                    continue
                h = b.decode("utf-8", errors="replace")
                n_pages += 1
                (d / f"page_{n_pages}.html").write_bytes(b)
                texts.append(f"=== {fu} ===\n{html_text(h)}")
                for lu, lt in links(h, fu):
                    if not DOC_LINK.search(lt + urllib.parse.unquote(lu)):
                        continue
                    if is_pdf_link(lu, lt):
                        pdfs.append((lu, lt, None))
                    elif lu not in seen and len(sub) < 5:
                        seen.add(lu)
                        sub.append(lu)
            for u in sub:
                time.sleep(WAIT)
                try:
                    fu, ct, b = get(u)
                except Exception:
                    continue
                if b[:4] == b"%PDF":
                    pdfs.append((fu, "", b))
                    continue
                h = b.decode("utf-8", errors="replace")
                n_pages += 1
                (d / f"page_{n_pages}.html").write_bytes(b)
                texts.append(f"=== {fu} ===\n{html_text(h)}")
                for lu, lt in links(h, fu):
                    if DOC_LINK.search(lt + urllib.parse.unquote(lu)) and is_pdf_link(lu, lt):
                        pdfs.append((lu, lt, None))
            got = set()
            for u, t, b in pdfs:
                if u in got or n_pdfs >= 5:
                    continue
                got.add(u)
                if b is None:
                    time.sleep(WAIT)
                    try:
                        _, _, b = get(u)
                    except Exception:
                        continue
                if b[:4] != b"%PDF":
                    continue
                n_pdfs += 1
                name = f"file_{n_pdfs}.pdf"
                (d / name).write_bytes(b)
                try:
                    pages = [(p.extract_text() or "") for p in PdfReader(io.BytesIO(b)).pages]
                except Exception:
                    pages = []
                texts.append("\n".join(f"=== {no}/{name} p.{i} （{t[:40]} {u}）===\n{x}" for i, x in enumerate(pages, 1)))
        except Exception as e:
            print("  失敗", no, top, type(e).__name__)
        text = "\n\n".join(texts)
        out = BASE / "raw" / "career_text"
        out.mkdir(exist_ok=True)
        (out / f"{no}.txt").write_text(text, encoding="utf-8")
        status.append({"school_no": no, "name": s["name"], "top_url": top, "career_pages": n_pages, "pdfs": n_pdfs,
                       "text_chars": len(text)})
        print(f"{no} {s['name']} pages={n_pages} pdfs={n_pdfs} chars={len(text)}", flush=True)
        time.sleep(WAIT)
    dest = BASE / "processed" / "career_fetch_status.csv"
    old = {}
    if dest.exists() and len(sys.argv) > 1:
        with dest.open(encoding="utf-8-sig") as f:
            old = {r["school_no"]: r for r in csv.DictReader(f)}
    for r in status:
        old[r["school_no"]] = r
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=["school_no", "name", "top_url", "career_pages", "pdfs", "text_chars"])
        w.writeheader()
        w.writerows(sorted(old.values(), key=lambda r: r["school_no"]))


if __name__ == "__main__":
    main()
