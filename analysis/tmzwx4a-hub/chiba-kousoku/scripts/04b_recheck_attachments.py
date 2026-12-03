"""04 でリンク文字から「校則らしくない」とした添付を、中身で判定し直す。

04 はリンク文字（校則・規程・心得 など）で校則らしい添付を選んだため、「こちら」「R8中学校での生活」
のようなリンクの校則を取りこぼした（001 千葉、中01 千葉中で発覚）。
ここでは、明らかに校則でないリンク（行事予定・いじめ防止方針 など）を除いた残りを取得し、
PDF の本文に校則の語が十分に出てくるものを校則として追加する。

入出力:
  processed/attachments.csv に列を足して上書きする
    content_rule_hits  本文中の校則の語の数（取得しなかったものは空）
    rule_like          中身で校則と判定したものは 1 に変える（rule_source = content）
  raw/pdfs/<学校番号>_c<連番>.pdf    中身で校則と判定した PDF（.gitignore）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/04b_recheck_attachments.py
"""
import csv
import io
import re
import time
import urllib.request
from pathlib import Path

from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (research; school-rules structuring)"
WAIT = 1.5
# 明らかに校則でない添付（取得しない）
SKIP = re.compile(r"行事|予定|いじめ|ハラスメント|部活|校歌|学校評価|時程|日課|時間割|シラバス|進路|募集|入試|入学者選抜|"
                  r"説明会|便り|だより|通信|新聞|PTA|ＰＴＡ|図書|保健|給食|感染|インフルエンザ|コロナ|求人|奨学|申請書|様式|"
                  r"届\b|願\b|地図|アクセス|パンフレット|学校案内|教育課程|グランドデザイン|スクール・?ポリシー|予算|決算|"
                  r"防災|避難|気象|警報|交通安全|講演|研修|公開授業|授業公開|体験入学|オープンスクール", re.I)
RULE_WORDS = re.compile(r"校則|生徒指導規[程定]|生徒心得|頭髪|服装|アルバイト|携帯電話|スマートフォン|制服|特別指導|染色|パーマ|化粧")
MIN_HITS = 5  # これ以上出てくれば校則として扱う
# 校則の語は少なくても、見直しの手続き・制定の背景・生活のきまりなど、項目表の「文書の情報」に効くリンク文字
DOC_HINT = re.compile(r"見直し|改定|改正|背景|趣旨|手続き|生活にあたって|での生活|特別指導|制服")


def main():
    path = BASE / "processed" / "attachments.csv"
    with path.open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    counters = {}
    for r in rows:
        r.setdefault("content_rule_hits", "")
        r.setdefault("rule_source", "link_text" if r["rule_like"] == "1" else "")
        if r["saved_as"].endswith(".pdf"):
            counters[r["school_no"]] = counters.get(r["school_no"], 0)

    targets = [r for r in rows if r["rule_like"] == "0" and not SKIP.search(r["link_text"])]
    print(f"再判定する添付 {len(targets)} 件（全 {len(rows)} 件中）")
    added = 0
    for i, r in enumerate(targets, 1):
        try:
            req = urllib.request.Request(r["url"], headers={"User-Agent": UA})
            body = urllib.request.urlopen(req, timeout=60).read()
        except Exception as e:
            r["content_rule_hits"] = f"error: {type(e).__name__}"
            time.sleep(WAIT)
            continue
        if body[:4] != b"%PDF":
            r["content_rule_hits"] = "not_pdf"
            time.sleep(WAIT)
            continue
        try:
            text = "".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(body)).pages)
        except Exception:
            text = ""
        hits = len(RULE_WORDS.findall(text))
        r["content_rule_hits"] = str(hits) if text.strip() else "no_text"
        if hits >= MIN_HITS or (DOC_HINT.search(r["link_text"]) and text.strip()):
            n = counters.get(r["school_no"], 0) + 1
            counters[r["school_no"]] = n
            name = f"{r['school_no']}_c{n}.pdf"
            (BASE / "raw" / "pdfs" / name).write_bytes(body)
            r.update(rule_like="1", saved_as=name, rule_source="content")
            added += 1
            print(f"  [{i}/{len(targets)}] 追加 {name} hits={hits} {r['link_text'][:40]}")
        time.sleep(WAIT)

    fields = list(rows[0].keys())
    for extra in ("content_rule_hits", "rule_source"):
        if extra not in fields:
            fields.append(extra)
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    print(f"中身で校則と判定して追加 {added} 件 -> {path}")


if __name__ == "__main__":
    main()
