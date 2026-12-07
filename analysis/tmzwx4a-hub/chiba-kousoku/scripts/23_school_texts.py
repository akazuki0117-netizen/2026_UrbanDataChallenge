"""学校ごとに「どんな学校か」の文章を集める（校風・学べること・特色のタグ付けの材料）。

  - 県立高校ガイドブック「ちばの高校で学ぼう！」令和6年7月版の「県立高校基礎情報」（全日制：第7〜12部）
      https://www.pref.chiba.lg.jp/kyouiku/seisaku/highschool-navi/guidebook/documents/r06-guidebook-NN.pdf
  - 県教委「千葉県県立高等学校における『３つの方針』（スクール・ポリシー）一覧」令和4年12月版（全日制の課程）
出力:
  raw/profile_text/<学校番号>.txt   「=== ガイドブック ===」「=== 3つの方針 ===」の目印つき（.gitignore）
  processed/profile_text_status.csv  school_no, name, guidebook_chars, policy_chars
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/23_school_texts.py
"""
import csv
import re
import unicodedata
from pathlib import Path

from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent
RAW = BASE / "raw"


def norm(s):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s))


def main():
    with (BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig") as f:
        schools = [r for r in csv.DictReader(f) if re.fullmatch(r"\d{3}", r["school_no"])]
    names = {s["school_no"]: s["name"] for s in schools}

    # ガイドブック：学校名だけの行 → 次の行がふりがな（ひらがな）で始まる、を学校の始まりとみなす
    lines = []
    for n in range(7, 13):
        p = RAW / "guidebook" / f"r06-guidebook-{n:02d}.pdf"
        lines += [l for pg in PdfReader(p).pages for l in (pg.extract_text() or "").splitlines()]
    by_name = {norm(v): k for k, v in names.items()}
    starts = []
    for i, l in enumerate(lines[:-2]):
        name = norm(l)
        # 学校名が2行に割れている場合（「柏」「かしわ」「の葉」→ 柏の葉、「流山」「ながれやま」「おおたかの森」→ 流山おおたかの森）
        if re.fullmatch(r"\s*[ぁ-ゖー]+\s*", lines[i + 1]) and not lines[i + 2].lstrip().startswith("・"):
            joined = name + norm(lines[i + 2])
            if joined in by_name:
                name = joined
        if name in by_name and re.match(r"^\s*[ぁ-ゖー]", lines[i + 1]):
            starts.append((i, by_name[name]))
    guide = {}
    for k, (i, no) in enumerate(starts):
        end = starts[k + 1][0] if k + 1 < len(starts) else len(lines)
        block = [l for l in lines[i:end] if not re.fullmatch(r"\s*\d{1,2}\s*|県立高校基礎情報.*", l)]
        guide[no] = "\n".join(block).strip()

    # 3つの方針：「001 千 葉 …」の行から次の学校番号の行まで
    text = "\n".join(p.extract_text() or "" for p in PdfReader(RAW / "policy" / "202212-school-policy.pdf").pages)
    text = text.split("＜定時制の課程＞")[0]
    plines = text.splitlines()
    pst = [(i, l[:3]) for i, l in enumerate(plines) if re.match(r"^\d{3}\s", l)]
    policy = {}
    for k, (i, no) in enumerate(pst):
        end = pst[k + 1][0] if k + 1 < len(pst) else len(plines)
        policy[no] = policy.get(no, "") + "\n".join(plines[i:end]).strip() + "\n"

    out_dir = RAW / "profile_text"
    out_dir.mkdir(exist_ok=True)
    rows = []
    for no, name in sorted(names.items()):
        g, p = guide.get(no, ""), policy.get(no, "")
        (out_dir / f"{no}.txt").write_text(f"=== ガイドブック（令和6年7月版）===\n{g}\n\n=== 3つの方針（令和4年12月版）===\n{p}", encoding="utf-8")
        rows.append({"school_no": no, "name": name, "guidebook_chars": len(g), "policy_chars": len(p)})
    with (BASE / "processed" / "profile_text_status.csv").open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} 校、ガイドブックあり {sum(1 for r in rows if r['guidebook_chars'])}、3つの方針あり {sum(1 for r in rows if r['policy_chars'])}")
    print("ガイドブックなし:", [r["name"] for r in rows if not r["guidebook_chars"]])


if __name__ == "__main__":
    main()
