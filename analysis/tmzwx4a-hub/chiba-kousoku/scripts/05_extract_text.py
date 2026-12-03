"""集めたページ・PDF から、学校（課程）ごとの校則テキストを作る。項目表を決める前の下ごしらえ。

使うもの:
  - ページ本文（raw/pages/<番号>.txt）… 校則らしい語があるときだけ
  - 校則らしい PDF（processed/attachments.csv の rule_like=1 で保存できたもの）
  - 手で見つけた PDF（processed/manual_sources.csv。文字のない PDF は飛ばす）
出力:
  raw/text/<番号>.txt                 学校ごとのテキスト（.gitignore）
  processed/text_status.csv           school_no, name, sources, chars（本文は入れない）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/05_extract_text.py
"""
import csv
import re
from pathlib import Path

from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
RULE_WORDS = re.compile(r"校則|生徒指導規[程定]|生徒心得|服装|頭髪|携帯電話|アルバイト")


def pdf_text(path: Path) -> str:
    """ページごとに「=== <ファイル名> p.<n> ===」の目印を入れる（判定で出典のページを書けるように）。"""
    try:
        pages = [(p.extract_text() or "") for p in PdfReader(path).pages]
        if not any(t.strip() for t in pages):
            return ""
        return "\n".join(f"=== {path.name} p.{i} ===\n{t}" for i, t in enumerate(pages, 1))
    except Exception as e:  # 壊れた PDF は飛ばす
        print("  pdf読めず", path.name, type(e).__name__)
        return ""


def read_csv(name):
    with (BASE / "processed" / name).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def main():
    out_dir = BASE / "raw" / "text"
    out_dir.mkdir(parents=True, exist_ok=True)
    schools = read_csv("school_codes.csv")
    att = read_csv("attachments.csv")
    manual = read_csv("manual_sources.csv")

    rows = []
    for s in schools:
        no = s["school_no"]
        parts, sources = [], []
        page = BASE / "raw" / "pages" / f"{no}.txt"
        if page.exists():
            t = page.read_text(encoding="utf-8")
            if RULE_WORDS.search(t):
                parts.append(f"=== page {s['rule_url']} ===\n{t}")
                sources.append("page")
        for a in att:
            if a["school_no"] == no and a["saved_as"].endswith(".pdf"):
                t = pdf_text(BASE / "raw" / "pdfs" / a["saved_as"])
                if t.strip():
                    parts.append(t)
                    sources.append(a["saved_as"])
        for m in manual:
            if m["school_no"] == no:
                t = pdf_text(BASE / m["saved_as"])
                if t.strip():
                    parts.append(t)
                    sources.append(Path(m["saved_as"]).name)
        text = "\n\n".join(parts)
        (out_dir / f"{no}.txt").write_text(text, encoding="utf-8")
        rows.append({"school_no": no, "name": s["name"], "sources": " ".join(sources), "chars": len(text)})

    with (BASE / "processed" / "text_status.csv").open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=["school_no", "name", "sources", "chars"])
        w.writeheader()
        w.writerows(rows)
    empty = [r["school_no"] for r in rows if r["chars"] == 0]
    print(f"{len(rows)} schools, empty: {empty}")


if __name__ == "__main__":
    main()
